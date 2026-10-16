"use client";

import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { loadCities, type Cities } from "@/app/pico/_globe/cities";
import { drawGlobe, warmGlobe, type GlobeFrame } from "@/app/pico/_globe/scene";
import { Ortho } from "@/app/pico/_globe/sphere";
import { BEATS, STILL, Story, buildAt } from "@/app/pico/_globe/story";
import { TRIPS } from "@/app/pico/_globe/trips";
import { Plate } from "@/components/Plate";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { scrollToY } from "@/lib/scroll";

import { useGlobeCanvas, type GlobeHostFrame } from "./useGlobeCanvas";

/**
 * 04 · Trips: THE GLOBE, the page's one signature moment.
 *
 * Pico draws a trip on a globe: a pin where you went, a path in the style
 * you travelled. This plate draws the same thing as the site draws
 * everything, from construction to ink: the limb is plotted, the graticule
 * drafted, and the land printed, not from a coastline but from the 3,274
 * cities the app ships with, so the continents appear the way a coast does
 * at night and every light is a place you could pick with no signal. Then
 * home (the country of your main currency: Pico never asks where you are),
 * then the demo book's three trips, each drawn the way it went, and then the
 * app's own tour.
 *
 * Desktop with motion: a pinned track, the scroll drives the story (and
 * scrolling back un-draws it), with Services' grammar: rails, a cut between
 * the copy beats, arrow keys and tabs. Held upright (portrait, a tablet) the
 * same stage turns: headline above, beats below, the earth between them.
 * Phones and reduced motion: no pin;
 * the globe plays when it comes into view (one complete still under reduced
 * motion) above the beats as a list. CSS picks the layout, so there is no
 * hydration flip.
 *
 * Sources: app/pico/_globe/trips.ts and cities.ts list them; the copy below
 * is the page's own, from its earlier trips plate, and the app's
 * Destination.swift (home from the main currency).
 */

const BEAT_VH = 72;
/** The copy cuts, as Services' does: never two beats' words at once. */
const HOLD = 0.4;
const FADE_END = 0.5;

const BEAT_COPY: { num: string; label: string; lede: string; body: string; tags: string[] }[] = [
  {
    num: "01",
    label: "Places",
    lede: "3,274 cities, built in.",
    body: "Countries and cities ship inside the app, from the public-domain Natural Earth data, so picking a destination works with no signal at all. Apple Maps is there for the ski town the list does not have, and only when you ask for it.",
    tags: ["238 countries", "Works offline"],
  },
  {
    num: "02",
    label: "Home",
    lede: "It never asks where you are.",
    body: "Pico requests no location permission and cannot read your position. Until you choose a home, your paths start from the country of your main currency, and the globe says that is where it got it.",
    tags: ["No location permission", "Home from your currency"],
  },
  {
    num: "03",
    label: "Paths",
    lede: "Drawn the way you went.",
    body: "Tag a trip and Pico draws it: a pin where you went, and a path in the style you travelled. Flights arc over the earth. Cars, trains and ships run along the ground, each in its own line.",
    tags: ["Flight", "Car", "Train", "Ship"],
  },
  {
    num: "04",
    label: "Every pin",
    lede: "Every pin is a place you chose.",
    body: "The globe turns by itself from country to country, or you can take it in your hand and spin it. A trip with no place, like a wedding at home, still counts in the totals. It simply has no pin.",
    tags: ["Turns by itself", "Spin it by hand"],
  },
];

const HEADLINE = ["A holiday is", "not a folder."];

/**
 * The tour is the globe's idle state, but a page left open on it should not
 * turn forever: after this long with no sign of life (scroll, pointer, a
 * drag) the tour is put down on a hold, its pings at rest, and the loop
 * sleeps. Any input takes it up again.
 */
const TOUR_PARK_MS = 30000;
/** Equal, counting NaN (no pointer) as equal to itself. */
const same = (a: number, b: number) => a === b || (a !== a && b !== b);

/* ─── Shared frame plumbing ─────────────────────────────────── */

function newFrame(host: GlobeHostFrame, cam: Ortho, cities: Cities | null): GlobeFrame {
  return {
    p: host.p,
    cam,
    cities,
    t: 0,
    limb: 0,
    grid: 0,
    print: 0,
    home: 0,
    path: new Float32Array(TRIPS.length),
    ping: new Float32Array(TRIPS.length),
    homePing: 0,
    homeLabel: 0,
    tripLabel: 0,
    legend: 0,
    plot: NaN,
    mx: NaN,
    my: NaN,
    xray: false,
    compact: false,
    edge: 0,
    top: 0,
    bottom: 0,
    calloutX: NaN,
  };
}

type Geo = {
  cx: number;
  cy: number;
  R: number;
  edge: number;
  top: number;
  bottom: number;
  calloutX: number;
  /** The canvas's place in the stage, for pointer maths. */
  ox: number;
  oy: number;
};

/* ─── Desktop: the pinned plate ─────────────────────────────── */

function BeatPanel({
  i,
  progress,
  active,
}: {
  i: number;
  progress: MotionValue<number>;
  active: boolean;
}) {
  const span = BEATS - 1;
  const opacity = useTransform(
    progress,
    [(i - FADE_END) / span, (i - HOLD) / span, (i + HOLD) / span, (i + FADE_END) / span],
    [i === 0 ? 1 : 0, 1, 1, i === span ? 1 : 0],
  );
  const y = useTransform(progress, [(i - 1) / span, (i + 1) / span], [36, -36]);
  const b = BEAT_COPY[i];
  return (
    <motion.div
      className="pk-beat absolute inset-x-0 top-0"
      style={{ opacity, y, pointerEvents: active ? "auto" : "none", willChange: "transform, opacity" }}
      aria-hidden={!active}
    >
      <div className="mono-label pk-beat-num mb-5">
        {b.num} / {b.label}
      </div>
      <p className="pk-beat-lede mb-4">{b.lede}</p>
      <p className="pk-beat-body mb-7">{b.body}</p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {b.tags.map((t) => (
          <li key={t} className="mono-label pk-beat-tag px-3 py-2">
            {t}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

function GlobeStage() {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const grabRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [cities, setCities] = useState<Cities | null>(null);
  const citiesRef = useRef<Cities | null>(null);
  citiesRef.current = cities;

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  // The copy follows the STORY, not the raw scroll: a visitor who stops
  // between two beats sees the globe carried on to finish the next one (the
  // settle, story.ts), and that beat's words come up with it rather than
  // leaving the column empty at the cut. Scrolling, the two are the same.
  const storyP = useMotionValue(0);
  useMotionValueEvent(storyP, "change", (p) => {
    const next = Math.min(BEATS - 1, Math.max(0, Math.round(p * (BEATS - 1))));
    setActive((prev) => (prev === next ? prev : next));
  });
  const railScale = useTransform(scrollYProgress, [0, 1], [1 / BEATS, 1]);

  const track = useRef({ top: 0, run: 1, at: 0 });
  const geo = useRef<Geo>({ cx: 0, cy: 0, R: 1, edge: 0, top: 0, bottom: 0, calloutX: NaN, ox: 0, oy: 0 });
  const st = useRef({
    story: new Story(),
    cam: new Ortho(),
    F: null as GlobeFrame | null,
    prevY: NaN,
    moveAt: 0,
    backAt: -1e9,
    /** Signs of life besides the scroll: the pointer's last place and time. */
    px: NaN,
    py: NaN,
    lifeAt: 0,
    parked: false,
  });

  const measureTrack = () => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    track.current.top = r.top + window.scrollY;
    track.current.run = Math.max(1, r.height - window.innerHeight);
    track.current.at = performance.now();
  };

  const measure = () => {
    measureTrack();
    const stage = stageRef.current;
    const wrap = wrapRef.current;
    if (!stage || !wrap) return;
    const s = stage.getBoundingClientRect();
    const c = wrap.getBoundingClientRect();
    const q = (sel: string) => stage.querySelector<HTMLElement>(sel)?.getBoundingClientRect();
    const head = q("[data-pk-head]");
    const foot = q("[data-pk-foot]");
    const copy = q("[data-pk-copy]");
    if (!head || !foot || !copy) return;
    const G = geo.current;
    G.ox = c.left - s.left;
    G.oy = c.top - s.top;
    // In canvas coordinates from here on.
    const top = head.bottom - c.top + 26;
    const edge = head.right - c.left;
    const wide = s.width >= 1280;
    const calloutW = wide ? 250 : 214;
    if (window.matchMedia("(orientation: portrait)").matches) {
      // Portrait (a tablet held upright): the headline holds the top, the
      // beats the foot, and the earth takes the height between them, with
      // its callouts in a column at the right (pico.css, "PORTRAIT").
      const h2 = q(".pk-globe-h");
      const beats = q("[data-pk-beats]");
      if (!h2 || !beats) return;
      const gTop = h2.bottom - c.top + 26;
      const gBottom = beats.top - c.top - 22;
      const left = head.left - c.left;
      const availW = Math.max(200, edge - left - calloutW);
      const availH = Math.max(200, gBottom - gTop);
      const R = Math.max(110, Math.min(availW / 2 - 6, availH / 2, 390));
      G.R = R;
      G.cx = left + availW / 2;
      G.cy = gTop + availH / 2;
      G.edge = edge;
      G.top = top - 14;
      G.bottom = gBottom;
      G.calloutX = G.cx + R + 36;
    } else {
      const bottom = foot.top - c.top - 26;
      const left = copy.right - c.left + 56;
      const availW = Math.max(200, edge - left - calloutW);
      const availH = Math.max(200, bottom - top);
      const R = Math.max(130, Math.min(availW / 2, availH / 2 - 6, 390));
      G.R = R;
      G.cx = left + availW / 2;
      G.cy = top + availH / 2;
      G.edge = edge;
      G.top = top - 14;
      G.bottom = bottom;
      G.calloutX = G.cx + R + 44;
    }
    // The sphere's body and the grab are CSS, placed once per resize.
    stage.style.setProperty("--gx", `${(G.cx + G.ox).toFixed(1)}px`);
    stage.style.setProperty("--gy", `${(G.cy + G.oy).toFixed(1)}px`);
    stage.style.setProperty("--gr", `${G.R.toFixed(1)}px`);
  };

  const { kick } = useGlobeCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: trackRef,
    grab: grabRef,
    measure,
    onNear: (p) => {
      loadCities().then((c) => {
        if (!c) return;
        setCities(c);
        warmGlobe(p, false, c.countries);
      });
    },
    wants: () => {
      const S = st.current;
      if (S.parked) return false;
      return performance.now() - S.moveAt < 700 || S.story.busy(performance.now() / 1000);
    },
    slow: () => {
      const T = st.current.story.tour;
      return T.on && !T.flying && performance.now() - st.current.moveAt > 700;
    },
    draw: (h) => {
      if (performance.now() - track.current.at > 1000) measureTrack();
      const S = st.current;
      const G = geo.current;
      const { top, run } = track.current;
      const sy = window.scrollY;
      const u = (sy - top) / run;
      const s = u * (BEATS - 1);
      const now = h.now;
      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) S.moveAt = now;
      if (dy < -0.25) S.backAt = now;
      const resting = now - S.moveAt > 260;
      const back = now - S.backAt < 260;
      const t = now / 1000;

      const story = S.story;
      if (h.dragging || h.dx || h.dy) story.drag(h.dx, h.dy, G.R, t, h.dt);
      if (h.reduced) {
        story.eff = 3;
        story.pose(STILL.lon, STILL.lat);
      } else {
        story.step(s, resting, back, t, h.dt, h.dragging);
      }
      if (!same(h.mx, S.px) || !same(h.my, S.py)) {
        S.px = h.mx;
        S.py = h.my;
        S.lifeAt = now;
      }
      const life = Math.max(S.lifeAt, S.moveAt, story.lastDrag * 1000);
      S.parked = story.tour.on && !story.tour.flying && now - life > TOUR_PARK_MS;

      const sp = Math.min(1, Math.max(0, story.eff / (BEATS - 1)));
      if (Math.abs(storyP.get() - sp) > 1e-4) storyP.set(sp);

      const F = S.F ?? (S.F = newFrame(h, S.cam, null));
      F.p = h.p;
      F.cities = citiesRef.current;
      F.t = t;
      buildAt(story.eff, F);
      story.decorate(F, t);
      if (S.parked) F.ping.fill(0);
      // The cities print once they have arrived; until then the sweep waits.
      if (!F.cities) F.print = 0;
      F.xray = h.xray;
      F.compact = false;
      F.edge = G.edge;
      F.top = G.top;
      F.bottom = G.bottom;
      F.calloutX = G.calloutX;
      // The pointer, in canvas px. The stage is sticky: its top is off zero
      // only while the plate arrives or leaves.
      const rel = sy - top;
      const stageTop = rel < 0 ? -rel : rel > run ? run - rel : 0;
      F.mx = h.mx - G.ox;
      F.my = h.my - G.oy - stageTop;
      S.cam.set(story.yaw, story.pitch, G.cx, G.cy, G.R);
      drawGlobe(F);
    },
  });

  // The data arriving is news to a sleeping loop.
  useEffect(() => {
    if (cities) kick();
  }, [cities, kick]);

  const jumpTo = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    scrollToY(top + (run * i) / (BEATS - 1), { duration: 1.1 });
  }, []);

  // Arrow keys step the beats while the plate covers the viewport (Services).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = trackRef.current;
      if (!el || e.altKey || e.metaKey || e.ctrlKey) return;
      const tg = e.target as HTMLElement | null;
      if (tg && /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)) return;
      const r = el.getBoundingClientRect();
      if (r.top > 24 || r.bottom < window.innerHeight - 24) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        if (active >= BEATS - 1) return;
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

  return (
    <div ref={trackRef} className="pk-globe-track relative" style={{ height: `${BEATS * BEAT_VH}vh` }}>
      <div ref={stageRef} className="pk-globe-stage sticky top-0 flex h-dvh flex-col">
        <div className="pk-globe-atmos" aria-hidden />
        <div className="pk-globe-body" aria-hidden data-xray-skip />
        <div ref={wrapRef} className="pk-globe-canvas" aria-hidden data-xray-skip>
          <canvas ref={glowRef} className="pk-globe-glow" />
          <canvas ref={crispRef} className="pk-globe-crisp" />
        </div>
        <div ref={grabRef} className="pk-globe-grab" aria-hidden data-cursor="Spin" />

        {/* Header rail */}
        <div className="relative z-[4] shrink-0 px-6 pt-28 md:px-10">
          <div data-pk-head className="mx-auto max-w-[1440px]">
            <div className="flex items-baseline justify-between gap-6 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
              <span className="mono-label" style={{ color: "var(--schem)" }}>
                04 / Trips
              </span>
              <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                Every light is a place in the app
              </span>
              <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label="The globe, in four steps">
                {BEAT_COPY.map((b, i) => (
                  <button
                    key={b.num}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    aria-label={`${b.num} ${b.label}`}
                    onClick={() => jumpTo(i)}
                    className="pk-tab flex h-6 items-center px-1"
                  >
                    <span className="pk-tab-dash block h-[2px]" style={{ width: i === active ? 28 : 12 }} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Copy column: the headline holds, the beats cut. The row spans the
            stage above the globe's grab, so it lets the pointer through and
            only the words take it back (the headline, and the beat on show,
            BeatPanel); otherwise the globe could not be taken in hand. */}
        <div className="pointer-events-none relative z-[3] flex-1 px-6 md:px-10">
          <div className="relative mx-auto h-full max-w-[1440px]">
            <div data-pk-copy className="pk-globe-copy absolute left-0 top-[5vh] bottom-0">
              <DraftHeadline as="h2" lines={HEADLINE} lh={0.95} className="pk-globe-h pointer-events-auto uppercase" style={{ color: "var(--tone-fg)" }} />
              <div data-pk-beats className="pk-globe-beats relative mt-[4.5vh]">
                {BEAT_COPY.map((_, i) => (
                  <BeatPanel key={i} i={i} progress={storyP} active={active === i} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Foot rail */}
        <div className="relative z-[4] shrink-0 px-6 pb-10 md:px-10">
          <div data-pk-foot className="mx-auto max-w-[1440px]">
            <div className="flex items-center justify-between gap-6 pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
              <span className="mono-label" style={{ color: "var(--tone-fg-4)" }}>
                <span className="pk-hint-fine">Drag the globe to spin it</span>
                <span className="pk-hint-touch">Drag to spin</span>
              </span>
              {/* md:pr clears the X-ray dock, fixed in this corner on every
                  page (the homepage hero's rail does the same). */}
              <div className="flex items-center gap-6 md:pr-[104px]">
                <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                  {BEAT_COPY[active].num} / 0{BEATS}
                </span>
                <div className="relative h-[2px] w-[160px] shrink-0 lg:w-[220px]" style={{ background: "var(--tone-line)" }}>
                  <motion.span className="pk-rail-fill absolute inset-y-0 left-0 block w-full origin-left" style={{ scaleX: railScale }} />
                </div>
                {active < BEATS - 1 ? (
                  <button type="button" onClick={() => jumpTo(active + 1)} className="pk-next group/next mono-label flex items-center gap-2">
                    Next: {BEAT_COPY[active + 1].label}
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
    </div>
  );
}

/* ─── Phones and reduced motion: the globe plays in view ────── */

/** Story seconds on a phone: the whole build, then the tour. */
const PLAY_S = 9;

function GlobeInView() {
  const boxRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const [cities, setCities] = useState<Cities | null>(null);
  const citiesRef = useRef<Cities | null>(null);
  citiesRef.current = cities;
  const st = useRef({
    story: new Story(),
    cam: new Ortho(),
    F: null as GlobeFrame | null,
    t0: -1,
    w: 1,
    h: 1,
    /** The scroll as a sign of life, and whether the tour is put down. */
    sy: NaN,
    lifeAt: 0,
    parked: false,
  });

  const { kick } = useGlobeCanvas({
    wrap: boxRef,
    crisp: crispRef,
    glow: glowRef,
    gate: boxRef,
    grab: boxRef,
    margin: "0px",
    measure: (w, h) => {
      st.current.w = w;
      st.current.h = h;
    },
    onNear: (p) => {
      loadCities().then((c) => {
        if (!c) return;
        setCities(c);
        warmGlobe(p, true, c.countries);
      });
    },
    wants: () => {
      const S = st.current;
      if (S.parked) return false;
      const t = performance.now() / 1000;
      return S.t0 < 0 || t - S.t0 < PLAY_S + 1 || S.story.busy(t);
    },
    slow: () => {
      const T = st.current.story.tour;
      return T.on && !T.flying;
    },
    draw: (h) => {
      const S = st.current;
      const t = h.now / 1000;
      const story = S.story;
      if (citiesRef.current && S.t0 < 0) S.t0 = t;
      if (h.dragging || h.dx) story.drag(h.dx, 0, S.w * 0.4, t, h.dt);
      if (h.reduced) {
        story.eff = 3;
        story.pose(STILL.lon, STILL.lat);
      } else {
        const s = S.t0 < 0 ? -1.4 : -1.1 + ((t - S.t0) / PLAY_S) * 4.1;
        story.step(Math.min(3, s), s >= 3, false, t, h.dt, h.dragging);
      }
      const sy = window.scrollY;
      if (sy !== S.sy) {
        S.sy = sy;
        S.lifeAt = h.now;
      }
      const life = Math.max(S.lifeAt, story.lastDrag * 1000, S.t0 * 1000);
      S.parked = story.tour.on && !story.tour.flying && h.now - life > TOUR_PARK_MS;
      const F = S.F ?? (S.F = newFrame(h, S.cam, null));
      F.p = h.p;
      F.cities = citiesRef.current;
      F.t = t;
      buildAt(story.eff, F);
      story.decorate(F, t);
      if (S.parked) F.ping.fill(0);
      if (!F.cities) F.print = 0;
      F.xray = h.xray;
      F.compact = true;
      F.plot = NaN;
      F.legend = 0;
      const R = Math.min(S.w, S.h) * 0.4;
      F.edge = S.w - 12;
      F.top = 8;
      F.bottom = S.h - 10;
      F.calloutX = NaN;
      F.mx = NaN;
      F.my = NaN;
      S.cam.set(story.yaw, story.pitch, S.w * 0.47, S.h * 0.5, R);
      drawGlobe(F);
    },
  });

  useEffect(() => {
    if (cities) kick();
  }, [cities, kick]);

  return (
    <div className="pk-globe-inview relative" aria-hidden>
      <div className="pk-globe-inview-body" data-xray-skip />
      <div ref={boxRef} className="pk-globe-inview-box" data-xray-skip>
        <canvas ref={glowRef} className="pk-globe-glow" />
        <canvas ref={crispRef} className="pk-globe-crisp" />
      </div>
    </div>
  );
}

function StackedGlobe() {
  return (
    <div className="pk-globe-stack px-6 pb-6 pt-24 md:px-10">
      <div className="mx-auto max-w-[1440px]">
        {/* On a phone the two do not fit one line: the tagline wraps under
            the label rather than breaking it. */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
          <span className="mono-label whitespace-nowrap" style={{ color: "var(--schem)" }}>
            04 / Trips
          </span>
          <span className="mono-label" style={{ color: "var(--tone-fg-4)" }}>
            Every light is a place in the app
          </span>
        </div>
        <DraftHeadline as="h2" lines={HEADLINE} lh={0.95} className="pk-globe-h mt-10 uppercase" style={{ color: "var(--tone-fg)" }} />
        <div className="-mx-6 my-8 md:-mx-10">
          <GlobeInView />
        </div>
        <ol className="m-0 grid list-none grid-cols-1 gap-10 p-0 md:grid-cols-2">
          {BEAT_COPY.map((b) => (
            <li key={b.num} className="pt-6" style={{ borderTop: "1px solid var(--tone-line)" }}>
              <div className="mono-label pk-beat-num mb-4">
                {b.num} / {b.label}
              </div>
              <p className="pk-beat-lede mb-3">{b.lede}</p>
              <p className="pk-beat-body mb-5">{b.body}</p>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {b.tags.map((t) => (
                  <li key={t} className="mono-label pk-beat-tag px-3 py-2">
                    {t}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/* ─── The plate ─────────────────────────────────────────────── */

export function PicoGlobe({ children }: { children?: ReactNode }) {
  return (
    <Plate id="trips" tone="night" bare pinned className="pk-globe" style={{ "--pk-beats": BEATS } as CSSProperties}>
      <GlobeStage />
      <StackedGlobe />
      {children}
    </Plate>
  );
}
