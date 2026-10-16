"use client";

import { useEffect, useRef } from "react";

import { classify, recheck, watchMutations } from "@/components/xray/classify";
import { drawImageAsLines } from "@/components/xray/lineart";
import { deepen, mix, readTheme, rgba, XR_INK_LUMINANCE } from "@/lib/theme";

/**
 * Everything X-ray adds to the page while it is on, and nothing while it is
 * off (the layer unmounts this):
 *
 *   - the queue that redraws photographs as line work (lineart.ts)
 *   - one fixed canvas that draws
 *       · the drawing-sheet border, its zone references and registration
 *         marks, inked in by plotter heads racing out from the corners
 *       · the layout's construction: the 1440 measure and its gutters as
 *         dash-dot centre-lines down every plate
 *       · corner ticks and W × H on the key elements in view, booting in a
 *         ripple from wherever the wipe started
 *       · a CAD crosshair on the pointer, and the element under it fully
 *         dimensioned (width, height, sheet coordinates, type spec)
 *
 * The canvas is redrawn at rAF rate while X-ray is on, from rects of targets
 * an IntersectionObserver says are near the viewport. A frame whose inputs did
 * not change is skipped.
 */

/**
 * The title block's reading. `page` prefixes the name on wide screens
 * ("PICO · 02 CAPTURE"); `chName`/`chPage` are the longest name on this page
 * and the prefix, in characters, so the cell is sized once per page and
 * never jumps or truncates as the names change.
 */
export type SheetInfo = { name: string; n: number; total: number; page: string; chName: number; chPage: number };
export type Boot = { x: number; y: number; t: number; pointer: { x: number; y: number } | null };

type Kind = "section" | "heading" | "field" | "button" | "image" | "figure" | "card";

type Target = {
  el: Element;
  kind: Kind;
  tag: string;
  /** Sits on an ink or night plate. */
  dark: boolean;
  /** Knockout colour behind its labels: the plate's own X-ray ground. */
  chip: string;
};

type Plate = {
  el: HTMLElement;
  dark: boolean;
  chip: string;
  name: string;
  /** The name came from the plate itself (its rail, id or hook), not a heading. */
  named: boolean;
  /** Position in the page's drawing set (plates inside <main>), or null. */
  sheet: number | null;
  /** A long sheet's own sections (a policy's h2s, a pinned plate's panels). */
  heads: HTMLElement[];
};

type Pal = {
  ink: string;
  ink2: string;
  ink3: string;
  faint: string;
  cross: string;
  hot: string;
  glow: string;
  /** A plotter head's bloom, from its core out. */
  bloom0: string;
  bloom1: string;
  bloom2: string;
  /** A carriage's trail (clear → lit) and the glow along its rail. */
  trail0: string;
  trail1: string;
  rail: string;
  /** The sheet's own ground: the knockout behind a label off any plate. */
  chip: string;
};

/**
 * The drawing's two palettes (light sheets, dark sheets) in the page's theme,
 * matching what xray.css derives from the same --th-* primitives: blueprint
 * blue on NIXE pages, the product's colour on a product's pages. Read when the
 * overlay mounts, which is every activation and every client-side navigation
 * while X-ray is on (XrayLayer keys the overlay by path), so a route that
 * changes the theme is redrawn in its own colour.
 */
function palettes() {
  const th = readTheme();
  const lit = th.schemLit;
  // The bloom on the dark sheets: the lit colour a fifth of the way to the
  // deep one (xray.css --xr-bloom).
  const bloom = mix(lit, th.schem, 0.2);
  // The light sheets' ink: the drawing colour deepened to no lighter than
  // NIXE's blue, as xray.css's --xr-ink is (unchanged on NIXE's pages).
  const ink = deepen(th.schem, XR_INK_LUMINANCE);
  const LIGHT: Pal = {
    ink: rgba(ink),
    ink2: rgba(ink, 0.8),
    ink3: rgba(ink, 0.55),
    faint: rgba(ink, 0.28),
    cross: rgba(ink, 0.42),
    // xray.css --xr-hot: the ink three tenths of the way to the text.
    hot: rgba(mix(ink, th.fg, 0.3)),
    glow: rgba(ink, 0.35),
    bloom0: rgba(ink, 0.42),
    bloom1: rgba(ink, 0.16),
    bloom2: rgba(ink, 0),
    trail0: rgba(ink, 0),
    trail1: rgba(ink, 0.1),
    rail: rgba(ink, 0.28),
    chip: rgba(th.schemBg),
  };
  const DARK: Pal = {
    ink: rgba(lit),
    ink2: rgba(lit, 0.85),
    ink3: rgba(lit, 0.58),
    faint: rgba(lit, 0.3),
    cross: rgba(lit, 0.45),
    hot: rgba(th.nightFg),
    glow: rgba(bloom, 0.85),
    bloom0: rgba(mix(lit, th.nightFg, 0.1), 0.75),
    bloom1: rgba(bloom, 0.32),
    bloom2: rgba(bloom, 0),
    trail0: rgba(bloom, 0),
    trail1: rgba(bloom, 0.16),
    rail: rgba(bloom, 0.5),
    chip: rgba(th.night),
  };
  return {
    LIGHT,
    DARK,
    // The pointer's lamp over the dark sheets, from its centre out.
    lamp: [rgba(bloom, 0.11), rgba(bloom, 0.045), rgba(bloom, 0)] as const,
    // Photographs' line work (lineart.ts): the light sheets' ink on light; on
    // dark the lit colour lifted toward white, so thin edges still read.
    art: { light: ink, dark: mix(lit, th.nightFg, 0.44) },
  };
}

const MIN: Record<Kind, [number, number]> = {
  section: [1, 1],
  heading: [8, 8],
  field: [16, 12],
  button: [16, 12],
  image: [24, 24],
  figure: [72, 48],
  card: [120, 80],
};
/** Lower draws first and wins label space. */
const RANK: Record<Kind, number> = {
  section: 0,
  heading: 1,
  card: 2,
  image: 3,
  field: 4,
  button: 5,
  figure: 6,
};

const EXCLUDE =
  ".xr-own, .lens-layer, [data-xray-skip], .cold-open, .cur, .plot-marks, body > nav, body > [data-theme] > nav, #nixe-menu";

const pad = (n: number, l = 2) => String(Math.max(0, Math.round(n))).padStart(l, "0");
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Measuring an element: two plotter heads leave its top-left corner, one
 * along the top and down the right, one down the left and along the bottom,
 * and meet at the bottom-right while its reading counts up. The outline holds
 * for a beat, then fades to the corner ticks that stay.
 */
const TRACE_MS = 560;
const HOLD_MS = 180;
const FADE_MS = 520;
const LIFE_MS = TRACE_MS + HOLD_MS + FADE_MS;

/**
 * The second beat. The wipe has visibly landed about LANDED ms after the
 * class flips (its out-quint covers 90% of the radius ~170ms into a 650ms
 * wipe that starts ~50ms after the flip). Then the sheet is constructed in
 * order: the plates' frames, the headline and its dimension, the rest of the
 * type, the controls, the pictures; within a phase, nearest the wipe's origin
 * first. Hidden drawings revealed by X-ray are plotted in by a carriage.
 */
const LANDED = 230;
const PHASE: Record<Kind, number> = {
  section: 0,
  heading: 220,
  field: 440,
  button: 440,
  card: 620,
  image: 620,
  figure: 720,
};
const H1_AT = 90;
const RIPPLE = 260;
const BOOT_MS = LANDED + 720 + RIPPLE + 60;
/** The carriage that plots a revealed drawing in. */
const DEVELOP_AT = LANDED + 160;
const DEVELOP_MS = 1150;
const DEVELOP_HOVER_MS = 520;
/** When the 650ms wipe (which starts ~50ms after the class flips) is over. */
const WIPE_DONE_MS = 720;

/** A heading's words once, not once per drafting layer. */
function headText(h: Element): string {
  const ink = h.querySelectorAll(".draft-ink");
  const t = ink.length ? Array.from(ink, (s) => s.textContent ?? "").join(" ") : h.textContent ?? "";
  return t.replace(/\s+/g, " ").trim();
}

/** The page, for the title block's prefix: "/" is NIXE, "/pico/privacy" PICO PRIVACY. */
function pageName(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts.length ? parts.map((s) => s.replace(/[-_]+/g, " ")).join(" ") : "NIXE";
}

/** The plate's number and name as its SectionHead letters them ("02 / Services"). */
function railName(p: HTMLElement): string | null {
  for (const el of Array.from(p.querySelectorAll(".mono-label"))) {
    if (el.closest(".plate") !== p) continue;
    const m = (el.textContent ?? "").match(/^\s*(\d{1,2})\s*\/\s*(.+?)\s*$/);
    if (m) return `${m[1].padStart(2, "0")} ${m[2]}`;
  }
  return null;
}

/**
 * A plate's name in the drawing set, stable for as long as you are on it:
 * a `data-xray-name` hook, then the plate's own rail ("02 Services"), then its
 * id with the chapter numeral it carries ("05 Showcase"). Every page opens on
 * its cover sheet and closes on the title block.
 */
function plateName(p: HTMLElement, first: boolean): { name: string; named: boolean } {
  const own = p.dataset.xrayName;
  if (own) return { name: own, named: true };
  if (p.tagName === "FOOTER") return { name: "Title block", named: true };
  if (first || p.tagName === "HEADER") return { name: "Cover", named: true };
  const rail = railName(p);
  if (rail) return { name: rail, named: true };
  if (p.id) {
    const mark = p.querySelector(":scope > .pointer-events-none span.select-none")?.textContent?.trim() ?? "";
    const n = /^\d{1,2}$/.test(mark) ? `${mark.padStart(2, "0")} ` : "";
    const id = p.id.replace(/[-_]+/g, " ");
    return { name: `${n}${id.charAt(0).toUpperCase()}${id.slice(1)}`, named: true };
  }
  if (p.offsetHeight < 160) return { name: "Product row", named: true };
  const h = p.querySelector("h1, h2");
  const t = h ? headText(h) : "";
  return { name: t ? fit(t) : "Plate", named: false };
}

/**
 * The sections of a long sheet, when it has them: a reading sheet's h2s (a
 * policy), or the panels of a pinned plate (h3s). A long content plate's
 * h3s are items in a list, not sheets, and are left alone.
 */
function sheetHeads(p: HTMLElement): HTMLElement[] {
  const h2 = Array.from(p.querySelectorAll<HTMLElement>("h2")).filter((h) => headText(h));
  if (h2.length >= 3) return h2;
  if (!p.hasAttribute("data-pinned")) return [];
  const h3 = Array.from(p.querySelectorAll<HTMLElement>("h3")).filter((h) => headText(h));
  return h3.length >= 2 ? h3 : [];
}

/** Long headings are cut at a word, never through one. */
function fit(t: string, max = 30): string {
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1).replace(/[\s,;:·(]+\S*$/, "");
  return `${(cut.length > max * 0.5 ? cut : t.slice(0, max)).replace(/[\s,;:·(]+$/, "")}…`;
}

/** The name the title block shows while a long sheet's section is in view. */
function subName(p: Plate, i: number): string {
  const t = fit(headText(p.heads[i]), p.named ? 22 : 30);
  return p.named ? `${p.name} · ${t}` : `${String(i + 1).padStart(2, "0")} ${t}`;
}

function fontName(family: string): string {
  if (/jetbrains/i.test(family)) return "JetBrains Mono";
  if (/jakarta/i.test(family)) return "Jakarta";
  return family.split(",")[0].replace(/["']/g, "").trim() || "System";
}

/** One readable line about how an element is made. */
function specOf(t: Target): string {
  const el = t.el as HTMLElement;
  const cs = getComputedStyle(el);
  if (t.kind === "image") {
    if (el instanceof HTMLImageElement && el.naturalWidth)
      return `SRC ${el.naturalWidth} × ${el.naturalHeight} · FIT ${cs.objectFit.toUpperCase()}`;
    if (el instanceof HTMLCanvasElement) return `CANVAS · BACKING ${el.width} × ${el.height}`;
    return "MEDIA";
  }
  if (t.kind === "figure") {
    const vb = (el as unknown as SVGSVGElement).viewBox?.baseVal;
    return vb && vb.width ? `SVG · VIEWBOX ${Math.round(vb.width)} × ${Math.round(vb.height)}` : "SVG";
  }
  if (t.kind === "card") {
    const r = parseFloat(cs.borderTopLeftRadius) || 0;
    const p = parseFloat(cs.paddingTop) || 0;
    return `${t.el.tagName === "A" ? "LINK" : "SURFACE"} · R ${Math.round(r)}${p ? ` · PAD ${Math.round(p)}` : ""}`;
  }
  // A control's type is its label's: find the first element that carries
  // its own text (the button box often sets a different font).
  let tx: Element = el;
  if (t.kind === "button") {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (/\S/.test(n.nodeValue ?? "") && n.parentElement) {
        tx = n.parentElement;
        break;
      }
    }
  }
  const ts = tx === el ? cs : getComputedStyle(tx);
  const fs = parseFloat(ts.fontSize);
  const lh = ts.lineHeight === "normal" ? fs * 1.2 : parseFloat(ts.lineHeight);
  const ls = ts.letterSpacing === "normal" ? 0 : parseFloat(ts.letterSpacing);
  const caps = ts.textTransform === "uppercase" ? " · CAPS" : "";
  const pv = Math.round(parseFloat(cs.paddingTop) || 0);
  const ph = Math.round(parseFloat(cs.paddingLeft) || 0);
  const padTxt = (t.kind === "button" || t.kind === "field") && (pv || ph) ? ` · PAD ${pv}/${ph}` : "";
  return `${fontName(ts.fontFamily)} ${ts.fontWeight} · ${Math.round(fs)}/${Math.round(lh)} · TRK ${ls.toFixed(1)}${caps}${padTxt}`.toUpperCase();
}

/** Top, right, bottom, left. */
type Sides = [number, number, number, number];
type Box = { p: Sides; b: Sides; m: Sides };

/**
 * Padding, border and margin of the element under the pointer, for the
 * section-hatched box model. Null for media and drawings (their box is the
 * picture) and for boxes with nothing to show. Margins past 160px are
 * auto-centring, not spacing, and are left out.
 */
function boxOf(t: Target): Box | null {
  if (t.kind === "image" || t.kind === "figure" || t.kind === "section") return null;
  if (!(t.el instanceof HTMLElement)) return null;
  const cs = getComputedStyle(t.el);
  const f = (v: string) => parseFloat(v) || 0;
  const m = (v: string) => {
    const n = f(v);
    return n > 0 && n <= 160 ? n : 0;
  };
  const box: Box = {
    p: [f(cs.paddingTop), f(cs.paddingRight), f(cs.paddingBottom), f(cs.paddingLeft)],
    b: [f(cs.borderTopWidth), f(cs.borderRightWidth), f(cs.borderBottomWidth), f(cs.borderLeftWidth)],
    m: [m(cs.marginTop), m(cs.marginRight), m(cs.marginBottom), m(cs.marginLeft)],
  };
  return box.p.some((v) => v >= 2) || box.m.some((v) => v >= 2) ? box : null;
}

export function XrayOverlay({
  boot,
  reduced,
  fine,
  path,
  onSheet,
}: {
  boot: Boot | null;
  reduced: boolean;
  fine: boolean;
  path: string;
  onSheet: (info: SheetInfo) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onSheetRef = useRef(onSheet);
  onSheetRef.current = onSheet;
  const bootRef = useRef(boot);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const html = document.documentElement;
    const { LIGHT, DARK, lamp, art } = palettes();

    // ── State ───────────────────────────────────────────────────────────
    let plates: Plate[] = [];
    let total = 0;
    let targets: Target[] = [];
    const near = new Set<Element>();
    let io: IntersectionObserver | null = null;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let lastSig = "";
    const b0 = bootRef.current ?? {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      t: performance.now(),
      pointer: null,
    };
    let px = fine && b0.pointer ? b0.pointer.x : -1;
    let py = fine && b0.pointer ? b0.pointer.y : -1;
    let tapEl: Target | null = null;
    let tapUntil = 0;
    let hoverKey: Element | null = null;
    let hoverSpec = "";
    let hoverT0 = 0;
    let navTone = "";
    let navFill = false;
    let navPill: HTMLElement | null = null;
    let sheetKey = "";
    let sheetMeta = { page: "", chName: 12, chPage: 0 };
    /** Revealed drawings being plotted in, and the animation doing it. */
    let devs: { el: HTMLElement; anim: Animation }[] = [];
    /**
     * False once this effect is torn down. Nothing may schedule a frame after
     * that: a cancelled animation's promise settles later, and a frame loop
     * revived by it would draw forever on a dead canvas (and, in dev, over
     * the live one: React mounts effects twice).
     */
    let alive = true;
    /** The box model of the element under the pointer. */
    let hoverBox: Box | null = null;
    /**
     * When each target was first measured. At boot the start ripples out from
     * the wipe's origin; later, a target is measured the moment it scrolls
     * into view. Once per X-ray session: scrolling back does not re-measure.
     */
    const born = new Map<Element, number>();
    let busyUntil = 0;
    const bootT = reduced ? -1e9 : b0.t;
    const family =
      getComputedStyle(document.body).getPropertyValue("--font-jetbrains").trim() || "ui-monospace, monospace";
    const small = () => W < 768;
    const dock = document.querySelector<HTMLElement>(".xr-dock");

    // ── Targets ─────────────────────────────────────────────────────────
    const collect = () => {
      const found = new Map<Element, Target>();
      plates = [];
      navPill = document.querySelector<HTMLElement>("body > nav > div, body > [data-theme] > nav > div");
      const main = document.querySelector("main");
      const plateEls = Array.from(document.querySelectorAll<HTMLElement>(".plate[data-tone]")).filter(
        (p) => p.getClientRects().length > 0 && !p.closest(EXCLUDE),
      );
      const inMain = plateEls.filter((p) => main?.contains(p));
      const set = inMain.length ? inMain : plateEls;
      total = set.length;
      let longest = 0;
      plateEls.forEach((p) => {
        const dark = p.dataset.tone === "ink" || p.dataset.tone === "night";
        const bg = getComputedStyle(p).backgroundColor;
        const chip = bg && bg !== "rgba(0, 0, 0, 0)" ? bg : dark ? DARK.chip : LIGHT.chip;
        const i = set.indexOf(p);
        const { name, named } = plateName(p, i === 0);
        const pl: Plate = {
          el: p,
          dark,
          chip,
          name,
          named,
          sheet: i >= 0 ? i + 1 : null,
          heads: p.offsetHeight > window.innerHeight * 2.2 ? sheetHeads(p) : [],
        };
        // A reading sheet named for its first heading reads as its first
        // section from the top, so the name does not change as that heading
        // crosses the middle.
        if (!named && pl.heads.length) pl.name = subName(pl, 0);
        plates.push(pl);
        longest = Math.max(longest, pl.name.length, ...pl.heads.map((_, k) => subName(pl, k).length));
      });
      const page = pageName(path);
      // Two characters of slack: the printing cursor, and sub-pixel rounding
      // that would otherwise wrap a name that fits exactly.
      sheetMeta = { page, chName: Math.max(8, longest) + 2, chPage: page.length + 3 };
      sheetKey = "";
      const plateOf = (el: Element) => {
        const p = el.closest<HTMLElement>(".plate[data-tone]");
        return plates.find((q) => q.el === p) ?? null;
      };
      const add = (el: Element, kind: Kind, tag: string) => {
        if (found.has(el)) return;
        if (el.closest(EXCLUDE)) return;
        const pl = plateOf(el);
        found.set(el, { el, kind, tag, dark: pl ? pl.dark : false, chip: pl ? pl.chip : LIGHT.chip });
      };
      plates.forEach((p) =>
        add(p.el, "section", (p.sheet ? `Sheet ${pad(p.sheet)} · ${p.name}` : p.name).toUpperCase()),
      );
      document.querySelectorAll("h1, h2, h3").forEach((el) => add(el, "heading", el.tagName));
      document
        .querySelectorAll('input:not([type="hidden"]):not([tabindex="-1"]), textarea, select')
        .forEach((el) =>
          add(el, "field", el.tagName === "INPUT" ? "INPUT" : el.tagName === "SELECT" ? "SELECT" : "TEXTAREA"),
        );
      document
        .querySelectorAll('button, [role="tab"], [role="button"], a.inline-flex')
        .forEach((el) => add(el, "button", el.getAttribute("role") === "tab" ? "TAB" : "BTN"));
      document
        .querySelectorAll("img, video, canvas")
        .forEach((el) =>
          add(el, "image", el.tagName === "CANVAS" ? "CANVAS" : el.tagName === "VIDEO" ? "VIDEO" : "IMG"),
        );
      document
        .querySelectorAll('a[data-cursor], [data-xr~="box"]')
        .forEach((el) => add(el, "card", el.tagName === "A" ? "CARD" : "BOX"));
      document.querySelectorAll("svg").forEach((el) => {
        if (el.closest("button, a, svg svg")) return;
        add(el, "figure", "FIG");
      });
      targets = Array.from(found.values()).sort((a, b) => RANK[a.kind] - RANK[b.kind]);

      // Lenses that turn on while X-ray is on (a Work card under the
      // pointer) have their drawing plotted in.
      lensObs.disconnect();
      document.querySelectorAll(".lens").forEach((l) => {
        if (l.classList.contains("is-on")) lensLit.add(l);
        lensObs.observe(l, { attributes: true, attributeFilter: ["class"] });
      });

      io?.disconnect();
      near.clear();
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) near.add(e.target);
            else near.delete(e.target);
          }
          kick();
        },
        { rootMargin: "48px" },
      );
      for (const t of targets) io.observe(t.el);
      lastSig = "";
    };

    // ── Canvas ──────────────────────────────────────────────────────────
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      lastSig = "";
      kick();
    };

    const font = (size: number) => `500 ${size}px ${family}`;
    const setSpacing = (v: string) => {
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = v;
    };

    // Frame insets: outer trim line, inner border. The dock sits in the inner
    // corner like a title block.
    let OUT = 10;
    let IN = 24;

    /** Labels already on the sheet this frame (and the dock), for collisions. */
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const label = (
      text: string,
      x: number,
      y: number,
      color: string,
      chip: string,
      size: number,
      force = false,
      alpha = 1,
    ) => {
      ctx.font = font(size);
      const w = Math.ceil(ctx.measureText(text).width) + 8;
      const h = size + 6;
      const lx = Math.round(Math.min(Math.max(x, IN + 3), W - IN - w - 3));
      const ly = Math.round(Math.min(Math.max(y, IN + 3), H - IN - h - 3));
      if (!force) {
        for (const p of placed) {
          if (lx < p.x + p.w + 2 && lx + w + 2 > p.x && ly < p.y + p.h + 1 && ly + h + 1 > p.y) return null;
        }
      }
      placed.push({ x: lx, y: ly, w, h });
      ctx.globalAlpha = alpha;
      ctx.fillStyle = chip;
      ctx.fillRect(lx, ly, w, h);
      ctx.fillStyle = color;
      ctx.textBaseline = "middle";
      ctx.fillText(text, lx + 4, ly + h / 2 + 0.5);
      ctx.globalAlpha = 1;
      return { x: lx, y: ly, w, h };
    };

    const ticks = (l: number, t: number, r: number, b: number, len: number, pal?: Pal) => {
      ctx.beginPath();
      ctx.moveTo(l, t + len);
      ctx.lineTo(l, t);
      ctx.lineTo(l + len, t);
      ctx.moveTo(r - len, t);
      ctx.lineTo(r, t);
      ctx.lineTo(r, t + len);
      ctx.moveTo(r, b - len);
      ctx.lineTo(r, b);
      ctx.lineTo(r - len, b);
      ctx.moveTo(l + len, b);
      ctx.lineTo(l, b);
      ctx.lineTo(l, b - len);
      if (pal) gstroke(pal);
      else ctx.stroke();
    };

    /**
     * A plotter head: a white-hot point in a blue bloom, big enough to follow
     * across the sheet (a 3.5px core in a 14px bloom on desktop).
     */
    const head = (x: number, y: number, pal: Pal, alpha = 1) => {
      const big = !small();
      const rb = big ? 14 : 10;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rb);
      const dark = pal === DARK;
      g.addColorStop(0, pal.bloom0);
      g.addColorStop(0.35, pal.bloom1);
      g.addColorStop(1, pal.bloom2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rb, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark ? "#FFFFFF" : pal.hot;
      ctx.beginPath();
      ctx.arc(x, y, big ? 3.5 : 2.6, 0, Math.PI * 2);
      ctx.fill();
      if (!dark) {
        // A white heart, so the head reads as light on the pale sheet too.
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(x, y, big ? 1.4 : 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    /**
     * Stroke the current path. On the dark sheets it is drawn twice, a wide
     * faint pass under the line, so the drawing glows (additive light, no
     * shadowBlur, which re-blurs per call).
     */
    const gstroke = (pal: Pal, width = 4, alpha = 0.24) => {
      if (pal === DARK) {
        const a = ctx.globalAlpha;
        const lw = ctx.lineWidth;
        const ss = ctx.strokeStyle;
        ctx.globalAlpha = a * alpha;
        ctx.lineWidth = width;
        ctx.strokeStyle = pal.glow;
        ctx.stroke();
        ctx.globalAlpha = a;
        ctx.lineWidth = lw;
        ctx.strokeStyle = ss;
      }
      ctx.stroke();
    };

    /**
     * The measuring trace (see TRACE_MS): q is 0..1 along each half. Each
     * head drags a short hot tail, so the drawing visibly travels.
     */
    const trace = (l: number, t: number, r: number, b: number, q: number, pal: Pal, alpha: number) => {
      const w = r - l;
      const h = b - t;
      const d = q * (w + h);
      // Half A runs along the top then down the right; half B down the left
      // then along the bottom. Both are polylines with one corner.
      const ptA = (s: number): [number, number] => (s <= w ? [l + s, t] : [r, t + Math.min(h, s - w)]);
      const ptB = (s: number): [number, number] => (s <= h ? [l, t + s] : [l + Math.min(w, s - h), b]);
      const half = (pt: (s: number) => [number, number], corner: number, from: number, to: number) => {
        const [x0, y0] = pt(from);
        ctx.moveTo(x0, y0);
        if (from < corner && to > corner) {
          const [cx, cy] = pt(corner);
          ctx.lineTo(cx, cy);
        }
        const [x1, y1] = pt(to);
        ctx.lineTo(x1, y1);
      };
      ctx.beginPath();
      half(ptA, w, 0, d);
      half(ptB, h, 0, d);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = pal.ink;
      gstroke(pal);
      if (q < 1) {
        const tail = Math.max(0, d - 44);
        ctx.beginPath();
        half(ptA, w, tail, d);
        half(ptB, h, tail, d);
        ctx.lineWidth = 2;
        ctx.strokeStyle = pal.hot;
        gstroke(pal, 7, 0.3);
        ctx.lineWidth = 1;
        const [ax, ay] = ptA(d);
        const [bx, by] = ptB(d);
        head(ax, ay, pal, alpha);
        head(bx, by, pal, alpha);
      }
      ctx.globalAlpha = 1;
    };

    /** A dimension line with architectural ticks and its value in a gap. */
    const dimension = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      text: string,
      pal: Pal,
      chip: string,
      p: number,
    ) => {
      const vertical = x1 === x2;
      // Drawn out from the middle in both directions.
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      const ax = cx + (x1 - cx) * p;
      const ay = cy + (y1 - cy) * p;
      const bx = cx + (x2 - cx) * p;
      const by = cy + (y2 - cy) * p;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      if (p >= 1) {
        for (const [x, y] of [
          [x1, y1],
          [x2, y2],
        ]) {
          ctx.moveTo(x - 4, y + 4);
          ctx.lineTo(x + 4, y - 4);
        }
      }
      ctx.stroke();
      if (p < 1) {
        head(ax, ay, pal);
        head(bx, by, pal);
      }
      ctx.font = font(10);
      const tw = ctx.measureText(text).width + 10;
      ctx.save();
      ctx.translate(cx, cy);
      if (vertical) ctx.rotate(-Math.PI / 2);
      ctx.globalAlpha = clamp01(p * 1.6);
      ctx.fillStyle = chip;
      ctx.fillRect(-tw / 2, -7, tw, 14);
      ctx.fillStyle = pal.hot;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 0, 0.5);
      ctx.restore();
      ctx.textAlign = "left";
    };

    type Seg = { y0: number; y1: number; pal: Pal; chip: string };
    let segs: Seg[] = [];
    const toneAt = (y: number): Seg =>
      segs.find((s) => y >= s.y0 && y < s.y1) ?? { y0: 0, y1: H, pal: LIGHT, chip: LIGHT.chip };

    /** A vertical line coloured per plate it crosses, with an optional gap. */
    const vline = (x: number, a: number, b: number, key: keyof Pal, gapA = -1, gapB = -1) => {
      for (const s of segs) {
        let y0 = Math.max(a, s.y0);
        const y1 = Math.min(b, s.y1);
        if (y1 <= y0) continue;
        ctx.strokeStyle = s.pal[key];
        ctx.beginPath();
        if (gapA >= 0 && gapA < y1 && gapB > y0) {
          if (gapA > y0) {
            ctx.moveTo(x, y0);
            ctx.lineTo(x, gapA);
          }
          y0 = Math.max(y0, gapB);
        }
        if (y1 > y0) {
          ctx.moveTo(x, y0);
          ctx.lineTo(x, y1);
        }
        ctx.stroke();
      }
    };

    /**
     * Where a heading's first line of type ends, relative to its box. Read
     * once per heading (and again when its width changes), from the text's
     * own line boxes rather than the block's, which spans the column.
     */
    const specs = new Map<Element, string>();
    const ends = new Map<Element, { dx: number; dy: number; w: number }>();
    const lineEnd = (el: Element, r: DOMRect) => {
      const hit = ends.get(el);
      if (hit && Math.abs(hit.w - r.width) < 1) return hit;
      let dx = 0;
      let dy = 0;
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = Array.from(range.getClientRects()).filter((q) => q.width > 1 && q.height > 1);
        let top = Infinity;
        for (const q of rects) top = Math.min(top, q.top);
        let right = -Infinity;
        for (const q of rects) if (q.top < top + 6) right = Math.max(right, q.right);
        if (Number.isFinite(right)) {
          dx = right - r.left;
          dy = Math.max(0, top - r.top);
        }
      } catch {}
      const v = { dx, dy, w: r.width };
      ends.set(el, v);
      return v;
    };

    let lastRecheck = 0;
    const frame = () => {
      raf = 0;
      if (!alive) return;
      const now = performance.now();
      const sy = window.scrollY;
      // Fills that were mid-animation when classified settle here.
      if (now - lastRecheck > 700) {
        lastRecheck = now;
        recheck();
      }

      // Plates → tone segments down the viewport.
      const pr = plates.map((p) => ({ p, r: p.el.getBoundingClientRect() }));
      segs = pr
        .filter(({ r }) => r.bottom > 0 && r.top < H)
        .map(({ p, r }) => ({
          y0: Math.max(0, r.top),
          y1: Math.min(H, r.bottom),
          pal: p.dark ? DARK : LIGHT,
          chip: p.chip,
        }));

      // Measurable targets in view.
      const live: { t: Target; r: DOMRect }[] = [];
      for (const t of targets) {
        if (!near.has(t.el)) continue;
        const r = t.el.getBoundingClientRect();
        const [mw, mh] = MIN[t.kind];
        if (r.width < mw || r.height < mh) continue;
        if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
        const el = t.el as Element & { checkVisibility?: (o?: object) => boolean };
        if (
          t.kind !== "section" &&
          el.checkVisibility &&
          !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        )
          continue;
        live.push({ t, r });
      }

      // First sight: when each target's measuring starts.
      const booting = !reduced && now - bootT < BOOT_MS;
      const Rb = Math.hypot(Math.max(b0.x, W - b0.x), Math.max(b0.y, H - b0.y)) || 1;
      let arrivals = 0;
      for (const { t, r } of live) {
        let start = born.get(t.el);
        if (start === undefined) {
          if (reduced) start = -1e9;
          else if (booting) {
            const d = Math.hypot(r.left + r.width / 2 - b0.x, r.top + r.height / 2 - b0.y);
            const phase = t.tag === "H1" ? H1_AT : PHASE[t.kind];
            start = bootT + LANDED + phase + (Math.min(d, Rb) / Rb) * RIPPLE;
          } else {
            // Arrived by scrolling: measured now, a batch staggered slightly.
            start = now + Math.min(arrivals++, 6) * 45;
          }
          born.set(t.el, start);
        }
        if (start + LIFE_MS > busyUntil) busyUntil = start + LIFE_MS;
      }

      // Under the pointer (fine) or the last tap (touch): the smallest
      // non-section target that contains it.
      let focus: { t: Target; r: DOMRect } | null = null;
      // A backdrop that fills the view (a full-bleed canvas, the 3D hero) is
      // the sheet, not a part: never the thing under the pointer.
      const focusMax = 0.6 * W * H;
      if (fine && px >= 0) {
        let best = Infinity;
        for (const it of live) {
          if (it.t.kind === "section") continue;
          const { r } = it;
          if (r.width * r.height > focusMax) continue;
          if (px >= r.left && px <= r.right && py >= r.top && py <= r.bottom) {
            const a = r.width * r.height;
            if (a < best) {
              best = a;
              focus = it;
            }
          }
        }
      } else if (tapEl && now < tapUntil) {
        focus = live.find((it) => it.t === tapEl) ?? null;
      }
      if ((focus?.t.el ?? null) !== hoverKey) {
        hoverKey = focus?.t.el ?? null;
        hoverSpec = focus ? specOf(focus.t) : "";
        hoverBox = focus ? boxOf(focus.t) : null;
        hoverT0 = now;
      }

      // Title block: the plate across the middle of the viewport. Tall
      // plates (a policy, the pinned Services track) report the visible
      // heading you are in.
      const mid = H * 0.5;
      const at = pr.find(({ r }) => r.top <= mid && r.bottom > mid);
      if (at) {
        let name = at.p.name;
        if (at.p.heads.length) {
          at.p.heads.forEach((h, k) => {
            const hr = h.getBoundingClientRect();
            if (hr.top >= mid) return;
            const vis = h as HTMLElement & { checkVisibility?: (o?: object) => boolean };
            if (vis.checkVisibility && !vis.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
            name = subName(at.p, k);
          });
        }
        const n = at.p.sheet ?? total;
        const key = `${name}|${n}|${total}|${sheetMeta.chName}`;
        if (key !== sheetKey) {
          sheetKey = key;
          onSheetRef.current({ name, n, total, ...sheetMeta });
        }
      }

      // The fixed navs read this to recolour themselves over dark sheets.
      const navAt = pr.find(({ r }) => r.top <= 42 && r.bottom > 42);
      const nt = navAt?.p.dark ? "dark" : "light";
      if (nt !== navTone) {
        navTone = nt;
        html.dataset.xrNav = nt;
      }
      // ...and this to give the condensed pill a drawn ground, so copy
      // scrolling beneath it does not run through the bar. The pill's own
      // inline background says whether it has condensed; X-ray's overrides
      // never touch the inline value.
      const bg = navPill ? navPill.style.background || navPill.style.backgroundColor : "";
      const fill = !!bg && bg !== "transparent" && bg !== "none";
      if (fill !== navFill) {
        navFill = fill;
        if (fill) html.dataset.xrNavFill = "";
        else delete html.dataset.xrNavFill;
      }

      // Skip the paint when nothing moved and nothing is animating.
      const animating = now - bootT < BOOT_MS + 400 || now - hoverT0 < 400 || now < busyUntil || devs.length > 0;
      let sig = `${W}|${H}|${sy}|${px}|${py}|${tapUntil > now ? 1 : 0}`;
      for (const { r } of live) sig += `|${r.left | 0},${r.top | 0},${r.width | 0},${r.height | 0}`;
      if (sig !== lastSig || animating) {
        lastSig = sig;
        draw(now, live, focus);
      }
      raf = requestAnimationFrame(frame);
    };

    const draw = (now: number, live: { t: Target; r: DOMRect }[], focus: { t: Target; r: DOMRect } | null) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      placed.length = 0;
      OUT = small() ? 6 : 10;
      IN = small() ? 16 : 24;
      setSpacing(small() ? "0.6px" : "1.2px");
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      const fsz = small() ? 8 : 9;

      if (dock) {
        const d = dock.getBoundingClientRect();
        if (d.width) placed.push({ x: d.left - 6, y: d.top - 6, w: d.width + 12, h: d.height + 12 });
      }

      // ── Lamp: on the dark sheets the drawing is lit where you look ─────
      if (fine && px >= 0) {
        const lampR = 300;
        let lit = false;
        for (const s of segs) {
          if (s.pal !== DARK || s.y1 < py - lampR || s.y0 > py + lampR) continue;
          if (!lit) {
            const g = ctx.createRadialGradient(px, py, 0, px, py, lampR);
            g.addColorStop(0, lamp[0]);
            g.addColorStop(0.45, lamp[1]);
            g.addColorStop(1, lamp[2]);
            ctx.fillStyle = g;
            lit = true;
          }
          const y0 = Math.max(s.y0, py - lampR);
          const y1 = Math.min(s.y1, py + lampR);
          ctx.fillRect(px - lampR, y0, lampR * 2, y1 - y0);
        }
      }

      // ── Construction: the layout measure down every plate ─────────────
      const gutter = W < 768 ? 24 : Math.max(40, (W - 1440) / 2 + 40);
      const mp = reduced ? 1 : easeOut(clamp01((now - bootT - 260) / 700));
      if (mp > 0) {
        ctx.setLineDash([14, 4, 2, 4]);
        for (const { t, r } of live) {
          if (t.kind !== "section") continue;
          const pal = t.dark ? DARK : LIGHT;
          const y0 = Math.max(r.top, IN);
          const y1 = Math.min(r.bottom, H - IN);
          if (y1 <= y0) continue;
          ctx.strokeStyle = pal.faint;
          ctx.globalAlpha = mp;
          ctx.beginPath();
          for (const x of [gutter, W - gutter]) {
            ctx.moveTo(Math.round(x) + 0.5, y0);
            ctx.lineTo(Math.round(x) + 0.5, y0 + (y1 - y0) * mp);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // ── Sheet border, zone references and registration marks ──────────
      const fp = reduced ? 1 : easeOut(clamp01((now - bootT - 80) / 720));
      const cols = Math.max(4, Math.min(12, Math.round((W - IN * 2) / 180)));
      const rows = Math.max(3, Math.min(9, Math.round((H - IN * 2) / 170)));
      const zw = (W - IN * 2) / cols;
      const zh = (H - IN * 2) / rows;
      if (fp > 0) {
        const top = toneAt(OUT + 1);
        const bot = toneAt(H - OUT - 1);
        // Border lines grow from the four corners toward the middle of each
        // edge, a plotter head at every inner tip.
        const span = (W / 2 - OUT) * fp;
        const vspan = (H / 2 - OUT) * fp;
        for (const [y, s, inner] of [
          [OUT + 0.5, top, false],
          [IN + 0.5, top, true],
          [H - OUT - 0.5, bot, false],
          [H - IN - 0.5, bot, true],
        ] as const) {
          ctx.strokeStyle = inner ? s.pal.ink3 : s.pal.faint;
          ctx.beginPath();
          ctx.moveTo(OUT, y);
          ctx.lineTo(OUT + span, y);
          ctx.moveTo(W - OUT, y);
          ctx.lineTo(W - OUT - span, y);
          ctx.stroke();
          if (inner && fp < 1) {
            head(OUT + span, y, s.pal);
            head(W - OUT - span, y, s.pal);
          }
        }
        for (const [x, key] of [
          [OUT + 0.5, "faint"],
          [IN + 0.5, "ink3"],
          [W - OUT - 0.5, "faint"],
          [W - IN - 0.5, "ink3"],
        ] as const) {
          vline(x, OUT, OUT + vspan, key);
          vline(x, H - OUT - vspan, H - OUT, key);
          if (key === "ink3" && fp < 1) {
            head(x, OUT + vspan, toneAt(OUT + vspan).pal);
            head(x, H - OUT - vspan, toneAt(H - OUT - vspan).pal);
          }
        }

        const za = clamp01((fp - 0.45) / 0.55);
        if (za > 0) {
          ctx.globalAlpha = za;
          for (let k = 1; k < cols; k++) {
            const x = Math.round(IN + k * zw) + 0.5;
            ctx.strokeStyle = top.pal.ink3;
            ctx.beginPath();
            ctx.moveTo(x, OUT);
            ctx.lineTo(x, IN);
            ctx.stroke();
            ctx.strokeStyle = bot.pal.ink3;
            ctx.beginPath();
            ctx.moveTo(x, H - IN);
            ctx.lineTo(x, H - OUT);
            ctx.stroke();
          }
          for (let k = 1; k < rows; k++) {
            const y = Math.round(IN + k * zh) + 0.5;
            const s = toneAt(y);
            ctx.strokeStyle = s.pal.ink3;
            ctx.beginPath();
            ctx.moveTo(OUT, y);
            ctx.lineTo(IN, y);
            ctx.moveTo(W - IN, y);
            ctx.lineTo(W - OUT, y);
            ctx.stroke();
          }
          if (!small()) {
            // The zone under the pointer is lit on all four edges.
            const pc = px >= 0 ? Math.floor((px - IN) / zw) : -1;
            const prw = py >= 0 ? Math.floor((py - IN) / zh) : -1;
            ctx.font = font(8);
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            for (let k = 0; k < cols; k++) {
              const x = IN + (k + 0.5) * zw;
              const lit = fine && k === pc;
              ctx.fillStyle = lit ? top.pal.hot : top.pal.ink3;
              ctx.fillText(String(k + 1), x, (OUT + IN) / 2 + 0.5);
              ctx.fillStyle = lit ? bot.pal.hot : bot.pal.ink3;
              ctx.fillText(String(k + 1), x, H - (OUT + IN) / 2 + 0.5);
            }
            for (let k = 0; k < rows; k++) {
              const y = IN + (k + 0.5) * zh;
              const s = toneAt(y);
              const lit = fine && k === prw;
              ctx.fillStyle = lit ? s.pal.hot : s.pal.ink3;
              const ch = String.fromCharCode(65 + k);
              ctx.fillText(ch, (OUT + IN) / 2, y + 0.5);
              ctx.fillText(ch, W - (OUT + IN) / 2, y + 0.5);
            }
            ctx.textAlign = "left";
          }
          // Registration crosses at three inner corners (the fourth holds
          // the title block).
          for (const [x, y] of [
            [IN, IN],
            [W - IN, IN],
            [IN, H - IN],
          ] as const) {
            const s = toneAt(y);
            ctx.strokeStyle = s.pal.ink2;
            ctx.beginPath();
            ctx.arc(x + 0.5, y + 0.5, 3.5, 0, Math.PI * 2);
            ctx.moveTo(x - 7, y + 0.5);
            ctx.lineTo(x + 8, y + 0.5);
            ctx.moveTo(x + 0.5, y - 7);
            ctx.lineTo(x + 0.5, y + 8);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
      }

      // ── Measurements ──────────────────────────────────────────────────
      const budget = small() ? 10 : 24;
      let labels = 0;
      const tickLen = small() ? 6 : 9;
      const drawn: DOMRect[] = [];
      const viewArea = W * H;
      for (const { t, r } of live) {
        if (focus && t === focus.t) continue;
        // A backdrop that fills the view is the sheet itself; its plate is
        // already measured.
        if (t.kind !== "section" && r.width * r.height > 0.6 * viewArea) continue;
        // Stacked twins (crossfading panels, a pinned motif) are one drawing.
        if (drawn.some((d) => Math.abs(d.left - r.left) < 3 && Math.abs(d.top - r.top) < 3 && Math.abs(d.width - r.width) < 3 && Math.abs(d.height - r.height) < 3))
          continue;
        drawn.push(r);
        const start = born.get(t.el) ?? -1e9;
        const age = now - start;
        if (age < 0) continue;
        const p = reduced ? 1 : easeOut(clamp01(age / 340));
        const pal = t.dark ? DARK : LIGHT;
        const l = Math.round(r.left) + 0.5;
        const tp = Math.round(r.top) + 0.5;
        const rt = Math.round(r.right) - 0.5;
        const bt = Math.round(r.bottom) - 0.5;
        // While it is measured, the reading runs up to its value with the
        // trace: it is being measured, not labelled.
        const q = reduced ? 1 : easeInOut(clamp01(age / TRACE_MS));
        const dims = `${Math.round(r.width * q)} × ${Math.round(r.height * q)}`;

        if (t.kind === "section") {
          ctx.strokeStyle = pal.ink3;
          ctx.globalAlpha = p;
          ticks(Math.max(l, IN + 8), Math.max(tp, IN + 8), Math.min(rt, W - IN - 8), Math.min(bt, H - IN - 8), 22 * p);
          ctx.globalAlpha = 1;
          if (tp > IN + 2 && tp < H - 90) {
            label(`${t.tag}  ${dims}`, Math.max(l, gutter), tp + 12, pal.ink, t.chip, fsz, true, p);
          }
          continue;
        }

        // The outline the heads draw, then its fade back to the ticks.
        if (!reduced && age < LIFE_MS) {
          const fade = age < TRACE_MS + HOLD_MS ? 1 : 1 - clamp01((age - TRACE_MS - HOLD_MS) / FADE_MS);
          const strength = t.kind === "card" || t.kind === "figure" ? 0.6 : 0.9;
          if (fade > 0) trace(l, tp, rt, bt, q, pal, fade * strength);
        }

        ctx.strokeStyle = t.kind === "card" || t.kind === "figure" ? pal.ink3 : pal.ink2;
        ctx.globalAlpha = p;
        ticks(l, tp, rt, bt, Math.max(3, Math.min(tickLen, Math.min(r.width, r.height) * 0.22)) * p, pal);
        ctx.globalAlpha = 1;

        // The headline is dimensioned, not just labelled: its width is drawn
        // out from the middle by two heads while the reading counts up, with
        // extension lines down to the type, and it stays as the sheet's key
        // dimension. Its label then gives the type spec instead of repeating
        // the size (a drawing never dimensions the same thing twice).
        const isH1 = t.tag === "H1" && r.width > 160;
        if (isH1) {
          const dp = reduced ? 1 : easeOut(clamp01((age - 60) / 640));
          if (dp > 0) {
            const off = 20;
            const above = tp - off > IN + 16;
            const wy = above ? tp - off : bt + off;
            const y0 = above ? tp - 3 : bt + 3;
            const y1 = wy + (above ? -5 : 5);
            ctx.strokeStyle = pal.ink3;
            ctx.globalAlpha = clamp01(dp * 1.6);
            ctx.beginPath();
            ctx.moveTo(l, y0);
            ctx.lineTo(l, y1);
            ctx.moveTo(rt, y0);
            ctx.lineTo(rt, y1);
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = pal.ink;
            dimension(l, wy, rt, wy, `${Math.round(r.width * dp)}`, pal, t.chip, dp);
          }
        }

        // Labels only for things mostly in view and not the size of the view.
        const vw = Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0));
        const vh = Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0));
        if (labels >= budget || vw * vh < 0.5 * r.width * r.height || r.width * r.height > 0.7 * viewArea) continue;
        let text = `${t.tag} ${dims}`;
        if (isH1) {
          let spec = specs.get(t.el);
          if (spec === undefined) {
            spec = specOf(t);
            specs.set(t.el, spec);
          }
          text = `H1 · ${spec}`;
        }
        let ok: ReturnType<typeof label> = null;
        if (t.kind === "field") {
          ctx.font = font(fsz);
          const w = ctx.measureText(text).width + 8;
          ok = label(text, rt - w - 5, tp + 5, pal.ink, t.chip, fsz, false, p);
        } else if (t.kind === "card" || t.kind === "image" || t.kind === "figure") {
          ok = label(text, l + 5, tp + 5, pal.ink, t.chip, fsz, false, p);
        } else if (t.kind === "heading") {
          // Lettered in the free space after the first line of type, where
          // nothing else is; above the block only when the line is full.
          const end = lineEnd(t.el, r);
          ctx.font = font(fsz);
          const w = ctx.measureText(text).width + 8;
          const x = l + end.dx + 12;
          if (end.dx > 0 && x + w <= Math.min(rt, W - IN - 4)) {
            ok = label(text, x, tp + end.dy + 3, pal.ink, t.chip, fsz, false, p);
          }
          if (!ok) {
            const above = tp - fsz - 10;
            ok = label(text, l, above > IN + 2 ? above : bt + 4, pal.ink, t.chip, fsz, false, p);
          }
        } else {
          const above = tp - fsz - 10;
          ok =
            label(text, l, above > IN + 2 ? above : bt + 4, pal.ink, t.chip, fsz, false, p) ??
            label(text, l, bt + 4, pal.ink, t.chip, fsz, false, p);
        }
        if (ok) labels++;
      }

      // ── The carriage plotting a revealed drawing in ─────────────────────
      // It rides the edge of the drawing's own clip (read from the same
      // animation), a hot line with a trail of just-plotted light behind it
      // and a head where it meets each edge of the drawing.
      for (const d of devs) {
        const k = d.anim.effect?.getComputedTiming().progress;
        if (typeof k !== "number" || k <= 0 || k >= 1) continue;
        const r = d.el.getBoundingClientRect();
        const x = Math.round(r.left + r.width * k) + 0.5;
        if (x < -2 || x > W + 2) continue;
        const y0 = Math.max(r.top, IN);
        const y1 = Math.min(r.bottom, H - IN);
        if (y1 <= y0) continue;
        const fade = Math.min(1, k / 0.06, (1 - k) / 0.08);
        for (const s of segs) {
          const a = Math.max(y0, s.y0);
          const b = Math.min(y1, s.y1);
          if (b <= a) continue;
          const trail = ctx.createLinearGradient(x - 90, 0, x, 0);
          trail.addColorStop(0, s.pal.trail0);
          trail.addColorStop(1, s.pal.trail1);
          ctx.globalAlpha = fade;
          ctx.fillStyle = trail;
          ctx.fillRect(x - 90, a, 90, b - a);
          ctx.beginPath();
          ctx.moveTo(x, a);
          ctx.lineTo(x, b);
          ctx.strokeStyle = s.pal.rail;
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.strokeStyle = s.pal.hot;
          ctx.lineWidth = 1.25;
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.globalAlpha = 1;
        }
        if (r.top >= IN && r.top <= H - IN) head(x, r.top, toneAt(r.top).pal, fade);
        if (r.bottom >= IN && r.bottom <= H - IN) head(x, r.bottom, toneAt(r.bottom - 1).pal, fade);
      }

      // ── Crosshair ─────────────────────────────────────────────────────
      if (fine && px >= 0) {
        const gap = 14;
        vline(Math.round(px) + 0.5, IN, H - IN, "cross", py - gap, py + gap);
        const s = toneAt(py);
        ctx.strokeStyle = s.pal.cross;
        ctx.beginPath();
        const y = Math.round(py) + 0.5;
        ctx.moveTo(IN, y);
        ctx.lineTo(Math.max(IN, px - gap), y);
        ctx.moveTo(Math.min(W - IN, px + gap), y);
        ctx.lineTo(W - IN, y);
        ctx.stroke();
        // Where the crosshair meets the border.
        const top = toneAt(IN + 1);
        const bot = toneAt(H - IN - 1);
        ctx.fillStyle = top.pal.hot;
        ctx.beginPath();
        ctx.moveTo(px, IN + 1);
        ctx.lineTo(px - 4, IN - 5);
        ctx.lineTo(px + 4, IN - 5);
        ctx.fill();
        ctx.fillStyle = bot.pal.hot;
        ctx.beginPath();
        ctx.moveTo(px, H - IN - 1);
        ctx.lineTo(px - 4, H - IN + 5);
        ctx.lineTo(px + 4, H - IN + 5);
        ctx.fill();
        ctx.fillStyle = s.pal.hot;
        ctx.beginPath();
        ctx.moveTo(IN + 1, py);
        ctx.lineTo(IN - 5, py - 4);
        ctx.lineTo(IN - 5, py + 4);
        ctx.moveTo(W - IN - 1, py);
        ctx.lineTo(W - IN + 5, py - 4);
        ctx.lineTo(W - IN + 5, py + 4);
        ctx.fill();
      }

      // ── The element under the pointer, fully dimensioned ─────────────
      if (focus) {
        const { t, r } = focus;
        const pal = t.dark ? DARK : LIGHT;
        const hp = reduced ? 1 : easeOut(clamp01((now - hoverT0) / 260));
        const l = Math.round(r.left) + 0.5;
        const tp = Math.round(r.top) + 0.5;
        const rt = Math.round(r.right) - 0.5;
        const bt = Math.round(r.bottom) - 0.5;
        // The box model, in drafting terms: padding is a cut face, so it is
        // section-hatched; the content box is a dashed hidden line; margin
        // is a dotted extension around the outside.
        if (hoverBox) {
          const { p: pd, b: bd, m: mg } = hoverBox;
          const ox = r.left + bd[3];
          const oy = r.top + bd[0];
          const ow = r.width - bd[1] - bd[3];
          const oh = r.height - bd[0] - bd[2];
          const ix = ox + pd[3];
          const iy = oy + pd[0];
          const iw = ow - pd[1] - pd[3];
          const ih = oh - pd[0] - pd[2];
          if (iw > 0 && ih > 0 && (pd[0] >= 2 || pd[1] >= 2 || pd[2] >= 2 || pd[3] >= 2)) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(ox, oy, ow, oh);
            ctx.rect(ix, iy, iw, ih);
            ctx.clip("evenodd");
            ctx.beginPath();
            const step = 6;
            for (let k = -oh; k < ow; k += step) {
              ctx.moveTo(ox + k, oy + oh);
              ctx.lineTo(ox + k + oh, oy);
            }
            ctx.strokeStyle = pal.ink;
            ctx.globalAlpha = (t.dark ? 0.34 : 0.26) * hp;
            ctx.stroke();
            ctx.restore();
            ctx.save();
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = pal.ink2;
            ctx.globalAlpha = 0.9 * hp;
            ctx.strokeRect(Math.round(ix) + 0.5, Math.round(iy) + 0.5, Math.round(iw) - 1, Math.round(ih) - 1);
            ctx.restore();
          }
          if (mg.some((v) => v >= 2)) {
            ctx.save();
            ctx.setLineDash([1, 3]);
            ctx.strokeStyle = pal.ink2;
            ctx.globalAlpha = 0.85 * hp;
            ctx.strokeRect(
              Math.round(r.left - mg[3]) + 0.5,
              Math.round(r.top - mg[0]) + 0.5,
              Math.round(r.width + mg[1] + mg[3]) - 1,
              Math.round(r.height + mg[0] + mg[2]) - 1,
            );
            ctx.restore();
          }
        }

        ctx.save();
        if (t.dark) {
          ctx.shadowColor = pal.glow;
          ctx.shadowBlur = 8;
        }
        ctx.strokeStyle = pal.hot;
        ctx.globalAlpha = hp;
        ctx.strokeRect(l, tp, rt - l, bt - tp);
        ticks(l - 4, tp - 4, rt + 4, bt + 4, 10);
        ctx.restore();

        // Width above (or below when there is no room), height to the right
        // (or left), each with extension lines from the corners.
        ctx.strokeStyle = pal.hot;
        const off = 18;
        const wy = tp - off > IN + 14 ? tp - off : bt + off;
        const hx = rt + off < W - IN - 14 ? rt + off : l - off;
        ctx.globalAlpha = 0.7 * hp;
        ctx.beginPath();
        ctx.moveTo(l, wy < tp ? tp - 3 : bt + 3);
        ctx.lineTo(l, wy + (wy < tp ? -4 : 4));
        ctx.moveTo(rt, wy < tp ? tp - 3 : bt + 3);
        ctx.lineTo(rt, wy + (wy < tp ? -4 : 4));
        if (r.height > 26) {
          ctx.moveTo(hx > rt ? rt + 3 : l - 3, tp);
          ctx.lineTo(hx + (hx > rt ? 4 : -4), tp);
          ctx.moveTo(hx > rt ? rt + 3 : l - 3, bt);
          ctx.lineTo(hx + (hx > rt ? 4 : -4), bt);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        dimension(l, wy, rt, wy, `${Math.round(r.width)}`, pal, t.chip, hp);
        if (r.height > 26) dimension(hx, tp, hx, bt, `${Math.round(r.height)}`, pal, t.chip, hp);

        // Tag, sheet coordinates and the spec, on a strip under the box.
        const sx = Math.max(IN + 4, l);
        let sy2 = bt + (wy > bt ? off + 14 : 8);
        if (sy2 > H - IN - 40) sy2 = Math.max(IN + 4, tp - (wy < tp ? off + 34 : 26));
        const headTxt = `${t.tag} · X ${pad(r.left + window.scrollX, 4)} Y ${pad(r.top + window.scrollY, 4)}`;
        const a = label(headTxt, sx, sy2, pal.hot, t.chip, small() ? 8 : 9.5, true, hp);
        if (hoverSpec && a) label(hoverSpec, sx, sy2 + a.h + 2, pal.ink, t.chip, small() ? 8 : 9, true, hp);
      }

      // Pointer readout: zone and sheet coordinates beside the cursor.
      if (fine && px >= 0) {
        const zc = Math.min(cols, Math.max(1, Math.floor((px - IN) / zw) + 1));
        const zr = String.fromCharCode(65 + Math.min(rows - 1, Math.max(0, Math.floor((py - IN) / zh))));
        const s = toneAt(py);
        const text = `${zr}${zc} · X ${pad(px + window.scrollX, 4)} Y ${pad(py + window.scrollY, 4)}`;
        const lx = px + 16 + 170 > W - IN ? px - 16 - 160 : px + 16;
        label(text, lx, py + 12, s.pal.ink, s.chip, 9, true, 0.95);
      }
    };

    const kick = () => {
      if (alive && !raf) raf = requestAnimationFrame(frame);
    };

    // ── Inputs ──────────────────────────────────────────────────────────
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      px = e.clientX;
      py = e.clientY;
    };
    const onLeave = () => {
      px = -1;
      py = -1;
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      // Touch has no hover: a tap measures what it lands on for a moment.
      const x = e.clientX;
      const y = e.clientY;
      let best: Target | null = null;
      let area = Infinity;
      const maxArea = 0.6 * window.innerWidth * window.innerHeight;
      for (const t of targets) {
        if (t.kind === "section" || !near.has(t.el)) continue;
        const r = t.el.getBoundingClientRect();
        if (r.width * r.height > maxArea) continue;
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && r.width * r.height < area) {
          area = r.width * r.height;
          best = t;
        }
      }
      tapEl = best;
      tapUntil = performance.now() + 2600;
    };

    // ── Revealed drawings, plotted in ───────────────────────────────────
    // X-ray lays each lens's drawing over its whole stage (xray.css). It is
    // not just there: a carriage plots it in left to right, a beat after the
    // wipe lands (and at once when a card's lens turns on under the pointer).
    // The clip is the drawing's own animation; the canvas reads its progress
    // to draw the carriage on the same edge.
    const develop = (el: HTMLElement, delay: number, duration: number) => {
      if (reduced || !el.isConnected) return;
      devs.find((d) => d.el === el)?.anim.cancel();
      devs = devs.filter((d) => d.el !== el);
      const anim = el.animate(
        { clipPath: ["inset(-2px 100% -2px -2px)", "inset(-2px -2px -2px -2px)"] },
        { duration, delay: Math.max(0, delay), easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "backwards" },
      );
      const entry = { el, anim };
      devs.push(entry);
      const drop = () => {
        devs = devs.filter((d) => d !== entry);
        kick();
      };
      anim.finished.then(drop, drop);
      kick();
    };
    const lensLit = new WeakSet<Element>();
    const lensObs = new MutationObserver((records) => {
      for (const rec of records) {
        const l = rec.target as HTMLElement;
        const lit = l.classList.contains("is-on");
        if (lit && !lensLit.has(l)) {
          lensLit.add(l);
          const c = l.querySelector<HTMLElement>(":scope > .lens-content");
          if (c && performance.now() - bootT > DEVELOP_AT) develop(c, 0, DEVELOP_HOVER_MS);
        } else if (!lit) lensLit.delete(l);
      }
    });
    const developAll = () => {
      const wait = bootT + DEVELOP_AT - performance.now();
      document.querySelectorAll<HTMLElement>(".lens.is-on > .lens-content").forEach((c) => {
        if (!c.closest("[data-xray-skip]")) develop(c, wait, DEVELOP_MS);
      });
    };

    // ── Photographs → line work ─────────────────────────────────────────
    // One image at a time, those in view first and nearest the wipe's origin
    // first, so the drawing develops outward from where the wipe began.
    // Images that have not loaded yet (lazy, below the fold) are drawn when
    // they arrive. Made once per image and size, then cached for the session.
    let artRun = 0;
    const idle = (cb: () => void) => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout: 120 });
      else window.setTimeout(cb, 16);
    };
    const darkOf = (img: Element) => {
      const p = img.closest(".plate-paper, .plate-bone, .plate-ink, .plate-night");
      return !!p && (p.classList.contains("plate-ink") || p.classList.contains("plate-night"));
    };
    const drawImages = () => {
      const run = ++artRun;
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("img")).filter(
        (img) => !img.closest(".xr-own, [data-xray-skip], .lens-layer, .cold-open"),
      );
      const score = (img: HTMLImageElement) => {
        const r = img.getBoundingClientRect();
        const inView = r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
        const d = Math.hypot(r.left + r.width / 2 - b0.x, r.top + r.height / 2 - b0.y);
        return (inView ? 0 : 1e6) + d;
      };
      const queue = imgs.map((img) => ({ img, s: score(img) })).sort((a, b) => a.s - b.s).map((q) => q.img);
      const step = () => {
        if (!alive || run !== artRun) return;
        const img = queue.shift();
        if (!img) return;
        if (!img.complete || !img.naturalWidth) {
          img.addEventListener(
            "load",
            () => {
              if (alive) void drawImageAsLines(img, darkOf(img) ? art.dark : art.light, darkOf(img));
            },
            { once: true },
          );
          step();
          return;
        }
        const dark = darkOf(img);
        void drawImageAsLines(img, dark ? art.dark : art.light, dark).finally(() => idle(step));
      };
      step();
    };

    // New nodes (a slide, a lightbox, a page) are classified and measured.
    let recollectTimer = 0;
    const stopWatch = watchMutations(() => {
      window.clearTimeout(recollectTimer);
      recollectTimer = window.setTimeout(() => {
        collect();
        drawImages();
      }, 160);
    });

    resize();
    classify();
    collect();
    developAll();
    // Photographs are redrawn once the wipe has landed: reading their pixels
    // is main-thread work, and during the wipe every change under the
    // circle re-renders the live snapshot. They show as faint ghosts until
    // then, and develop into line work as the second beat plays.
    const artWait = Math.max(0, bootT + WIPE_DONE_MS - performance.now());
    const artTimer = window.setTimeout(drawImages, artWait);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    kick();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      raf = 0;
      io?.disconnect();
      lensObs.disconnect();
      devs.forEach((d) => d.anim.cancel());
      devs = [];
      stopWatch();
      window.clearTimeout(recollectTimer);
      window.clearTimeout(artTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      delete html.dataset.xrNav;
      delete html.dataset.xrNavFill;
    };
    // Re-collect on a client-side navigation; boot/reduced/fine are fixed for
    // the life of one X-ray session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  return <canvas ref={canvasRef} className="xr-own xr-measure" aria-hidden />;
}
