"use client";

import { useRef, type RefObject } from "react";

import { drawAI } from "@/components/services/scene/ai";
import { drawApps } from "@/components/services/scene/apps";
import { clamp01, lerp, newFrame, seg, smooth, type Frame, type Scene } from "@/components/services/scene/engine";
import { drawSecurity } from "@/components/services/scene/security";
import { drawWebsites } from "@/components/services/scene/websites";
import { useSceneCanvas, type HostFrame } from "@/components/services/useSceneCanvas";
import { scrollToY } from "@/lib/scroll";

/**
 * The Services motifs: four luminous assemblies (a lock cylinder in its
 * gimbals, a network behind a guardrail, an exploded iPhone, a web page
 * raised out of its DOM) drawn as projected line art on canvas, at the scale
 * of the giant titles.
 *
 * Each one is BUILT by the scroll, not by a timer: its build progress is a
 * function of the visitor's position, so scrolling back un-builds it, and
 * scrolling on past the hold takes it apart again. But wherever the visitor
 * stops, the panel they are reading finishes itself (the settle), and a stop
 * inside a cut glides on to the panel the scan line already handed the plate
 * to. Held still, each keeps a small idle life and answers the pointer.
 *
 * The drawing code lives in components/services/scene/. This file hosts it:
 * `MotifStage` for the pinned desktop plate (one canvas behind all the
 * panels, plus the scan line that hands it from one to the next) and `Motif`
 * for the stacked panels (below md, or on a screen too short to pin).
 */

export const SCENES: Scene[] = [drawSecurity, drawAI, drawApps, drawWebsites];

/** The scan line's run across the plate. */
const SWEEP_MS = 560;
/** How far into a handover, in panels, the line fires (in the direction of
 *  travel). The copy cuts at 0.5, so the line is crossing the copy column as
 *  it does. */
const CUT_AT = 0.42;
/** Still for this long counts as resting. */
const REST_MS = 240;
/** How long a resting visitor waits for the assembly they are on to finish. */
const SETTLE_S = 0.7;

const easeOutCubic = (q: number) => 1 - (1 - q) * (1 - q) * (1 - q);
const clampN = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

type Region = {
  /** Canvas placement in stage coordinates (it spans only what the
   *  assemblies use), and the inset of its bottom edge. */
  ox: number;
  oy: number;
  ob: number;
  /** The stage's height: what the scan line crosses. */
  sh: number;
  /** The fit box. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  top: number;
  bottom: number;
  edge: number;
  /** The giant title's cap-to-baseline band, dimmed behind the word. */
  band0: number;
  band1: number;
  /** Where each panel's title ends. */
  wordR: number[];
  compact: boolean;
  /** Assembly beside the copy (lg and up), not in a band of its own. */
  side: boolean;
  alpha: number;
  fadeL: number;
  fadeTop: number;
};

/** One handover: where its line is (0 at the top of the plate, the panel
 *  above it owning the canvas; 1 at the bottom), and its tween. */
type Cut = { v: number; from: number; to: number; t0: number; dur: number };

function fill(F: Frame, h: HostFrame, R: Region): void {
  F.t = h.t;
  F.x0 = R.x0;
  F.x1 = R.x1;
  F.y0 = R.y0;
  F.y1 = R.y1;
  F.top = R.top;
  F.bottom = R.bottom;
  F.edge = R.edge;
  F.px = h.px;
  F.py = h.py;
  F.xray = h.xray;
  F.compact = R.compact;
  F.side = R.side;
}

/**
 * Desktop: one canvas pair behind the pinned panels.
 *
 * The panel coordinate `u` is computed here from the scroll position and the
 * track's cached geometry, unclamped, so the first assembly can build while
 * the plate is still rising into view (u < 0) and the last one stays built as
 * it leaves (u > count - 1). The copy keeps using Framer's clamped progress.
 */
export function MotifStage({
  trackRef,
  count,
  hold,
  fadeEnd,
  titleHold,
  titleFadeEnd,
}: {
  trackRef: RefObject<HTMLDivElement | null>;
  count: number;
  /** MOTIF_HOLD / MOTIF_FADE_END: the motifs' own, wider dissolve window. */
  hold: number;
  fadeEnd: number;
  /** HOLD / FADE_END: the copy's and titles' window, so the band behind the
   *  word is only dimmed while a word is there. */
  titleHold: number;
  titleFadeEnd: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);
  const sweepLabelRef = useRef<HTMLSpanElement>(null);

  const geo = useRef({ top: 0, run: 1, at: 0 });
  const region = useRef<Region>({
    ox: 0, oy: 0, ob: 0, sh: 1, x0: 0, x1: 1, y0: 0, y1: 1, top: 0, bottom: 1, edge: 0,
    band0: NaN, band1: NaN, wordR: Array.from({ length: count }, () => Infinity),
    compact: false, side: false, alpha: 1, fadeL: 0, fadeTop: 0,
  });
  const st = useRef({
    F: null as Frame | null,
    cuts: Array.from({ length: Math.max(0, count - 1) }, (): Cut => ({ v: 0, from: 0, to: 0, t0: -1e9, dur: 1 })),
    lineCut: -1,
    shown: false,
    prevU: NaN,
    prevY: NaN,
    last: 0,
    moveAt: 0,
    glideAt: -1e9,
    settle: Array.from({ length: count }, () => 0),
    pokeAt: -1,
    pokePanel: -1,
    pokeX: NaN,
    pokeY: NaN,
  });

  const measureTrack = () => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    geo.current.top = r.top + window.scrollY;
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
    const head = q("[data-svc-head]")[0];
    const foot = q("[data-svc-foot]")[0];
    const copies = q("[data-svc-copy]");
    const wraps = q("[data-svc-copywrap]");
    if (!head || !foot) return;
    const x1 = head.right - s.left;
    const copyRight = Math.max(0, ...copies.map((r) => r.right - s.left));
    const copyBottom = Math.max(0, ...wraps.map((r) => r.bottom - s.top));
    // The giant title's box and type size give its cap line and baseline
    // (Jakarta 800 at line-height 0.9: cap 0.115em, baseline 0.86em down).
    let gtTop = h;
    let fs = 0;
    for (const g of Array.from(stage.querySelectorAll<HTMLElement>(".gt"))) {
      gtTop = Math.min(gtTop, g.getBoundingClientRect().top - s.top);
      fs = Math.max(fs, parseFloat(getComputedStyle(g).fontSize) || 0);
    }
    const capY = gtTop + 0.115 * fs;
    const baseY = gtTop + 0.86 * fs;
    // The title's dimension rule sits 0.145em above its box; it is hidden on
    // short screens.
    const dimShown = h > 780;
    const legible = (dimShown ? gtTop - 0.145 * fs : capY) - 12;
    const R = region.current;
    R.sh = h;
    R.band0 = capY - 0.03 * fs;
    R.band1 = baseY + 0.03 * fs;
    // Where each panel's title ends: a short name leaves the corner beside
    // it free. From layout widths, not rects, because the titles truck
    // sideways with the scroll and a rect read mid-truck is off by up to
    // 56px.
    const titles = stage.querySelectorAll<HTMLElement>("[data-svc-titlewrap]");
    for (let i = 0; i < count; i++) {
      const tw = titles[i];
      const g = tw?.querySelector<HTMLElement>(".gt");
      R.wordR[i] = tw && g
        ? tw.getBoundingClientRect().left - s.left + (parseFloat(getComputedStyle(tw).paddingLeft) || 0) + g.offsetWidth
        : Infinity;
    }
    if (w >= 1024 && h <= w * 1.02) {
      // Beside the copy, at the scale of the title: the box runs from the
      // header rule down to the title's baseline, so the machine stands
      // behind the word with the grid behind it.
      R.x0 = copyRight + 40;
      R.x1 = x1;
      R.y0 = head.bottom - s.top + 18;
      R.y1 = baseY;
      R.top = head.bottom - s.top + 14;
      R.bottom = legible;
      R.edge = x1;
      // Small stages (narrow, or a short window) drop the callouts.
      R.compact = w < 1180 || R.bottom - R.top < 380;
      R.side = true;
      R.alpha = 1;
      // The canvas reaches back under the copy's right edge with a long
      // feather, so a big figure dissolves into the copy's scrim instead of
      // stopping at a hard line.
      R.ox = Math.max(0, Math.round(copyRight - 120));
      R.oy = Math.max(0, Math.round(head.bottom - s.top - 40));
      R.ob = Math.max(0, Math.round(h - (foot.top - s.top) - 6));
      R.fadeL = 150;
      R.fadeTop = 36;
    } else {
      // Portrait, or a narrower landscape: the band below the copy, running
      // on behind the title.
      const band0 = copyBottom + 10;
      const tall = capY - band0 > 200;
      const x0 = head.left - s.left;
      R.x0 = x0;
      R.x1 = x1;
      R.y0 = tall ? band0 : head.bottom - s.top + 16;
      R.y1 = baseY;
      R.top = R.y0;
      R.bottom = tall ? legible : baseY;
      R.edge = x1;
      R.compact = true;
      R.side = false;
      R.alpha = tall ? 1 : 0.4;
      // Here too the canvas spans only the band (with a feathered top edge),
      // not the copy above it.
      R.ox = 0;
      R.oy = tall ? Math.max(0, Math.round(band0 - 40)) : Math.max(0, Math.round(head.bottom - s.top - 10));
      R.ob = Math.max(0, Math.round(h - (foot.top - s.top) - 6));
      R.fadeL = 0;
      R.fadeTop = tall ? 40 : 0;
    }
    const css = { left: `${R.ox}px`, top: `${R.oy}px`, bottom: `${R.ob}px` };
    if (wrap.style.left !== css.left) wrap.style.left = css.left;
    if (wrap.style.top !== css.top) wrap.style.top = css.top;
    if (wrap.style.bottom !== css.bottom) wrap.style.bottom = css.bottom;
  };

  useSceneCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: trackRef,
    pokeRoot: () => wrapRef.current?.parentElement ?? null,
    measure,
    draw: (h) => {
      // Layout above the plate can shift (fonts, images); re-measure now
      // and then rather than reading layout every frame.
      if (performance.now() - geo.current.at > 1000) measureTrack();
      const { top, run } = geo.current;
      const span = count - 1;
      const sy = window.scrollY;
      const u = ((sy - top) / run) * span;
      const R = region.current;
      const S = st.current;
      const now = h.now;
      const F = S.F ?? (S.F = newFrame(h.p, h.view));
      fill(F, h, R);

      const dt = Math.min(0.1, Math.max(0, (now - S.last) / 1000));
      S.last = now;
      const first = !(S.prevU === S.prevU);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) S.moveAt = now;
      const resting = now - S.moveAt > REST_MS;

      // The pointer, and taps, in stage coordinates. The stage is sticky, so
      // its top is only off zero while the plate arrives or leaves.
      const rel = sy - top;
      const stageTop = rel < 0 ? -rel : rel > run ? run - rel : 0;
      F.mx = h.mx;
      F.my = h.my - stageTop;
      if (h.poke && h.poke.at !== S.pokeAt) {
        S.pokeAt = h.poke.at;
        S.pokePanel = clampN(Math.round(u), 0, span);
        S.pokeX = h.poke.x;
        S.pokeY = h.poke.y - stageTop;
      }
      if (h.p.ox !== R.ox || h.p.oy !== R.oy) {
        h.p.ox = R.ox;
        h.p.oy = R.oy;
        h.p.begin();
      }
      // The rows behind the giant word take no labels, and are dimmed while
      // the word is up. A short word claims them only as far as it runs.
      let word = 0;
      let wordEnd = 0;
      const uc = Math.min(span, Math.max(0, u));
      for (let i = 0; i < count; i++) {
        const ad = Math.abs(uc - i);
        word = Math.max(word, ad <= titleHold ? 1 : ad >= titleFadeEnd ? 0 : 1 - (ad - titleHold) / (titleFadeEnd - titleHold));
        if (ad < 0.75) wordEnd = Math.max(wordEnd, R.wordR[i] + 12);
      }
      h.p.noLabel0 = R.band0 - 6;
      h.p.noLabel1 = R.band1;
      h.p.noLabelR = wordEnd;

      /* ── The handovers. Each cut's line fires once the scroll is CUT_AT
            into it, in the direction of travel, and runs the plate on its
            own clock, so it can never be left parked mid-screen. Above the
            line the plate belongs to the next panel, below it to the one
            before: the line prints the new machine as it passes. ── */
      const jumpy = first || Math.abs(u - S.prevU) > 1.2;
      let fired = -1;
      if (!h.reduced) {
        for (let j = 0; j < span; j++) {
          const c = S.cuts[j];
          const lo = j + CUT_AT;
          const hi = j + 1 - CUT_AT;
          let tgt: number;
          if (u >= hi) tgt = 1;
          else if (u <= lo) tgt = 0;
          else if (jumpy) tgt = u > j + 0.5 ? 1 : 0;
          else if (S.prevU < lo) tgt = 1;
          else if (S.prevU > hi) tgt = 0;
          else tgt = c.to;
          if (jumpy) {
            c.v = c.from = c.to = tgt;
            c.t0 = -1e9;
            continue;
          }
          if (tgt !== c.to) {
            c.from = c.v;
            c.to = tgt;
            c.t0 = now;
            c.dur = SWEEP_MS * Math.max(0.45, Math.abs(tgt - c.v));
            fired = j;
          }
          const k = clamp01((now - c.t0) / c.dur);
          c.v = c.from + (c.to - c.from) * easeOutCubic(k);
        }
      }
      S.prevU = u;
      if (fired >= 0) S.lineCut = fired;
      const lineY = (v: number) => (v * 1.08 - 0.04) * R.sh;

      /* ── Settle: wherever the visitor stops, the panel they are reading
            finishes (and a leaving one reassembles). Scrolling away from a
            panel's centre hands it back to the scroll. ── */
      if (!h.reduced) {
        for (let i = 0; i < count; i++) {
          const d = u - i;
          const away = (d < 0 && dy < -0.25) || (d > 0 && dy > 0.25);
          const eligible = d > (i === 0 ? -0.75 : -CUT_AT) && d < (i === span ? 9 : CUT_AT);
          if (away) S.settle[i] = Math.max(0, S.settle[i] - dt * 2.4);
          else if (resting && eligible) S.settle[i] = Math.min(1, S.settle[i] + dt / SETTLE_S);
          if (d < (i === 0 ? -1.3 : -0.9) || (i < span && d > 0.9)) S.settle[i] = 0;
        }
        // A stop inside a cut glides on to the panel the line handed the
        // plate to, so nobody rests on a half-empty plate.
        if (resting && !h.pressed && now - S.glideAt > 1200 && u > 0 && u < span) {
          const j = Math.floor(u);
          const fr = u - j;
          if (fr > CUT_AT && fr < 1 - CUT_AT) {
            const owner = S.cuts[j].to >= 0.5 ? j + 1 : j;
            S.glideAt = now;
            scrollToY(top + (run * owner) / span, { duration: 0.6 });
          }
        }
      }

      for (let i = 0; i < count; i++) {
        const d = u - i;
        // The motifs' dissolve window, except that the first stays up while
        // the plate arrives and the last while it leaves.
        let a = 1;
        if (!(i === 0 && d < 0) && !(i === span && d > 0)) {
          const ad = Math.abs(d);
          a = ad <= hold ? 1 : ad >= fadeEnd ? 0 : 1 - (ad - hold) / (fadeEnd - hold);
        }
        a *= R.alpha;
        if (a <= 0.004) continue;
        // The rows this panel owns, between the lines either side of it.
        let ylo = -1e9;
        let yhi = 1e9;
        if (!h.reduced) {
          if (i < span) ylo = lineY(S.cuts[i].v);
          if (i > 0) yhi = lineY(S.cuts[i - 1].v);
          if (ylo >= yhi - 0.5) continue;
        }
        // Build: the first assembles as the plate rises into view; the
        // others between the line's arrival and the point their copy is
        // fully readable, so the copy never sits beside a half-drawn figure.
        // Under reduced motion every assembly is a complete still and the
        // panels simply crossfade.
        const bS = h.reduced ? 1 : i === 0 ? seg(u, -0.86, -0.04) : seg(d, -0.58, -0.28);
        const lS = h.reduced || i === span ? 0 : seg(d, 0.2, 0.62);
        const e = h.reduced ? 0 : smooth(S.settle[i]);
        F.b = lerp(bS, 1, e);
        F.leave = lerp(lS, 0, e);
        F.hold = h.reduced ? 0.4 : clampN((d + 0.3) / 0.8, 0, i === span ? 1.6 : 1);
        F.poke = S.pokePanel === i ? (now - S.pokeAt) / 1000 : Infinity;
        F.pokeX = S.pokeX;
        F.pokeY = S.pokeY;
        F.wordR = R.wordR[i] ?? Infinity;
        // The same window either way, eased differently: an arriving assembly
        // owns its rows outright (the line handed them over), so it comes up
        // on a perceptual ramp; a leaving one dissolves on the smooth curve.
        h.p.alpha = d < 0 && !h.reduced ? Math.sqrt(clamp01(a)) : smooth(clamp01(a));
        // Callouts hand over on a steeper curve than the line art, and a
        // leaving panel's are gone before its line arrives (leave reaches
        // 0.45 at d = 0.39). Keyed to the drawn leave, so a panel that
        // settles back together gets its callouts back too.
        h.p.labelK = seg(a, 0.55, 0.95) * (1 - smooth(seg(F.leave, 0, 0.45)));
        const clipped = ylo > R.oy || yhi < R.oy + h.h;
        if (clipped) h.p.clipY(Math.max(ylo, R.oy - 4), Math.min(yhi, R.oy + h.h + 4));
        SCENES[i](F);
        if (clipped) h.p.unclip();
      }
      h.p.alpha = 1;
      h.p.labelK = 1;
      // The word stands in front of the machine; while no word is up (the
      // instant of a cut), what runs behind its band is at full strength.
      if (R.band1 > R.band0) h.p.dimBand(R.band0, R.band1, lerp(1, 0.36, word), 22, wordEnd);
      if (R.ox > 0) h.p.fadeLeft(R.ox, R.fadeL);
      if (R.fadeTop > 0) h.p.fadeTop(R.oy, R.fadeTop);
      if (R.ob > 0) h.p.fadeBottom(R.oy + h.h, 40);

      /* ── The line itself ── */
      const sweep = sweepRef.current;
      if (sweep) {
        let show = false;
        if (!h.reduced && S.lineCut >= 0) {
          const c = S.cuts[S.lineCut];
          const k = (now - c.t0) / c.dur;
          if (k >= 0 && k < 1) {
            show = true;
            if (fired === S.lineCut) {
              const down = c.to > c.from;
              sweep.dataset.dir = down ? "down" : "up";
              const j = S.lineCut;
              if (sweepLabelRef.current) {
                sweepLabelRef.current.textContent = down ? `SCAN · 0${j + 1} → 0${j + 2}` : `SCAN · 0${j + 2} → 0${j + 1}`;
              }
            }
            sweep.style.transform = `translate3d(0, ${lineY(c.v).toFixed(1)}px, 0)`;
            sweep.style.opacity = (Math.min(1, k / 0.04) * (k > 0.8 ? (1 - k) / 0.2 : 1)).toFixed(3);
          }
        }
        if (show && !S.shown) {
          // A layer only for as long as the line is crossing.
          sweep.style.willChange = "transform, opacity";
          sweep.style.visibility = "visible";
          S.shown = true;
        } else if (!show && S.shown) {
          sweep.style.visibility = "hidden";
          sweep.style.opacity = "0";
          sweep.style.willChange = "";
          S.shown = false;
        }
      }
    },
  });

  return (
    <>
      <div ref={wrapRef} className="svc-scene" aria-hidden>
        <canvas ref={glowRef} className="svc-scene-glow" />
        <canvas ref={crispRef} className="svc-scene-crisp" />
      </div>
      <div ref={sweepRef} className="svc-sweep" aria-hidden>
        <div className="svc-sweep-band" />
        <div className="svc-sweep-line" />
        <span ref={sweepLabelRef} className="svc-sweep-label" />
      </div>
    </>
  );
}

/**
 * Stacked (below md, or too short to pin): one motif per panel, full-bleed,
 * kept to the screen's height on a landscape screen. It builds as the panel
 * scrolls up the screen (from entering the bottom to about a third of the
 * way down), finishes itself if the visitor stops, orbits as it passes, and
 * answers a tap (its beat) and a sideways drag (the camera sways).
 */
export function Motif({ index }: { index: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ top: 0, at: 0 });
  const st = useRef({
    F: null as Frame | null,
    settle: 0,
    prevY: NaN,
    last: 0,
    moveAt: 0,
    pokeAt: -1,
    pokeX: NaN,
    pokeY: NaN,
  });

  const measureTop = () => {
    const el = wrapRef.current;
    if (!el) return;
    geo.current.top = el.getBoundingClientRect().top + window.scrollY;
    geo.current.at = performance.now();
  };

  useSceneCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: wrapRef,
    measure: measureTop,
    draw: (h) => {
      if (performance.now() - geo.current.at > 1000) measureTop();
      const S = st.current;
      const F = S.F ?? (S.F = newFrame(h.p, h.view));
      const vh = window.innerHeight;
      const sy = window.scrollY;
      const rel = geo.current.top - sy;
      const now = h.now;
      const dt = Math.min(0.1, Math.max(0, (now - S.last) / 1000));
      S.last = now;
      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) S.moveAt = now;
      const resting = now - S.moveAt > REST_MS;

      const bS = h.reduced ? 1 : seg(vh * 0.98 - rel, 0, vh * 0.62);
      if (!h.reduced) {
        if (dy < -0.25 && bS < 1) S.settle = Math.max(0, S.settle - dt * 2.4);
        else if (resting && rel < vh * 0.72 && rel > -h.h * 0.6) S.settle = Math.min(1, S.settle + dt / SETTLE_S);
        if (rel > vh * 1.1) S.settle = 0;
      }
      if (h.poke && h.poke.at !== S.pokeAt) {
        S.pokeAt = h.poke.at;
        const r = wrapRef.current?.getBoundingClientRect();
        S.pokeX = h.poke.x - (r?.left ?? 0);
        S.pokeY = h.poke.y - (r?.top ?? rel);
      }

      F.t = h.t;
      F.b = lerp(bS, 1, smooth(S.settle));
      F.leave = 0;
      F.hold = h.reduced ? 0.4 : clamp01((vh - rel) / (vh + h.h));
      F.x0 = 14;
      F.x1 = h.w - 14;
      F.y0 = 8;
      F.y1 = h.h - 8;
      F.top = 4;
      F.bottom = h.h - 4;
      F.edge = h.w - 18;
      // The stacked title sits above the canvas, not on it.
      F.wordR = Infinity;
      F.px = h.px;
      F.py = h.py;
      F.mx = NaN;
      F.my = NaN;
      F.poke = S.pokeAt >= 0 ? (now - S.pokeAt) / 1000 : Infinity;
      F.pokeX = S.pokeX;
      F.pokeY = S.pokeY;
      F.xray = h.xray;
      F.compact = true;
      F.side = false;
      SCENES[index](F);
    },
  });

  return (
    <div ref={wrapRef} className="svc-motif" aria-hidden>
      <canvas ref={glowRef} className="svc-scene-glow" />
      <canvas ref={crispRef} className="svc-scene-crisp" />
    </div>
  );
}
