"use client";

import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import { Plate } from "@/components/Plate";
import { lerp, seg, smooth } from "@/components/services/scene/engine";
import { GiantTitle } from "@/components/services/GiantTitle";
import { scrollToY } from "@/lib/scroll";

import { COURT } from "../content";
import { BEAT_COUNT, drawCourt, type CourtFrame } from "./scene";
import { useCourtCanvas, type HostFrame } from "./useCourtCanvas";

/**
 * 02 · The court: the page's set piece, on Courtsy's night (deep court).
 *
 * One drawing, five beats (court/scene.ts): the three courts the app logs,
 * plotted to regulation at one scale, then a match scored on the badminton
 * court and its fee split. It pins on md and up, where the scroll draws it and
 * the copy cuts from beat to beat as Services' panels do; below md the beats
 * stack and each plays as it scrolls into view.
 */

const COUNT = BEAT_COUNT;
const SPAN = COUNT - 1;
/** Scroll between beat centres, in viewport heights. Each court is set out,
 *  outlined, painted and dimensioned inside one gap, so it gets a little
 *  more than Services' 80vh panels share between three. */
const GAP_VH = 70;
const TRACK_VH = SPAN * GAP_VH + 100;
/** Copy visibility around each beat: complementary windows, so two
 *  headlines never share the column (see Services). */
const HOLD = 0.4;
const FADE_END = 0.5;
/** Still this long counts as resting; a resting visitor's beat finishes. */
const REST_MS = 240;
const SETTLE_S = 0.75;
/** A stop inside this band of a cut glides on to a beat. */
const CUT_AT = 0.42;

type Beat = (typeof COURT.beats)[number];

function Panel({ beat, index, progress, isActive }: { beat: Beat; index: number; progress: MotionValue<number>; isActive: boolean }) {
  const opacity = useTransform(
    progress,
    [(index - FADE_END) / SPAN, (index - HOLD) / SPAN, (index + HOLD) / SPAN, (index + FADE_END) / SPAN],
    [0, 1, 1, 0],
  );
  const y = useTransform(progress, [(index - 1) / SPAN, (index + 1) / SPAN], [56, -56]);
  const x = useTransform(progress, [(index - 1) / SPAN, (index + 1) / SPAN], [48, -48]);
  return (
    <motion.div className="absolute inset-0" style={{ pointerEvents: isActive ? "auto" : "none" }} aria-hidden={!isActive}>
      <div data-court-titlewrap className="absolute inset-x-0 bottom-0 z-[2] px-6 md:px-10 pb-[1.6vh]">
        <motion.div style={{ opacity, x, willChange: "transform, opacity" }}>
          <GiantTitle text={beat.title} em={beat.em} label={beat.dim} active={isActive} replay cap="20vh" />
        </motion.div>
      </div>
      <div data-court-copywrap className="absolute inset-x-0 top-0 z-[3] px-6 md:px-10 pt-[4.5vh]">
        <div className="mx-auto max-w-[1440px]">
          <motion.div data-court-copy className="court-copy" style={{ opacity, y, willChange: "transform, opacity" }}>
            <div className="mono-label court-num mb-6">
              {String(index + 1).padStart(2, "0")} / {beat.tab}
            </div>
            <p className="court-lede mb-5">{beat.lede}</p>
            <p className="court-body mb-8">{beat.body}</p>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {beat.tags.map((tag) => (
                <li key={tag} className="mono-label court-tag px-3 py-2">
                  {tag}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

/** Calls `fn` whenever the page's layout changes size (the body's box), which
 *  is when a track's place on the page can move: it is read then, never per
 *  frame. */
function useBodyResize(fn: () => void): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const ro = new ResizeObserver(() => ref.current());
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);
}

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
  compact: boolean;
  fadeL: number;
};

/** The pinned stage's canvas and its loop. */
function Stage({ trackRef, pressed }: { trackRef: RefObject<HTMLDivElement | null>; pressed: RefObject<boolean> }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ top: 0, run: 1 });
  const region = useRef<Region>({
    ox: 0, oy: 0, ob: 0, x0: 0, x1: 1, y0: 0, y1: 1, top: 0, bottom: 1, edge: 1, band0: NaN, band1: NaN, compact: false, fadeL: 0,
  });
  const st = useRef({
    F: null as CourtFrame | null,
    B: [0, 0, 0, 0, 0],
    settle: [0, 0, 0, 0, 0],
    prevY: NaN,
    moveAt: 0,
    glideAt: -1e9,
  });

  const measureTrack = () => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    geo.current.top = r.top + window.scrollY;
    geo.current.run = Math.max(1, r.height - window.innerHeight);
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
    const head = q("[data-court-head]")[0];
    const foot = q("[data-court-foot]")[0];
    if (!head || !foot) return;
    const copyRight = Math.max(0, ...q("[data-court-copy]").map((r) => r.right - s.left));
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
    const x1 = head.right - s.left;
    R.band0 = capY - 0.03 * fs;
    R.band1 = baseY + 0.03 * fs;
    // The court runs on behind the word, dimmed there, as Services'
    // assemblies stand behind their titles.
    R.y1 = baseY;
    R.top = head.bottom - s.top + 14;
    R.bottom = legible;
    R.edge = x1;
    R.oy = Math.max(0, Math.round(head.bottom - s.top - 30));
    R.ob = Math.max(0, Math.round(h - (foot.top - s.top) - 6));
    const copyBottom = Math.max(0, ...q("[data-court-copywrap]").map((r) => r.bottom - s.top));
    const band = copyBottom + 18;
    if ((w < 1024 || h > w * 1.02) && capY - band > 220) {
      // A tablet held upright, or a narrow landscape: beside the copy the
      // court would get a third of the width. It takes the band below the
      // copy instead, edge to edge, as Services' assemblies do there; the
      // figure block stays where it is, top right, beside the copy.
      R.x0 = head.left - s.left;
      R.x1 = x1;
      R.y0 = band;
      R.compact = true;
      R.ox = 0;
      R.fadeL = 0;
    } else {
      R.x0 = Math.max(copyRight + 24, w * 0.34);
      R.x1 = x1;
      R.y0 = head.bottom - s.top + 22;
      R.compact = w < 1180 || R.bottom - R.top < 380;
      R.ox = Math.max(0, Math.round(copyRight - 160));
      R.fadeL = 200;
    }
    const css = { left: `${R.ox}px`, top: `${R.oy}px`, bottom: `${R.ob}px` };
    if (wrap.style.left !== css.left) wrap.style.left = css.left;
    if (wrap.style.top !== css.top) wrap.style.top = css.top;
    if (wrap.style.bottom !== css.bottom) wrap.style.bottom = css.bottom;
  };

  useBodyResize(measureTrack);

  useCourtCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: trackRef,
    measure,
    draw: (h: HostFrame) => {
      const now = h.now;
      const { top, run } = geo.current;
      const sy = window.scrollY;
      const u = ((sy - top) / run) * SPAN;
      const R = region.current;
      const S = st.current;
      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) S.moveAt = now;
      const resting = now - S.moveAt > REST_MS;
      const dt = h.dt;

      let settling = false;
      for (let i = 0; i < COUNT; i++) {
        const bS = h.reduced ? (u > i - 0.5 || i === 0 ? 1 : 0) : i === 0 ? seg(u, -0.95, 0.3) : seg(u, i - 0.66, i - 0.02);
        if (!h.reduced) {
          const d = u - i;
          const away = d < 0 && dy < -0.25;
          const eligible = d > (i === 0 ? -0.95 : -CUT_AT) && (i === SPAN || d < 0.6);
          const before = S.settle[i];
          if (away) S.settle[i] = Math.max(0, S.settle[i] - dt * 2.4);
          else if (resting && eligible) S.settle[i] = Math.min(1, S.settle[i] + dt / SETTLE_S);
          if (d < (i === 0 ? -1.3 : -0.9)) S.settle[i] = 0;
          if (S.settle[i] !== before || (resting && eligible && S.settle[i] < 1 && bS < 1)) settling = true;
        }
        S.B[i] = h.reduced ? bS : lerp(bS, 1, smooth(S.settle[i]));
      }

      // A stop inside a cut glides on to the nearer beat, so nobody rests on
      // a plate whose copy has just cut away.
      if (!h.reduced && resting && !pressed.current && now - S.glideAt > 1200 && u > 0 && u < SPAN) {
        const j = Math.floor(u);
        const fr = u - j;
        if (fr > CUT_AT && fr < 1 - CUT_AT) {
          S.glideAt = now;
          scrollToY(top + (run * Math.round(u)) / SPAN, { duration: 0.6 });
        }
      }

      if (h.p.ox !== R.ox || h.p.oy !== R.oy) {
        h.p.ox = R.ox;
        h.p.oy = R.oy;
        h.p.begin();
      }
      h.p.noLabel0 = R.band0 - 6;
      h.p.noLabel1 = R.band1;

      const F =
        S.F ??
        (S.F = {
          p: h.p, view: h.view, t: 0, u: 0, B: S.B, x0: 0, x1: 1, y0: 0, y1: 1, top: 0, bottom: 1, edge: 1, px: 0, py: 0, xray: false, compact: false,
        });
      F.t = h.t;
      F.u = u;
      F.B = S.B;
      // Development only: pin the beat and the builds to review one frame of
      // the drawing (window.__court = { u, B }), as heroDrawing's __heroCam.
      if (process.env.NODE_ENV !== "production") {
        const o = (window as unknown as { __court?: { u: number; B: number[] } }).__court;
        if (o) {
          F.u = o.u;
          F.B = o.B;
        }
      }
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
      drawCourt(F);

      // The word stands in front of the court: what runs behind its band is
      // knocked back while a word is up.
      if (R.band1 > R.band0) {
        let word = 0;
        const uc = Math.min(SPAN, Math.max(0, u));
        for (let i = 0; i < COUNT; i++) {
          const ad = Math.abs(uc - i);
          word = Math.max(word, ad <= HOLD ? 1 : ad >= FADE_END ? 0 : 1 - (ad - HOLD) / (FADE_END - HOLD));
        }
        h.p.dimBand(R.band0, R.band1, lerp(1, 0.3, word));
      }
      if (R.ox > 0) h.p.fadeLeft(R.ox, R.fadeL);
      h.p.fadeTop(R.oy, 30);
      if (R.ob > 0) h.p.fadeBottom(R.oy + h.h, 40);

      return settling || h.sinceScroll < REST_MS + 120;
    },
  });

  return (
    <div ref={wrapRef} className="court-scene" aria-hidden data-xray-skip>
      <canvas ref={glowRef} className="court-glow" />
      <canvas ref={crispRef} className="court-crisp" />
    </div>
  );
}

/** Below md: one beat's drawing, built as it scrolls up the screen. */
function BeatCanvas({ index }: { index: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ top: 0 });
  const st = useRef({ F: null as CourtFrame | null, B: [0, 0, 0, 0, 0], settle: 0, prevY: NaN, moveAt: 0 });

  const measureTop = () => {
    const el = wrapRef.current;
    if (!el) return;
    geo.current.top = el.getBoundingClientRect().top + window.scrollY;
  };

  useBodyResize(measureTop);

  useCourtCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    measure: measureTop,
    sway: false,
    draw: (h) => {
      const now = h.now;
      const S = st.current;
      const vh = window.innerHeight;
      const sy = window.scrollY;
      const rel = geo.current.top - sy;
      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) S.moveAt = now;
      const resting = now - S.moveAt > REST_MS;
      const bS = h.reduced ? 1 : seg(vh * 0.98 - rel, 0, vh * 0.66);
      let settling = false;
      if (!h.reduced) {
        const before = S.settle;
        if (dy < -0.25 && bS < 1) S.settle = Math.max(0, S.settle - h.dt * 2.4);
        else if (resting && rel < vh * 0.72 && rel > -h.h * 0.6) S.settle = Math.min(1, S.settle + h.dt / SETTLE_S);
        if (rel > vh * 1.1) S.settle = 0;
        settling = S.settle !== before || (resting && rel < vh * 0.72 && rel > -h.h * 0.6 && S.settle < 1);
      }
      const b = h.reduced ? 1 : lerp(bS, 1, smooth(S.settle));
      for (let i = 0; i < COUNT; i++) S.B[i] = i < index ? 1 : i === index ? b : 0;
      const F =
        S.F ??
        (S.F = {
          p: h.p, view: h.view, t: 0, u: index, B: S.B, x0: 0, x1: 1, y0: 0, y1: 1, top: 0, bottom: 1, edge: 1, px: 0, py: 0, xray: false, compact: true,
        });
      F.t = h.t;
      F.u = index;
      F.x0 = 10;
      F.x1 = h.w - 10;
      // Below the figure block, which takes the canvas's top-right corner.
      F.y0 = 96;
      F.y1 = h.h - 10;
      F.top = 2;
      F.bottom = h.h - 4;
      F.edge = h.w - 14;
      F.xray = h.xray;
      F.compact = true;
      drawCourt(F);
      return settling || h.sinceScroll < REST_MS + 120;
    },
  });

  return (
    <div ref={wrapRef} className="court-beat" aria-hidden data-xray-skip>
      <canvas ref={glowRef} className="court-glow" />
      <canvas ref={crispRef} className="court-crisp" />
    </div>
  );
}

export function CourtPlate() {
  const trackRef = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const next = Math.min(SPAN, Math.max(0, Math.round(p * SPAN)));
    setActive((prev) => (prev === next ? prev : next));
  });
  const railScale = useTransform(scrollYProgress, [0, 1], [1 / COUNT, 1]);

  const jumpTo = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    scrollToY(top + (run * i) / SPAN, { duration: 1.1 });
  }, []);

  // Arrow keys step the beats while the plate covers the viewport.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = trackRef.current;
      if (!el || e.altKey || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const r = el.getBoundingClientRect();
      if (r.top > 24 || r.bottom < window.innerHeight - 24) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        if (active >= SPAN) return;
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

  // While a pointer is down nothing should move the page under it.
  useEffect(() => {
    const down = () => (pressed.current = true);
    const up = () => (pressed.current = false);
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const beats = COURT.beats;

  return (
    <Plate id="court" tone="night" bare pinned className="court-plate">
      {/* The plate's heading for the outline; each beat's giant title is an h3. */}
      <h2 className="sr-only">
        {COURT.label}: {COURT.note}
      </h2>
      <noscript
        dangerouslySetInnerHTML={{
          __html:
            "<style>.gt-wipe,.gt-wipe-in,.gt-g,.gt-dim-rule{transform:none!important}.gt-wipe-outline,.gt-headtrack{display:none!important}.gt-dim-label{opacity:1!important}</style>",
        }}
      />

      {/* ── md and up: the plate pins and the scroll draws ── */}
      <div ref={trackRef} data-court-track className="relative hidden md:block" style={{ height: `${TRACK_VH}vh` }}>
        <div className="court-stage sticky top-0 flex h-dvh flex-col">
          <div className="court-atmos" aria-hidden />
          <Stage trackRef={trackRef} pressed={pressed} />

          <div className="relative z-[4] shrink-0 px-6 pt-28 md:px-10">
            <div data-court-head className="mx-auto max-w-[1440px]">
              <div className="flex items-baseline justify-between gap-6 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
                <span className="mono-label" style={{ color: "var(--schem)" }}>
                  02 / {COURT.label}
                </span>
                <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                  {COURT.note}
                </span>
                <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label="Beats">
                  {beats.map((b, i) => (
                    <button
                      key={b.tab}
                      type="button"
                      role="tab"
                      aria-selected={i === active}
                      aria-label={`${String(i + 1).padStart(2, "0")} ${b.tab}`}
                      onClick={() => jumpTo(i)}
                      className="court-tab flex h-6 items-center px-1"
                    >
                      <span className="court-tab-dash block h-[2px]" style={{ width: i === active ? 28 : 12 }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-[3] flex-1">
            {beats.map((b, i) => (
              <Panel key={b.tab} beat={b} index={i} progress={scrollYProgress} isActive={active === i} />
            ))}
          </div>

          <div className="relative z-[4] shrink-0 px-6 pb-10 md:px-10">
            <div data-court-foot className="mx-auto max-w-[1440px]">
              {/* md:pr clears the X-ray dock, fixed in this corner on every page. */}
              <div className="flex items-center justify-end gap-6 pt-5 md:pr-[104px]" style={{ borderTop: "1px solid var(--tone-line)" }}>
                <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                  {String(active + 1).padStart(2, "0")} / {String(COUNT).padStart(2, "0")}
                </span>
                <div className="relative h-[2px] w-[160px] shrink-0 lg:w-[220px]" style={{ background: "var(--tone-line)" }}>
                  <motion.span className="court-rail-fill absolute inset-y-0 left-0 block w-full origin-left" style={{ scaleX: railScale }} />
                </div>
                {active < SPAN ? (
                  <button type="button" onClick={() => jumpTo(active + 1)} className="court-next group/next mono-label flex items-center gap-2">
                    Next: {beats[active + 1].tab}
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

      {/* ── Below md: no pin; each beat plays as it arrives ── */}
      <div className="court-mobile px-6 py-24 md:hidden">
        <div className="flex items-baseline justify-between gap-6 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
          <span className="mono-label" style={{ color: "var(--schem)" }}>
            02 / {COURT.label}
          </span>
          <span className="mono-label" style={{ color: "var(--tone-fg-4)" }}>
            Courtsy
          </span>
        </div>
        <p className="mb-14 mt-8 max-w-[34ch]" style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}>
          {COURT.note}
        </p>
        <div className="flex flex-col gap-20">
          {beats.map((b, i) => (
            <div key={b.tab} className="pt-8" style={{ borderTop: "1px solid var(--tone-line)" }}>
              <div className="mono-label court-num mb-6">
                {String(i + 1).padStart(2, "0")} / {b.tab}
              </div>
              <GiantTitle text={b.title} em={b.em} label={b.dim.split(" · ").slice(0, 2).join(" · ")} />
              <div className="court-beat-bleed -mx-6 my-6">
                <BeatCanvas index={i} />
              </div>
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="court-lede mb-4">{b.lede}</p>
                <p className="court-body mb-7">{b.body}</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {b.tags.map((tag) => (
                    <li key={tag} className="mono-label court-tag px-3 py-2">
                      {tag}
                    </li>
                  ))}
                </ul>
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </Plate>
  );
}
