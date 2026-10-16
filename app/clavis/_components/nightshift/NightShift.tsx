"use client";

import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import { Plate } from "@/components/Plate";
import { GiantTitle } from "@/components/services/GiantTitle";
import { clamp01, lerp, seg } from "@/components/services/scene/engine";
import { scrollToY } from "@/lib/scroll";

import { NIGHT_CHAPTERS, NIGHT_SHIFT_LABEL, NIGHT_SHIFT_NOTE, type NightChapter } from "../content";
import { drawNight, type NightFrame } from "./scene";
import { CHAPTER_COUNT, chapterAt, chapterEnd, chapterStart, CUTS, dawnAt, stillOf } from "./timeline";
import { useNightCanvas } from "./useNightCanvas";

/**
 * 02 · THE NIGHT SHIFT. The page's one signature moment: a pinned plate on
 * Clavis's night, where the scroll runs one night at an illustrative hotel
 * from the evening, through the 01:00 audit, to the morning briefing and the
 * one tap that inks the night's drafts (scene.ts has the beats and their
 * sources). Built like the homepage's Services plate, by the same rules:
 *
 *   - the track pins a one-screen stage; the copy CUTS between chapters
 *     (never two ledes at once), while the drawing runs on continuously;
 *   - wherever the visitor stops, the chapter they are reading plays on to
 *     its end (the playhead), and scrolling back rewinds it;
 *   - each chapter's giant title is drafted as it takes over;
 *   - the rail's dashes are tabs, Left/Right/Up/Down step chapters while the
 *     plate covers the viewport, and below md nothing pins: each chapter
 *     carries its own copy of the scene, played as it scrolls into view.
 */

const COUNT = CHAPTER_COUNT;
/** Track height in viewport heights. */
const TRACK_VH = 340;
/** The film starts when the track's top is this far up the viewport, so the
 *  hotel is drafted while the plate rises, not after it pins. */
const LEAD = 0.55;
/** Half-width of a copy cut, in film progress (about 50px of scroll). */
const CUTW = 0.018;
/** The playhead's speed when it plays a chapter on by itself, per second. */
const AUTO = 0.075;
/** Still for this long counts as resting. */
const REST_MS = 240;

const EASE = [0.22, 1, 0.36, 1] as const;

const titleLabel = (c: NightChapter, i: number) =>
  `0${i + 1} · ${c.title.toUpperCase()}${c.time ? ` · ${c.time}` : ""} · JAKARTA 800 · −40`;

/** Copy visibility for chapter i at progress p: full inside, gone at the cuts. */
function copyRange(i: number): [number[], number[]] {
  const s = chapterStart(i);
  const e = chapterEnd(i);
  if (i === 0) return [[e - CUTW, e], [1, 0]];
  if (i === COUNT - 1) return [[s, s + CUTW], [0, 1]];
  return [[s, s + CUTW, e - CUTW, e], [0, 1, 1, 0]];
}

function readable(p: number): boolean {
  for (const c of CUTS) if (Math.abs(p - c) < CUTW * 0.8) return false;
  return true;
}

/* ─── The pinned stage's canvas ─────────────────────────────────────────── */

type Region = {
  ox: number;
  oy: number;
  ob: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  top: number;
  bottom: number;
  edge: number;
  band0: number;
  band1: number;
  layout: "side" | "band";
  /** Band layout: the left edge the ledger column may take, beside the copy. */
  colX: number;
  fadeL: number;
  fadeTop: number;
};

function NightStage({ trackRef }: { trackRef: RefObject<HTMLDivElement | null> }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const dawnRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ top: 0, run: 1, vh: 1, at: 0 });
  const region = useRef<Region>({
    ox: 0, oy: 0, ob: 0, x0: 0, x1: 1, y0: 0, y1: 1, top: 0, bottom: 1, edge: 1,
    band0: NaN, band1: NaN, layout: "side", colX: 0, fadeL: 0, fadeTop: 0,
  });
  const st = useRef({
    F: null as NightFrame | null,
    pd: NaN,
    prevY: NaN,
    moveAt: 0,
    dir: 1,
    glideAt: -1e9,
    pokeAt: -1,
    pokeX: NaN,
    pokeY: NaN,
    dawn: -1,
  });

  const measureTrack = () => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    geo.current.top = r.top + window.scrollY;
    geo.current.vh = window.innerHeight;
    geo.current.run = Math.max(1, r.height - window.innerHeight);
    geo.current.at = performance.now();
  };

  const measure = () => {
    measureTrack();
    const wrap = wrapRef.current;
    const stage = wrap?.parentElement;
    if (!wrap || !stage) return;
    const s = stage.getBoundingClientRect();
    const w = s.width;
    const h = s.height;
    const q = (sel: string) => Array.from(stage.querySelectorAll<HTMLElement>(sel)).map((e) => e.getBoundingClientRect());
    const head = q("[data-ns-head]")[0];
    const foot = q("[data-ns-foot]")[0];
    const copies = q("[data-ns-copy]");
    if (!head || !foot) return;
    const x1 = head.right - s.left;
    const copyRight = Math.max(0, ...copies.map((r) => r.right - s.left));
    const copyBottom = Math.max(0, ...copies.map((r) => r.bottom - s.top));
    // The giant title's cap line and baseline (Jakarta 800 at line-height
    // 0.9: cap 0.115em, baseline 0.86em down).
    let gtTop = h;
    let fs = 0;
    for (const g of Array.from(stage.querySelectorAll<HTMLElement>(".gt"))) {
      gtTop = Math.min(gtTop, g.getBoundingClientRect().top - s.top);
      fs = Math.max(fs, parseFloat(getComputedStyle(g).fontSize) || 0);
    }
    const capY = gtTop + 0.115 * fs;
    const baseY = gtTop + 0.86 * fs;
    const dimShown = h > 780;
    const legible = (dimShown ? gtTop - 0.145 * fs : capY) - 12;
    const R = region.current;
    R.band0 = capY - 0.03 * fs;
    R.band1 = baseY + 0.03 * fs;
    if (w >= 1024 && h <= w * 1.02) {
      R.layout = "side";
      R.x0 = copyRight + 48;
      R.x1 = x1;
      R.y0 = head.bottom - s.top + 18;
      R.y1 = baseY;
      R.top = head.bottom - s.top + 14;
      R.bottom = legible;
      R.edge = x1;
      R.ox = Math.max(0, Math.round(copyRight - 140));
      R.oy = Math.max(0, Math.round(head.bottom - s.top - 40));
      R.ob = Math.max(0, Math.round(h - (foot.top - s.top) - 6));
      R.fadeL = 170;
      R.fadeTop = 36;
    } else {
      // Portrait, or a narrower landscape: the band below the copy.
      // Portrait, or a narrower landscape: the dial and the hotel take the
      // band below the copy, its whole width; the figure block and the
      // ledger (and later the briefing) take the column beside the copy.
      R.layout = "band";
      const band0 = copyBottom + 14;
      R.x0 = head.left - s.left;
      R.x1 = x1;
      R.y0 = band0;
      R.y1 = baseY;
      R.top = head.bottom - s.top + 14;
      R.bottom = legible;
      R.edge = x1;
      R.colX = copyRight + 32;
      R.ox = 0;
      R.oy = Math.max(0, Math.round(head.bottom - s.top - 40));
      R.ob = Math.max(0, Math.round(h - (foot.top - s.top) - 6));
      R.fadeL = 0;
      R.fadeTop = 40;
    }
    const css = { left: `${R.ox}px`, top: `${R.oy}px`, bottom: `${R.ob}px` };
    if (wrap.style.left !== css.left) wrap.style.left = css.left;
    if (wrap.style.top !== css.top) wrap.style.top = css.top;
    if (wrap.style.bottom !== css.bottom) wrap.style.bottom = css.bottom;
  };

  useNightCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: trackRef,
    pokeRoot: () => wrapRef.current?.parentElement ?? null,
    measure,
    draw: (h) => {
      // Layout above the plate can shift (fonts, images): re-measure now and
      // then rather than reading layout every frame.
      if (h.now - geo.current.at > 1000) measureTrack();
      const { top, run, vh } = geo.current;
      const span = run + LEAD * vh;
      const sy = window.scrollY;
      const raw = (sy - (top - LEAD * vh)) / span;
      const p = clamp01(raw);
      const R = region.current;
      const S = st.current;
      const F =
        S.F ??
        (S.F = {
          p: h.p, view: h.view, t: 0, prog: 0, x0: 0, x1: 1, y0: 0, y1: 1, bottom: 1, top: 0, edge: 1,
          px: 0, py: 0, mx: NaN, my: NaN, poke: Infinity, pokeX: NaN, pokeY: NaN, xray: false,
          layout: "side", figure: true, colX: 0,
        });

      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) {
        S.moveAt = h.now;
        if (Math.abs(dy) > 0.25) S.dir = dy > 0 ? 1 : -1;
      }
      const resting = h.now - S.moveAt > REST_MS;
      let busy = false;

      /* ── The playhead ── */
      if (h.reduced) {
        // A complete still per chapter.
        S.pd = stillOf(chapterAt(p));
      } else if (!(S.pd === S.pd) || Math.abs(p - S.pd) > 0.35) {
        S.pd = p;
      } else if (p >= S.pd) {
        S.pd = p;
      } else if (dy < -0.25) {
        // Scrolling back rewinds the night with the scroll.
        S.pd = p + (S.pd - p) * Math.exp(-h.dt * 7);
        busy = S.pd - p > 0.0005;
      }
      if (!h.reduced && resting && !h.pressed && raw > -0.05 && raw < 1.02) {
        const k = chapterAt(p);
        const end = stillOf(k);
        if (readable(p) && S.pd < end) {
          const left = end - S.pd;
          S.pd = Math.min(end, S.pd + h.dt * AUTO * Math.max(0.25, Math.min(1, left / 0.05)));
          busy = true;
        }
        // A stop inside a cut glides on to the chapter the scroll was heading for.
        if (!readable(p) && h.now - S.glideAt > 1400) {
          for (const c of CUTS) {
            if (Math.abs(p - c) < CUTW * 0.8) {
              const target = S.dir > 0 ? c + CUTW * 1.6 : c - CUTW * 1.6;
              S.glideAt = h.now;
              scrollToY(top - LEAD * vh + target * span, { duration: 0.6 });
            }
          }
        }
      }

      // Pointer and taps, in stage coordinates. The stage is sticky, so its
      // top is only off zero while the plate arrives or leaves.
      const rel = sy - top;
      const stageTop = rel < 0 ? -rel : rel > run ? run - rel : 0;
      if (h.poke && h.poke.at !== S.pokeAt) {
        S.pokeAt = h.poke.at;
        S.pokeX = h.poke.x;
        S.pokeY = h.poke.y - stageTop;
      }
      if (h.p.ox !== R.ox || h.p.oy !== R.oy) {
        h.p.ox = R.ox;
        h.p.oy = R.oy;
        h.p.begin();
      }
      h.p.noLabel0 = R.band0 - 6;
      h.p.noLabel1 = R.band1;

      F.t = h.t;
      F.prog = clamp01(S.pd);
      F.x0 = R.x0;
      F.x1 = R.x1;
      F.y0 = R.y0;
      F.y1 = R.y1;
      F.top = R.top;
      F.bottom = R.bottom;
      F.edge = R.edge;
      F.px = h.px;
      F.py = h.py;
      F.mx = h.mx;
      F.my = h.my - stageTop;
      F.poke = S.pokeAt >= 0 ? (h.now - S.pokeAt) / 1000 : Infinity;
      F.pokeX = S.pokeX;
      F.pokeY = S.pokeY;
      F.xray = h.xray;
      F.layout = R.layout;
      F.colX = R.colX;
      F.figure = true;
      const tapping = drawNight(F);

      // The morning on the plate itself, from the same playhead as the
      // scene's, so the plate warms as the bead rises. Hidden at zero, so
      // the night holds no layer for it.
      const dawn = dawnAt(F.prog);
      const dl = dawnRef.current;
      if (dl && Math.abs(dawn - S.dawn) > 0.006) {
        S.dawn = dawn;
        dl.style.opacity = dawn.toFixed(3);
        dl.style.visibility = dawn > 0.004 ? "visible" : "hidden";
      }

      // The word stands in front of the drawing.
      if (R.band1 > R.band0) h.p.dimBand(R.band0, R.band1, readable(p) ? 0.34 : 0.7);
      if (R.ox > 0 && R.fadeL > 0) h.p.fadeLeft(R.ox, R.fadeL);
      if (R.fadeTop > 0) h.p.fadeTop(R.oy, R.fadeTop);
      if (R.ob > 0) h.p.fadeBottom(R.oy + h.h, 40);
      return busy || tapping;
    },
  });

  return (
    <>
      <div ref={dawnRef} className="ns-dawn" aria-hidden />
      <div ref={wrapRef} className="ns-scene" aria-hidden>
        <canvas ref={glowRef} className="ns-glow" />
        <canvas ref={crispRef} className="ns-crisp" />
      </div>
    </>
  );
}

/* ─── Below md: one copy of the scene per chapter ───────────────────────── */

function NightMotif({ index }: { index: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ top: 0, at: 0 });
  const st = useRef({ F: null as NightFrame | null, pd: NaN, prevY: NaN, moveAt: 0, pokeAt: -1, pokeX: NaN, pokeY: NaN });

  const measureTop = () => {
    const el = wrapRef.current;
    if (!el) return;
    geo.current.top = el.getBoundingClientRect().top + window.scrollY;
    geo.current.at = performance.now();
  };

  useNightCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: wrapRef,
    measure: measureTop,
    draw: (h) => {
      if (h.now - geo.current.at > 1000) measureTop();
      const S = st.current;
      const F =
        S.F ??
        (S.F = {
          p: h.p, view: h.view, t: 0, prog: 0, x0: 0, x1: 1, y0: 0, y1: 1, bottom: 1, top: 0, edge: 1,
          px: 0, py: 0, mx: NaN, my: NaN, poke: Infinity, pokeX: NaN, pokeY: NaN, xray: false,
          layout: "phone", figure: false, colX: 0,
        });
      const vh = window.innerHeight;
      const sy = window.scrollY;
      const rel = geo.current.top - sy;
      const s = chapterStart(index);
      // Plays across the chapter as the canvas rises from the bottom of the
      // screen to about a third of the way down.
      const p = lerp(s, stillOf(index), seg(vh * 0.95 - rel, 0, vh * 0.62));
      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) S.moveAt = h.now;
      const resting = h.now - S.moveAt > REST_MS;
      let busy = false;
      if (h.reduced) S.pd = stillOf(index);
      else if (!(S.pd === S.pd) || p >= S.pd) S.pd = p;
      else if (dy < -0.25) {
        S.pd = p + (S.pd - p) * Math.exp(-h.dt * 7);
        busy = S.pd - p > 0.0005;
      }
      const end = stillOf(index);
      if (!h.reduced && resting && rel < vh * 0.75 && rel > -h.h * 0.6 && S.pd < end) {
        S.pd = Math.min(end, S.pd + h.dt * AUTO * 1.3);
        busy = true;
      }
      if (h.poke && h.poke.at !== S.pokeAt) {
        S.pokeAt = h.poke.at;
        const r = wrapRef.current?.getBoundingClientRect();
        S.pokeX = h.poke.x - (r?.left ?? 0);
        S.pokeY = h.poke.y - (r?.top ?? rel);
      }
      F.t = h.t;
      F.prog = clamp01(S.pd);
      F.x0 = 0;
      F.x1 = h.w;
      F.y0 = 6;
      F.y1 = h.h - 4;
      F.top = 4;
      F.bottom = h.h - 4;
      F.edge = h.w - 14;
      F.px = 0;
      F.py = 0;
      F.mx = NaN;
      F.my = NaN;
      F.poke = S.pokeAt >= 0 ? (h.now - S.pokeAt) / 1000 : Infinity;
      F.pokeX = S.pokeX;
      F.pokeY = S.pokeY;
      F.xray = h.xray;
      F.layout = "phone";
      F.figure = false;
      return drawNight(F) || busy;
    },
  });

  return (
    <div ref={wrapRef} className="ns-motif" aria-hidden>
      <canvas ref={glowRef} className="ns-glow" />
      <canvas ref={crispRef} className="ns-crisp" />
    </div>
  );
}

/* ─── Copy ──────────────────────────────────────────────────────────────── */

function Tags({ c }: { c: NightChapter }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {c.tags.map((tag) => (
        <li key={tag} className="mono-label ns-tag px-3 py-2">
          {tag}
        </li>
      ))}
      {c.roadmapTag && <li className="mono-label ns-tag ns-tag-draft px-3 py-2">{c.roadmapTag}</li>}
    </ul>
  );
}

function Panel({
  chapter,
  index,
  progress,
  isActive,
}: {
  chapter: NightChapter;
  index: number;
  progress: MotionValue<number>;
  isActive: boolean;
}) {
  const [inR, outR] = copyRange(index);
  const opacity = useTransform(progress, inR, outR);
  const s = chapterStart(index);
  const e = chapterEnd(index);
  const y = useTransform(progress, [s, e], [28, -28]);
  const x = useTransform(progress, [s, e], [40, -40]);

  return (
    <motion.div className="absolute inset-0" style={{ pointerEvents: isActive ? "auto" : "none" }} aria-hidden={!isActive}>
      <div className="absolute inset-x-0 bottom-0 z-[2] px-6 pb-[1.6vh] md:px-10">
        <motion.div style={{ opacity, x, willChange: "transform, opacity" }}>
          <GiantTitle text={chapter.title} em={chapter.em} label={titleLabel(chapter, index)} active={isActive} replay cap="24vh" />
        </motion.div>
      </div>
      <div className="absolute inset-x-0 top-0 z-[3] px-6 pt-[4.5vh] md:px-10">
        <div className="mx-auto max-w-[1440px]">
          <motion.div data-ns-copy className="ns-copy" style={{ opacity, y, willChange: "transform, opacity" }}>
            <div className="mono-label ns-num mb-6">
              0{index + 1} / 0{COUNT}
              {chapter.time && <span className="ns-time"> · {chapter.time}</span>}
            </div>
            <p className="ns-lede mb-5">{chapter.lede}</p>
            <p className="ns-body mb-8">{chapter.body}</p>
            <Tags c={chapter} />
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

/* ─── The plate ─────────────────────────────────────────────────────────── */

export function NightShift() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: [`start ${LEAD}`, "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const next = chapterAt(p);
    setActive((prev) => (prev === next ? prev : next));
  });

  const jumpTo = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const vh = window.innerHeight;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const run = el.offsetHeight - vh;
    const s = chapterStart(i);
    const e = chapterEnd(i);
    // Inside the chapter, past its cut: the playhead plays the rest.
    const p = i === 0 ? 0.04 : lerp(s, e, 0.25);
    scrollToY(top - LEAD * vh + p * (run + LEAD * vh), { duration: 1.1 });
  }, []);

  // Arrow keys step the chapters while the plate covers the viewport.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = trackRef.current;
      if (!el || e.altKey || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const r = el.getBoundingClientRect();
      if (r.top > 24 || r.bottom < window.innerHeight - 24) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        if (active >= COUNT - 1) return;
        e.preventDefault();
        jumpTo(active + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        if (active <= 0) return;
        e.preventDefault();
        jumpTo(active - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, jumpTo]);

  const railScale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <Plate id="night-shift" tone="night" bare pinned>
      {/* Without JS the titles would stay behind their wipes. */}
      <noscript
        dangerouslySetInnerHTML={{
          __html:
            "<style>.gt-wipe,.gt-wipe-in,.gt-g,.gt-dim-rule{transform:none!important}.gt-wipe-outline,.gt-headtrack{display:none!important}.gt-dim-label{opacity:1!important}</style>",
        }}
      />
      <h2 className="sr-only">{NIGHT_SHIFT_LABEL}</h2>

      {/* ── md and up: the plate pins and the night runs ── */}
      <div ref={trackRef} data-ns-track className="relative hidden md:block" style={{ height: `${TRACK_VH}vh` }}>
        <div className="ns-stage sticky top-0 flex h-dvh flex-col">
          <div className="ns-atmos" aria-hidden />
          <NightStage trackRef={trackRef} />

          {/* Header rail */}
          <div className="relative z-[4] shrink-0 px-6 pt-28 md:px-10">
            <div data-ns-head className="mx-auto max-w-[1440px]">
              <div className="flex items-baseline justify-between gap-6 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
                <span className="mono-label" style={{ color: "var(--schem)" }}>
                  02 / {NIGHT_SHIFT_LABEL}
                </span>
                <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                  {NIGHT_SHIFT_NOTE}
                </span>
                <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label="Chapters">
                  {NIGHT_CHAPTERS.map((c, i) => (
                    <button
                      key={c.title}
                      type="button"
                      role="tab"
                      aria-selected={i === active}
                      aria-label={`0${i + 1} ${c.title}`}
                      onClick={() => jumpTo(i)}
                      className="ns-tab flex h-6 items-center px-1"
                    >
                      <span className="ns-tab-dash block h-[2px]" style={{ width: i === active ? 28 : 12 }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Chapters */}
          <div className="relative z-[3] flex-1">
            {NIGHT_CHAPTERS.map((c, i) => (
              <Panel key={c.title} chapter={c} index={i} progress={scrollYProgress} isActive={active === i} />
            ))}
          </div>

          {/* Footer rail */}
          <div className="relative z-[4] shrink-0 px-6 pb-10 md:px-10">
            <div data-ns-foot className="mx-auto max-w-[1440px]">
              <div className="flex items-center justify-end gap-6 pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
                <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                  0{active + 1} / 0{COUNT}
                </span>
                <div className="relative h-[2px] w-[160px] shrink-0 lg:w-[220px]" style={{ background: "var(--tone-line)" }}>
                  <motion.span className="ns-rail-fill absolute inset-y-0 left-0 block w-full origin-left" style={{ scaleX: railScale }} />
                </div>
                {active < COUNT - 1 ? (
                  <button type="button" onClick={() => jumpTo(active + 1)} className="ns-next group/next mono-label flex items-center gap-2">
                    Next: {NIGHT_CHAPTERS[active + 1].title}
                    <span aria-hidden className="inline-block transition-transform duration-300 group-hover/next:translate-x-1">
                      →
                    </span>
                  </button>
                ) : (
                  <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
                    Keep scrolling
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Below md: no pinning; each chapter plays as it arrives ── */}
      <div className="ns-mobile px-6 py-24 md:hidden">
        <div className="flex items-baseline justify-between gap-6 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
          <span className="mono-label" style={{ color: "var(--schem)" }}>
            02 / {NIGHT_SHIFT_LABEL}
          </span>
          <span className="mono-label" style={{ color: "var(--tone-fg-4)" }}>
            Illustrative
          </span>
        </div>
        <div className="mt-10 flex flex-col gap-20">
          {NIGHT_CHAPTERS.map((c, i) => (
            <div key={c.title} className="pt-8" style={{ borderTop: i ? "1px solid var(--tone-line)" : "none" }}>
              <div className="mono-label ns-num mb-6">
                0{i + 1} / 0{COUNT}
                {c.time && <span className="ns-time"> · {c.time}</span>}
              </div>
              <GiantTitle text={c.title} em={c.em} label={`0${i + 1} · ${c.title.toUpperCase()}`} />
              <div className="ns-motif-bleed -mx-6 my-6">
                <NightMotif index={i} />
              </div>
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, ease: EASE }}
              >
                <p className="ns-lede mb-4">{c.lede}</p>
                <p className="ns-body mb-7">{c.body}</p>
                <Tags c={c} />
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </Plate>
  );
}
