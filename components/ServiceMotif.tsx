"use client";

import { useRef, type RefObject } from "react";

import { drawAI } from "@/components/services/scene/ai";
import { drawApps } from "@/components/services/scene/apps";
import { clamp01, seg, smooth, type Frame, type Scene } from "@/components/services/scene/engine";
import { drawSecurity } from "@/components/services/scene/security";
import { useSceneCanvas, type HostFrame } from "@/components/services/useSceneCanvas";

/**
 * The Services motifs: three luminous assemblies (a shield, a network behind
 * a guardrail, an exploded iPhone) drawn as projected line art on canvas.
 * Each one is BUILT by the scroll, not by a timer: its build progress is a
 * function of the visitor's position, so scrolling back un-builds it. Held
 * still, each keeps a small idle life (spinning gimbals, deflected vectors,
 * data flowing, a glare crossing the glass).
 *
 * The drawing code lives in components/services/scene/. This file hosts it:
 * `MotifStage` for the pinned desktop plate (one canvas behind all three
 * panels, plus the scan-line sweep between them) and `Motif` for the stacked
 * panels below md.
 */

export const SCENES: Scene[] = [drawSecurity, drawAI, drawApps];

/** How long the scan line takes to cross the plate. */
const SWEEP_MS = 820;

type Region = {
  /** Canvas origin in stage coordinates (it spans only what the assemblies use). */
  ox: number;
  oy: number;
  /** Inset of the canvas's bottom edge from the stage's. */
  ob: number;
  /** The stage's height: what the scan line crosses. */
  sh: number;
  cx: number;
  cy: number;
  size: number;
  wide: number;
  top: number;
  bottom: number;
  edge: number;
  compact: boolean;
  /** Assembly beside the copy (lg and up), not in a band of its own. */
  side: boolean;
  alpha: number;
  /** Feather on the canvas's top edge, in px (0 for none). */
  fadeTop: number;
};

function frameFor(h: HostFrame, r: Region, b: number, leave: number, mx = NaN, my = NaN): Frame {
  return {
    p: h.p,
    view: h.view,
    t: h.t,
    b,
    leave,
    cx: r.cx,
    cy: r.cy,
    size: r.size,
    wide: r.wide,
    top: r.top,
    bottom: r.bottom,
    edge: r.edge,
    px: h.px,
    py: h.py,
    mx,
    my,
    xray: h.xray,
    compact: r.compact,
    side: r.side,
  };
}

/**
 * Desktop: one canvas pair behind the three pinned panels.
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
}: {
  trackRef: RefObject<HTMLDivElement | null>;
  count: number;
  /** MOTIF_HOLD / MOTIF_FADE_END: the motifs' own, wider dissolve window. */
  hold: number;
  fadeEnd: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);
  const sweepLabelRef = useRef<HTMLSpanElement>(null);

  const geo = useRef({ top: 0, run: 1, at: 0 });
  const region = useRef<Region>({ ox: 0, oy: 0, ob: 0, sh: 1, cx: 0, cy: 0, size: 1, wide: 1, top: 0, bottom: 1, edge: 0, compact: false, side: false, alpha: 1, fadeTop: 0 });
  const sweepState = useRef({ shown: false, start: -1e9, dir: 1, prevU: NaN });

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
    const titles = q("[data-svc-titlewrap]");
    if (!head || !foot) return;
    const y0 = head.bottom - s.top + 14;
    const y1 = foot.top - s.top - 10;
    const x1 = head.right - s.left;
    const copyRight = Math.max(0, ...copies.map((r) => r.right - s.left));
    const copyBottom = Math.max(0, ...wraps.map((r) => r.bottom - s.top));
    const titleTop = Math.min(h, ...titles.map((r) => r.top - s.top));
    // The giant title's type size, to know where its letters begin. The
    // assemblies are fitted above roughly a third of the way into the cap
    // height; their floors and lower edges run on behind the word.
    const gt = stage.querySelector<HTMLElement>(".gt");
    const fs = gt ? parseFloat(getComputedStyle(gt).fontSize) || 0 : 0;
    const R = region.current;
    R.sh = h;
    // Beside the copy on a landscape stage. A portrait one (an iPad Pro held
    // upright, a rotated monitor) has its room below the copy instead, so it
    // takes the band layout whatever its width.
    if (w >= 1024 && h <= w * 1.02) {
      const x0 = copyRight + 56;
      const yb = Math.min(y1, titleTop + fs * 0.32);
      R.cx = (x0 + x1) / 2;
      R.cy = (y0 + yb) / 2;
      R.size = yb - y0;
      R.wide = x1 - x0;
      R.top = y0;
      // The title's dimension rule sits about 0.15em above its box.
      R.bottom = Math.min(yb, titleTop - fs * 0.15 - 10);
      R.edge = x1;
      // Small stages (narrow, or a short window) drop the callouts.
      R.compact = w < 1180 || R.size < 430;
      R.side = true;
      R.alpha = 1;
      // The canvas only spans what the assemblies use: half the pixels to
      // clear, upload and composite every frame.
      R.ox = Math.max(0, Math.round(copyRight + 12));
      R.oy = Math.max(0, Math.round(head.bottom - s.top - 10));
      R.ob = Math.max(0, Math.round(h - (foot.top - s.top) - 36));
    } else {
      // Tablet widths: the band between the copy and the giant title.
      const band0 = copyBottom + 10;
      const band1 = titleTop + 24;
      const tall = band1 - band0 > 230;
      const x0 = head.left - s.left;
      R.cx = (x0 + x1) / 2;
      R.cy = tall ? (band0 + band1) / 2 : y0 + (y1 - y0) * 0.5;
      R.size = tall ? band1 - band0 : (y1 - y0) * 0.8;
      R.wide = x1 - x0;
      R.top = tall ? band0 : y0;
      R.bottom = tall ? Math.min(band1, titleTop - fs * 0.15 - 10) : y1;
      R.edge = x1;
      R.compact = true;
      R.side = false;
      R.alpha = tall ? 1 : 0.4;
      // Here too the canvas spans only the band (with a feathered top edge),
      // not the copy above it: on a portrait tablet at 2x that is half of a
      // multi-megapixel canvas no longer cleared every frame.
      R.ox = 0;
      R.oy = tall ? Math.max(0, Math.round(band0 - 40)) : Math.max(0, Math.round(head.bottom - s.top - 10));
      R.ob = Math.max(0, Math.round(h - (foot.top - s.top) - 36));
    }
    R.fadeTop = !R.side && R.oy > 0 && R.alpha === 1 ? 40 : 0;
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
    measure,
    draw: (h) => {
      // Layout above the plate can shift (fonts, images); re-measure now
      // and then rather than reading layout every frame.
      if (performance.now() - geo.current.at > 1000) measureTrack();
      const { top, run } = geo.current;
      const span = count - 1;
      const u = ((window.scrollY - top) / run) * span;
      const R = region.current;
      // The pointer in stage coordinates. The stage is sticky, so its top is
      // only off zero while the plate arrives or leaves.
      const rel = window.scrollY - top;
      const stageTop = rel < 0 ? -rel : rel > run ? run - rel : 0;
      const mx = h.mx;
      const my = h.my - stageTop;
      if (h.p.ox !== R.ox || h.p.oy !== R.oy) {
        h.p.ox = R.ox;
        h.p.oy = R.oy;
        h.p.begin();
      }

      for (let i = 0; i < count; i++) {
        const d = u - i;
        // The motifs' dissolve window, except that the first stays up while
        // the plate arrives and the last while it leaves.
        let a = 1;
        if (!(i === 0 && d < 0) && !(i === count - 1 && d > 0)) {
          const ad = Math.abs(d);
          a = ad <= hold ? 1 : ad >= fadeEnd ? 0 : 1 - (ad - hold) / (fadeEnd - hold);
        }
        a *= R.alpha;
        if (a <= 0.004) continue;
        // Build: the first assembles as the plate rises into view; the
        // others from the cut until their centre, which is where the rail,
        // the keys and "Next" land.
        // Under reduced motion every assembly is a complete still and the
        // panels simply crossfade.
        const b = h.reduced ? 1 : i === 0 ? seg(u, -0.86, -0.02) : seg(d, -0.5, -0.04);
        const leave = h.reduced || i === count - 1 ? 0 : seg(d, 0.2, 0.75);
        h.p.alpha = smooth(clamp01(a));
        // Callouts hand over on a steeper curve than the line art.
        h.p.labelK = seg(a, 0.55, 0.95);
        SCENES[i](frameFor(h, R, b, leave, mx, my));
      }
      h.p.alpha = 1;
      h.p.labelK = 1;
      if (R.ox > 0) h.p.fadeLeft(R.ox, 64);
      if (R.fadeTop > 0) h.p.fadeTop(R.oy, R.fadeTop);
      if (R.ob > 0) h.p.fadeBottom(R.oy + h.h, 56);

      // The scan line that sells each cut. It is an event, not a scrub: it
      // fires when the scroll crosses a handover and runs the plate once, in
      // the direction of travel, so it can never be left parked mid-screen.
      const sweep = sweepRef.current;
      const st = sweepState.current;
      if (sweep && !h.reduced) {
        const prev = st.prevU;
        st.prevU = u;
        if (prev === prev && Math.abs(u - prev) < 1.5) {
          for (let i = 0; i < span; i++) {
            const B = i + 0.5;
            if ((prev - B) * (u - B) < 0) {
              st.start = h.now;
              st.dir = u > prev ? 1 : -1;
              sweep.dataset.dir = st.dir > 0 ? "down" : "up";
              if (sweepLabelRef.current) {
                sweepLabelRef.current.textContent =
                  st.dir > 0 ? `SCAN · 0${i + 1} → 0${i + 2}` : `SCAN · 0${i + 2} → 0${i + 1}`;
              }
            }
          }
        }
        const q = (h.now - st.start) / SWEEP_MS;
        if (q >= 0 && q < 1) {
          const e = smooth(q);
          const f = st.dir > 0 ? e : 1 - e;
          sweep.style.transform = `translate3d(0, ${((f * 1.08 - 0.04) * R.sh).toFixed(1)}px, 0)`;
          sweep.style.opacity = Math.min(1, Math.sin(q * Math.PI) * 2.2).toFixed(3);
          if (!st.shown) {
            // A layer only for as long as the line is crossing.
            sweep.style.willChange = "transform, opacity";
            sweep.style.visibility = "visible";
            st.shown = true;
          }
        } else if (st.shown) {
          sweep.style.visibility = "hidden";
          sweep.style.opacity = "0";
          sweep.style.willChange = "";
          st.shown = false;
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
 * Below md: one motif per stacked panel, full-bleed. It builds as the panel
 * scrolls up the screen (from entering the bottom to about a third of the
 * way down) and idles once built.
 */
export function Motif({ index }: { index: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ top: 0, at: 0 });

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
      const vh = window.innerHeight;
      const rel = geo.current.top - window.scrollY;
      const b = h.reduced ? 1 : seg(vh * 0.98 - rel, 0, vh * 0.62);
      SCENES[index](
        frameFor(
          h,
          {
            ox: 0,
            oy: 0,
            ob: 0,
            sh: h.h,
            cx: h.w / 2,
            cy: h.h * 0.5,
            size: h.h * 0.86,
            wide: h.w * 0.9,
            top: 4,
            bottom: h.h - 4,
            edge: h.w - 18,
            compact: true,
            side: false,
            alpha: 1,
            fadeTop: 0,
          },
          b,
          0,
        ),
      );
    },
  });

  return (
    <div ref={wrapRef} className="svc-motif" aria-hidden>
      <canvas ref={glowRef} className="svc-scene-glow" />
      <canvas ref={crispRef} className="svc-scene-crisp" />
    </div>
  );
}
