"use client";

import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { CLAVIS_DEMO_HREF } from "@/lib/booking";
import { Plate, PlateInner } from "@/components/Plate";
import { scrollToY } from "@/lib/scroll";
import { readTheme } from "@/lib/theme";
import { isXray, onXray } from "@/lib/xray";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { INTRO_DRAWN_MS, OPEN_EVENT, introPlaying } from "../intro/gate";
import type { CorridorScene } from "./CorridorScene";
import { glideStep, type Pace } from "./path";
import { play } from "./sound";
import { SoundToggle } from "./SoundToggle";
import { AssistantCard } from "../marina/cards/AssistantCard";
import { HousekeepingCard } from "../marina/cards/HousekeepingCard";
import { OwnerBrief } from "../marina/cards/OwnerBrief";
import { BEATS, BRIEF_STOP, CAPTIONS, GUIDE_STOP, CUES, DOWN, FINALE as MORNING, PLACES, STOPS, SUNRISE, UP, flareAt, placeAt, type Caption } from "./story";

/* ─────────────────────────────────────────────────────────────
   ONE NIGHT AT CLAVIS HOTEL: Clavis's world. A pinned stage over
   a long scroll track; the scene (CorridorScene.ts, three.js, loaded
   on demand) is a modern hotel at night, its lobby (lobby.ts) and its
   third floor, and the scroll plays one night of it, from 00:40 to
   dawn, with Clavis running it. At each beat light leaves something
   in the hotel and lands as the Clavis screen doing the work (ink.ts);
   between the two floors the camera follows the light, through a flare.

   After the intro the lobby's lights come up and the camera comes in
   off the street to the front desk; the title waits for it to settle.
   Each beat's caption opens with a line from the night's log (time ·
   place · what), in the mono type the app's own logs use; the scene
   keeps its screens clear of the caption column (setSafeLeft). Sounds
   follow the story (sound.ts), off until the visitor turns them on.
   Nothing re-renders on scroll.

   The scroll does not scrub the night (2026-11-14, the owner's "it should
   not get stuck at the middle"): it only chooses where the night rests
   (story.ts STOPS), and the camera glides there on its own clock, a
   critically damped spring, so every move ends at a place and a fling only
   hurries it. The track is under five screens, not eleven and a half.
   At 00:57 Clavis Assistant does the request on the desk's screen, and the
   night ends on the owner's brief (both "come with the pilot", as everywhere
   on the page). While the stage is on screen the hotel keeps breathing by
   itself, and one control pauses it.

   The overlay is drawn for the eye: screen readers read the night from
   the list after the stage, once. Reduced motion, no WebGL, or a GPU
   that drops the context mid-scroll all get the stills (Fallback).
   ───────────────────────────────────────────────────────────── */

/* The morning, and the whole system as the owner lists it. Clavis Assistant comes with the pilot, as everywhere on
   the page. */
const FINALE = { log: "06:30 · Front desk · Morning", title: "One system. The whole hotel." };
/** The one system, desk by desk as the night told it. No WhatsApp on /clavis for now (the owner, 2026-11-19), though
    the concierge is on production; Clavis Assistant is not, and comes with the pilot. */
const SYSTEMS: { name: string; tag?: string }[] = [
  { name: "Front desk & PMS" },
  { name: "Housekeeping" },
  { name: "Maintenance" },
  { name: "F&B" },
  { name: "Accounts & GST" },
  { name: "Clavis Assistant", tag: "AI · with the pilot" },
];
/* 00:57, the same frame as the request once its chat has gone: Clavis Assistant guides the desk (story.ts GUIDE_STOP). */
const GUIDE = {
  log: "00:57 · Front desk · Clavis Assistant",
  title: "Not sure how? Clavis shows you.",
  sub: "Ask Clavis Assistant in plain words. It answers from the hotel's own figures, walks you through a task step by step, or does it for you and saves only when you say yes.",
};
/** The night's words in order, the guide's after the request's, for the stills and the screen-reader list. */
const WORDS: Caption[] = CAPTIONS.flatMap((c) => (c.beat === "request" ? [c, { beat: "request", ...GUIDE, sub: `${GUIDE.sub} Comes with the pilot.` }] : [c]));
/* Then the owner's brief: only what the app's dashboard shows (marina/cards/OwnerBrief). */
const BRIEFING = { log: "06:30 · The owner · Morning", title: "Your hotel, briefed.", sub: "What closed overnight, what needs you, and who's arriving, the moment you look." };

/** Before the scene is there (or without one): a steady timeline for the words to follow, 24 s a unit of p. */
const STEADY: Pace = { at: (p) => p * 24, p: (c) => c / 24 };
/** A fling forward is set this many seconds of the timeline before the place asked for, and arrives as the light clears. */
const ARRIVE = 2;
const LAST = STOPS.length - 1;
/** The part of the track the stops are spread over: the last is reached a little before the stage lets go, so it can be read. */
const REACH = 0.93;
/** How long a landed scene holds before a step remembered during it plays (ms). */
const DWELL = 700;
/** The place the scroll is asking for: the nearest, with a margin either side so a small wheel nudge back and forth changes nothing. */
const stopFor = (v: number, at: number) => {
  const f = Math.min(1, Math.max(0, v) / REACH) * LAST;
  return Math.abs(f - at) < 0.62 ? at : Math.round(f);
};

/* Without JS there is no night to walk: the track folds to the title's one
   screen and the night is read from its list, shown as ordinary text. */
const NO_SCRIPT =
  '<style>[data-theme="clavis"] .cr-track{height:auto}[data-theme="clavis"] .cr-night{position:static;width:auto;height:auto;max-width:1440px;margin:0 auto;padding:48px 24px 96px;overflow:visible;clip:auto;clip-path:none;white-space:normal;font-size:1.05rem;line-height:1.6;color:var(--tone-fg-2)}[data-theme="clavis"] .cr-night li+li{margin-top:1.1rem}@media (min-width:768px){[data-theme="clavis"] .cr-night{padding-left:40px;padding-right:40px}}</style>';

/** Faded out is gone: out of hit-testing and the tab order, not only unseen. */
const shown = (o: number) => (o < 0.02 ? "hidden" : "visible");

function useWindow(p: MotionValue<number>, a: number, b: number, fade = 0.012) {
  return useTransform(p, [a, a + fade, b - fade, b], [0, 1, 1, 0]);
}

function CaptionBlock({ p, c, children }: { p: MotionValue<number>; c: Caption; children?: ReactNode }) {
  const a = BEATS[c.beat][0];
  const b = c.end ?? BEATS[c.beat][1];
  const logO = useWindow(p, a - 0.004, b - 0.006);
  // The title arrives as the beat's light starts to land, the same fraction of every beat.
  const newO = useWindow(p, a + 0.38 * (b - a), b - 0.006);
  const y = useTransform(newO, [0, 1], [24, 0]);
  return (
    <div className="cr-caption">
      <motion.p className="cr-log" style={{ opacity: logO }}>
        {c.log}
      </motion.p>
      {c.title && (
        <motion.div className="cr-cap" style={{ opacity: newO, y }}>
          <h2 className="cr-title">{c.title}</h2>
          {c.sub && <p className="cr-sub">{c.sub}</p>}
          {children}
        </motion.div>
      )}
    </div>
  );
}

function Systems() {
  return (
    <ul className="cr-systems m-0 list-none p-0">
      {SYSTEMS.map((s) => (
        <li key={s.name}>
          {s.name}
          {s.tag && <em> · {s.tag}</em>}
        </li>
      ))}
    </ul>
  );
}

function Fallback() {
  return (
    <Plate id="corridor" tone="night" className="overflow-hidden">
      <PlateInner>
        <span className="cr-chip">Hotel operating system · Pre-launch</span>
        <h1 className="cr-name mt-6">
          <i aria-hidden />
          Clavis
        </h1>
        <p className="cr-tagline">The key to running it all, intelligently.</p>
        <div className="mt-8">
          <ClavisWaitlistButton href={CLAVIS_DEMO_HREF} />
        </div>
        <figure className="m-0 mt-16">
          <div className="overflow-hidden" style={{ borderRadius: 14 }}>
            <Image
              src="/apps/clavis/screens/dashboard.png"
              alt="The Clavis front-desk dashboard: the hotel drawn floor by floor with every room coloured by status, today's arrivals and departures, and revenue charts."
              width={2400}
              height={1500}
              sizes="(min-width: 1440px) 1360px, 94vw"
              className="block h-auto w-full"
            />
          </div>
        </figure>
        <ol className="m-0 mt-14 grid list-none grid-cols-1 gap-8 p-0 md:grid-cols-3">
          {WORDS.filter((c) => c.title).map((c) => (
            <li key={c.log} className="pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
              <p className="cr-log-static mono-label">{c.log}</p>
              <div className="cr-list-title">{c.title}</div>
              <p className="mt-2" style={{ color: "var(--tone-fg-2)", fontSize: "0.98rem", lineHeight: 1.55 }}>
                {c.sub}
              </p>
            </li>
          ))}
        </ol>
        <div className="mt-14 pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
          <p className="cr-log-static mono-label">{FINALE.log}</p>
          <h2 className="cr-title mt-4">{FINALE.title}</h2>
          <Systems />
        </div>
      </PlateInner>
    </Plate>
  );
}

export function CorridorStage() {
  const reduced = useReducedMotionSafe();
  const [mode, setMode] = useState<"pending" | "live" | "static">("pending");
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const capsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CorridorScene | null>(null);
  // The caption column's right edge, px from the stage's left (0: no column beside the scene).
  const safeLeft = useRef(0);
  /** Where the night is (x, in p; c, seconds into its timeline, with its rate r and the rate's change rd), the stop the
      scroll has chosen (at), whether the move is hurried, the timeline it is on, and whether a fling's light is up. */
  const glide = useRef({ x: 0, at: 0, raf: 0, last: 0, c: 0, r: 0, rd: 0, hurry: false, pace: null as Pace | null, flashing: false, asked: 0 });
  const flashRef = useRef<HTMLDivElement>(null);
  /** The visitor has paused the hotel's own motion; and whether the stage is on screen at all. */
  const [still, setStill] = useState(false);
  const stillRef = useRef(still);
  stillRef.current = still;
  const onScreen = useRef(true);
  /** The night has reached the Assistant's guidance at 00:57 (its script plays), or the owner's brief. */
  const [guide, setGuide] = useState(false);
  /** For the progress dots and the hint: the stop the night is at or going to, and whether its scene is still playing. */
  const [stopAt, setStopAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  /** A step asked for while a scene played (+1 or -1, the latest wins), and what runs once a scene has landed. */
  const queued = useRef(0);
  const afterLand = useRef<(() => void) | null>(null);
  /** Room 304's housekeeping record is up (its card plays). */
  const [atRoom, setAtRoom] = useState(false);
  const [brief, setBrief] = useState(false);
  // The title waits for the opening shot, when there is one.
  const [heroIn, setHeroIn] = useState(true);

  const { scrollYProgress: scroll } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  /* What the scene is showing: it follows the scroll with a little weight (CorridorScene's follow()), and
     the captions follow it rather than the scroll, so words and pictures never drift apart. Without a
     scene it is the scroll itself. */
  const p = useMotionValue(0);
  const heroO = useTransform(p, [0, 0.035, 0.058], [1, 1, 0]);
  /* The ending stands in the middle of the frame (the scene centres it), deep black round the gold wordmark;
     the owner's brief (the last stop) takes it back to the side, words on the left. */
  const briefMV = useMotionValue(0);
  const endK = (v: number) => {
    const t = Math.min(1, Math.max(0, (v - MORNING.near) / (MORNING.monitor - MORNING.near)));
    return t * t * (3 - 2 * t);
  };
  // The caption side's shade lifts while the camera passes through a flare, or it greys half the light, and at the
  // centred ending, which has no caption at the side. Its own layer's opacity: a variable on the stage would
  // restyle everything under it on every frame.
  const scrimO = useTransform([p, briefMV], ([v, b]: number[]) => (1 - Math.max(flareAt(v, UP.flare), flareAt(v, DOWN.flare), flareAt(v, SUNRISE.flare))) * (1 - endK(v) * (1 - b)));
  const duskO = useTransform([p, briefMV], ([v, b]: number[]) => endK(v) * (1 - b));
  const heroY = useTransform(p, [0, 0.058], [0, -50]);
  const heroVis = useTransform(heroO, shown);
  const hintO = useTransform(p, [0, 0.015], [1, 0]);
  const closeO = useTransform(p, [...MORNING.caption], [0, 1]);
  const closeY = useTransform(closeO, [0, 1], [26, 0]);
  const closeVis = useTransform(closeO, shown);
  // The stage's foot settles into the night's own colour in the last of the track (after the last stop, REACH), so
  // 01's horizon (components/Horizon.tsx) continues from one colour edge to edge, not from the lit lobby.
  const footO = useTransform(scroll, [REACH + 0.02, 0.995], [0, 1]);
  useMotionValueEvent(p, "change", (v) => {
    const rm = BEATS.room;
    const inRoom = v > rm[0] + 0.45 * (rm[1] - rm[0]) && v < rm[1] - 0.012;
    setAtRoom((was) => (was === inRoom ? was : inRoom));
  });

  /* The night moves to where the scroll asked, on its own clock: the timeline path.ts works out for the camera's path
     (paceOf), played at 1×, or 1.3× when hurried or going back, through a damped rate (glideStep). It was a spring
     that took two seconds whatever the distance, and ran at up to 60 m/s. Sounds fire as it passes them going forward. */
  const show = (x: number, prev: number) => {
    const s = sceneRef.current;
    // No scene, no story to follow: still loading, or the stills. The captions follow the glide.
    if (!s) p.set(x);
    else s.setProgress(x);
    if (x <= prev) return;
    let last: (typeof CUES)[number] | null = null;
    for (const c of CUES) if (prev < c.at && x >= c.at && (!last || c.at > last.at)) last = c;
    if (last) play(last.cue);
  };
  const paceNow = () => sceneRef.current?.pace() ?? STEADY;
  /** The owner's brief changes only the words: they come once the night has arrived there, and go as soon as it leaves. */
  const showBrief = (on: boolean) => {
    setBrief(on);
    briefMV.set(on ? 1 : 0);
    sceneRef.current?.setBrief(on);
  };
  /** At the place asked for at once: nobody is watching the move (the stage is off the screen). */
  /** The guide's words, like the brief's, come once the night has arrived and go as soon as it leaves. */
  const arrived = (at: number) => {
    showBrief(at === BRIEF_STOP);
    setGuide(at === GUIDE_STOP);
    setStopAt(at);
    setPlaying(false);
    afterLand.current?.();
  };
  const land = () => {
    const g = glide.current;
    const pace = paceNow();
    cancelAnimationFrame(g.raf);
    Object.assign(g, { raf: 0, last: 0, x: STOPS[g.at], c: pace.at(STOPS[g.at]), r: 0, rd: 0, hurry: false, pace });
    show(g.x, g.x);
    arrived(g.at);
  };
  const step = (now: number) => {
    const g = glide.current;
    const dt = g.last ? (now - g.last) / 1000 : 1 / 60;
    g.last = now;
    const pace = paceNow();
    // A frame that changed shape has its own timeline: the same place on it.
    if (pace !== g.pace) Object.assign(g, { c: pace.at(g.x), pace });
    const landed = glideStep(g, pace.at(STOPS[g.at]), g.hurry, dt);
    const prev = g.x;
    g.x = landed ? STOPS[g.at] : pace.p(g.c);
    show(g.x, prev);
    if (landed) {
      Object.assign(g, { raf: 0, last: 0, hurry: false });
      arrived(g.at);
      return;
    }
    g.raf = requestAnimationFrame(step);
  };
  /* A fling two or more places away is joined through light, never run at many times the pace (15 m/s and 354°/s,
     tried): the light comes up over the words too, the night is set where the camera arrives from, and the light
     clears as it does. Going forward it is set two seconds of the timeline before the place, already moving; going
     back, on the place itself. The light holds until the place asked for has stopped changing (lenis carries the
     scroll on for a moment after the wheel stops: jumping at once chained jump after jump), and the latest place wins.
     Between one and two places away, the move under way is hurried; one or less, it simply goes there. */
  const flash = () => {
    const g = glide.current;
    const el = flashRef.current;
    if (!el || g.flashing) return;
    g.flashing = true;
    play("whoosh");
    // From wherever a light still clearing is.
    const was = Number(getComputedStyle(el).opacity) || 0;
    el.getAnimations().forEach((a) => a.cancel());
    const up = el.animate([{ opacity: was }, { opacity: 1 }], { duration: 300 * (1 - was), easing: "cubic-bezier(0.5, 0, 0.9, 0.6)", fill: "forwards" });
    const lit = performance.now() + 300;
    const settled = () =>
      new Promise<void>((done) => {
        const wait = () => (performance.now() - g.asked > 160 || performance.now() - lit > 900 ? done() : window.setTimeout(wait, 40));
        wait();
      });
    up.finished.then(settled).then(
      () => {
        g.flashing = false;
        if (!onScreen.current) {
          el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1, fill: "forwards" });
          return land();
        }
        const pace = paceNow();
        const goal = STOPS[g.at];
        const from = goal < g.x ? goal : Math.max(PLACES[Math.max(0, PLACES.indexOf(goal) - 1)], pace.p(pace.at(goal) - ARRIVE));
        Object.assign(g, { x: from, c: pace.at(from), r: from < goal ? 1 : 0, rd: 0, hurry: false, last: 0, pace });
        show(from, from);
        if (!g.raf) g.raf = requestAnimationFrame(step);
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "cubic-bezier(0.1, 0.4, 0.3, 1)", fill: "forwards" });
      },
      () => (g.flashing = false),
    );
  };
  const go = () => {
    const g = glide.current;
    if (g.flashing) return;
    if (!onScreen.current) return land();
    const d = Math.abs(placeAt(STOPS[g.at]) - placeAt(g.x));
    if (sceneRef.current && d >= 2) return flash();
    if (d > 1) g.hurry = true;
    if (!g.raf) g.raf = requestAnimationFrame(step);
  };
  useMotionValueEvent(scroll, "change", (v) => {
    const g = glide.current;
    const i = stopFor(v, g.at);
    if (i === g.at) return;
    g.at = i;
    g.asked = performance.now();
    if (i !== BRIEF_STOP) showBrief(false);
    setGuide(false);
    setStopAt(i);
    setPlaying(true);
    go();
  });

  /* One gesture, one place (2026-11-19, the owner: "if we do one scroll no matter how much the speed is, it go to the
     first page and then the next"). While the stage is pinned, a wheel gesture, a swipe or a key steps the night one
     stop and the page is set at that stop's scroll; the rest of the gesture (a trackpad's momentum, a fast spin of the
     wheel) is swallowed. Past either end the page scrolls on as usual. Coming back up from the plate below, the
     gesture brings the page to the night's last stop and ends there. Capture on the document, so lenis (on window)
     never sees what is swallowed.

     Each scene finishes (2026-11-19, the owner: people forget it is a scene, scroll on, skip, and see something
     unfinished). While a move plays, a gesture does not move the night: the latest one is remembered and played once
     the scene has landed and been on screen for DWELL; every other is swallowed, the ends of the night included, so
     nobody leaves mid-move either. So nothing is ever skipped through light by a gesture any more. */
  useEffect(() => {
    if (mode === "static") return;
    const pinned = (r: DOMRect) => r.top <= 1 && r.bottom >= window.innerHeight - 1;
    const scrollAt = (i: number) => {
      const t = trackRef.current!;
      const top = t.getBoundingClientRect().top + window.scrollY;
      return top + (i / LAST) * REACH * (t.offsetHeight - window.innerHeight);
    };
    const busy = () => glide.current.raf !== 0 || glide.current.flashing;
    let later = 0;
    /** Steps the night one place, if there is one that way; false at either end. While a scene plays it only
        remembers the step (and owns the gesture). */
    const stepBy = (dir: number) => {
      const next = glide.current.at + dir;
      const inside = next >= 0 && next <= LAST;
      if (busy()) {
        if (inside) queued.current = dir;
        return true;
      }
      window.clearTimeout(later);
      queued.current = 0;
      if (!inside) return false;
      scrollToY(scrollAt(next), { immediate: true });
      return true;
    };
    afterLand.current = () => {
      const dir = queued.current;
      if (!dir) return;
      window.clearTimeout(later);
      later = window.setTimeout(() => {
        const t = trackRef.current;
        if (queued.current !== dir || busy() || !t || !pinned(t.getBoundingClientRect())) return;
        stepBy(dir);
      }, DWELL);
    };
    const w = { last: -1e9, mag: 0, dir: 0, falling: false, owned: false };
    const onWheel = (e: WheelEvent) => {
      const t = trackRef.current;
      if (!t || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      const mag = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
      // A new gesture: after a pause, the other way, or a fresh push on top of a momentum that was dying away.
      const fresh = e.timeStamp - w.last > 200 || dir !== w.dir || (w.falling && mag > 2 * w.mag && mag > 20);
      w.falling = !fresh && (w.falling || mag < 0.9 * w.mag);
      Object.assign(w, { last: e.timeStamp, mag, dir });
      if (fresh) {
        const r = t.getBoundingClientRect();
        if (pinned(r)) w.owned = stepBy(dir);
        else if (dir < 0 && r.bottom < window.innerHeight && r.bottom > 0) {
          // Up into the night from below: to its last stop, and no further on this gesture.
          w.owned = true;
          scrollToY(t.getBoundingClientRect().bottom + window.scrollY - window.innerHeight, { duration: 0.9 });
        } else w.owned = false;
      }
      if (!w.owned) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const touch = { y: 0, owned: null as boolean | null, stepped: false };
    const onTouchStart = (e: TouchEvent) => Object.assign(touch, { y: e.touches[0].clientY, owned: null, stepped: false });
    const onTouchMove = (e: TouchEvent) => {
      const t = trackRef.current;
      if (!t || e.touches.length > 1) return;
      const dy = touch.y - e.touches[0].clientY;
      if (touch.owned === null) {
        if (Math.abs(dy) < 6) return;
        const next = glide.current.at + Math.sign(dy);
        touch.owned = pinned(t.getBoundingClientRect()) && (busy() || (next >= 0 && next <= LAST));
      }
      if (!touch.owned) return;
      e.preventDefault();
      if (!touch.stepped && Math.abs(dy) > 28) touch.stepped = stepBy(Math.sign(dy));
    };
    const KEYS: Record<string, number> = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1 };
    const onKey = (e: KeyboardEvent) => {
      const t = trackRef.current;
      const el = e.target as HTMLElement | null;
      if (!t || e.altKey || e.ctrlKey || e.metaKey || el?.closest("input, textarea, select, button, [contenteditable]")) return;
      const dir = KEYS[e.key] ? KEYS[e.key] * (e.key === " " && e.shiftKey ? -1 : 1) : 0;
      if (!dir || !pinned(t.getBoundingClientRect()) || !stepBy(dir)) return;
      e.preventDefault();
    };
    const opts = { capture: true, passive: false } as const;
    document.addEventListener("wheel", onWheel, opts);
    document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    document.addEventListener("touchmove", onTouchMove, opts);
    document.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(later);
      afterLand.current = null;
      document.removeEventListener("wheel", onWheel, opts);
      document.removeEventListener("touchstart", onTouchStart, { capture: true });
      document.removeEventListener("touchmove", onTouchMove, opts);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [mode]);

  /* A page loaded part-way down the night starts at the place it is at, without a move. */
  useEffect(() => {
    const t = trackRef.current;
    const g = glide.current;
    if (t) {
      const span = t.offsetHeight - window.innerHeight;
      g.at = Math.round(Math.min(1, Math.max(0, span > 0 ? -t.getBoundingClientRect().top / span : 0) / REACH) * LAST);
      g.x = STOPS[g.at];
      p.set(g.x);
      setBrief(g.at === BRIEF_STOP);
      briefMV.set(g.at === BRIEF_STOP ? 1 : 0);
      setGuide(g.at === GUIDE_STOP);
      setStopAt(g.at);
    }
    // While the stage is off screen the hotel does not move by itself, and a move under way lands at once.
    const io = new IntersectionObserver(([e]) => {
      onScreen.current = e.isIntersecting;
      sceneRef.current?.setAmbient(e.isIntersecting && !stillRef.current);
      if (!e.isIntersecting && (glide.current.raf || glide.current.flashing)) land();
    });
    if (t) io.observe(t);
    return () => {
      io.disconnect();
      cancelAnimationFrame(g.raf);
      g.raf = 0;
    };
  }, [p, briefMV]);
  useEffect(() => {
    sceneRef.current?.setAmbient(onScreen.current && !still);
  }, [still]);

  useEffect(() => {
    // Effects run only in the browser, so the preference is read here as it
    // is: no probe, no download, no scene for a visitor who asked for less motion.
    if (reduced || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setMode("static");
    const host = hostRef.current;
    if (!host) return;
    try {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) return setMode("static");
      probe.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      return setMode("static");
    }
    let cancelled = false;
    let lost = false;
    let handle: CorridorScene | null = null;
    const lite = window.matchMedia("(max-width: 767px)").matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    const brandFamily = getComputedStyle(host).getPropertyValue("--font-jakarta").trim() || "system-ui, sans-serif";
    const timers: number[] = [];
    // The lights: switched on by the intro (with the opening shot), or on
    // arrival if there is none. The gate's failsafe fires OPEN_EVENT too.
    const waiting = introPlaying();
    let opened = !waiting;
    setHeroIn(!waiting);
    const switchOn = (h: CorridorScene, cinematic: boolean) => {
      h.lightsOn(!cinematic && window.scrollY > 40, cinematic);
      timers.push(window.setTimeout(() => play("light"), cinematic ? 500 : 0));
    };
    const onOpen = () => {
      build();
      if (opened) return;
      opened = true;
      // Whatever happens to the scene, the title comes back.
      timers.push(window.setTimeout(() => !cancelled && setHeroIn(true), 5000));
      if (sceneRef.current) switchOn(sceneRef.current, true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    /* The GPU took the context back: let the scene go, and the long track
       gives way to the stills, a few screens tall. The visitor keeps their
       place: inside the night they start the stills from the top; past it,
       the plate below stays where it was on screen. */
    const onLost = () => {
      if (cancelled || lost) return;
      lost = true;
      handle?.dispose();
      handle = null;
      sceneRef.current = null;
      const track = trackRef.current;
      const r = track?.getBoundingClientRect();
      const next = track?.closest("#corridor")?.nextElementSibling ?? null;
      const nextTop = next?.getBoundingClientRect().top ?? 0;
      flushSync(() => setMode("static"));
      if (!r || r.top >= 0) return;
      if (r.bottom > window.innerHeight) {
        const plate = document.getElementById("corridor");
        if (plate) scrollToY(plate.getBoundingClientRect().top + window.scrollY, { immediate: true });
      } else if (next) {
        scrollToY(window.scrollY + next.getBoundingClientRect().top - nextTop, { immediate: true });
      }
    };

    /* The hotel is built after the intro has drawn itself (or at once, if the visitor opens the door
       first). Building it is seconds of main-thread work, and the intro's strokes and handwriting are
       painted on the main thread: built alongside, they stutter. */
    let started = false;
    const build = () => {
      if (started || cancelled) return;
      started = true;
      Promise.all([document.fonts.load(`800 120px ${brandFamily}`).catch(() => null), document.fonts.load(`600 22px "JetBrains Mono"`).catch(() => null), import("./CorridorScene")])
        .then(([, , { createCorridorScene }]) => {
          if (cancelled) return null;
          return createCorridorScene({
            host,
            theme: readTheme(),
            lite,
            brand: brandFamily,
            opening: waiting,
            onFirstFrame: () => !cancelled && !lost && setMode("live"),
            onShown: (v) => p.set(v),
            onOpened: () => !cancelled && setHeroIn(true),
            onLost,
          });
        })
        .then((h) => {
          if (!h) return;
          if (cancelled || lost) return h.dispose();
          handle = h;
          sceneRef.current = h;
          h.setXray(isXray());
          h.setSafeLeft(safeLeft.current);
          h.setProgress(glide.current.x);
          h.setAmbient(onScreen.current && !stillRef.current);
          h.setBrief(glide.current.at === BRIEF_STOP);
          // Opened while the scene loaded: the opening shot, unless they have already scrolled on.
          if (opened && waiting) switchOn(h, window.scrollY < 40);
          else if (!waiting) timers.push(window.setTimeout(() => !cancelled && switchOn(h, false), 300));
        })
        .catch(() => !cancelled && setMode("static"));
    };
    if (waiting) timers.push(window.setTimeout(build, Math.max(0, INTRO_DRAWN_MS - performance.now())));
    else build();
    const offX = onXray((on) => sceneRef.current?.setXray(on));
    return () => {
      cancelled = true;
      offX();
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener(OPEN_EVENT, onOpen);
      handle?.dispose();
      sceneRef.current = null;
    };
  }, [reduced, p, scroll]);

  /* The caption column follows the page's 1440px measure; the scene lays
     its screens out by the canvas. Tell it where the column ends (the widest
     title included, as laid out) so the screens stay clear of it. Measured
     on mount and on resize, never on scroll. Phones and portrait screens
     stack the captions over the scene, so they ask for nothing. */
  const isStatic = mode === "static";
  useEffect(() => {
    const stage = stageRef.current;
    const caps = capsRef.current;
    if (isStatic || !stage || !caps) return;
    const titles = Array.from(caps.querySelectorAll<HTMLElement>(".cr-title"));
    const phone = window.matchMedia("(max-width: 767px)");
    const measure = () => {
      const s = stage.getBoundingClientRect();
      let right = 0;
      // The scene frames wide down to 0.85 (and ignores this below it), so square-ish screens need it too.
      if (!phone.matches && s.width > s.height * 0.85) {
        right = caps.getBoundingClientRect().right;
        for (const t of titles) right = Math.max(right, t.getBoundingClientRect().left + t.scrollWidth);
        right = Math.ceil(right - s.left);
      }
      safeLeft.current = right;
      sceneRef.current?.setSafeLeft(right);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    titles.forEach((t) => ro.observe(t));
    return () => ro.disconnect();
  }, [isStatic]);

  if (isStatic) return <Fallback />;

  return (
    <Plate id="corridor" tone="night" bare pinned>
      <noscript dangerouslySetInnerHTML={{ __html: NO_SCRIPT }} />
      <div ref={trackRef} className="cr-track">
        <div ref={stageRef} className="cr-stage" data-xray-skip data-hero={heroIn ? "in" : "wait"}>
          <div ref={hostRef} aria-hidden className={`cr-canvas ${mode === "live" ? "is-on" : ""}`} />
          <motion.div aria-hidden className="cr-scrim" style={{ opacity: scrimO }} />
          <motion.div aria-hidden className="cr-dusk" style={{ opacity: duskO }} />

          <motion.div className="cr-hero" style={{ opacity: heroO, y: heroY, visibility: heroVis }}>
            <span className="cr-chip">Hotel operating system · Pre-launch</span>
            <h1 className="cr-name">
              <i aria-hidden />
              Clavis
            </h1>
            <p className="cr-tagline">The key to running it all, intelligently.</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ClavisWaitlistButton href={CLAVIS_DEMO_HREF} />
              <SoundToggle />
            </div>
          </motion.div>
          <motion.div aria-hidden className="cr-hint mono-label" style={{ opacity: hintO }}>
            <span>Scroll · one night at Clavis Hotel</span>
          </motion.div>

          {/* For the eye only: the list after the stage reads the night out. */}
          <div ref={capsRef} aria-hidden className="cr-captions">
            {CAPTIONS.map((c) => (
              <CaptionBlock key={c.beat} p={p} c={c}>
                {c.beat === "room" && (
                  <div className="cr-card">
                    <HousekeepingCard active={atRoom && !still} reduced={false} />
                  </div>
                )}
              </CaptionBlock>
            ))}
            <div className="cr-caption cr-guide" data-on={guide || undefined}>
              <p className="cr-log">{GUIDE.log}</p>
              <div className="cr-cap">
                <h2 className="cr-title">{GUIDE.title}</h2>
                <p className="cr-sub">{GUIDE.sub}</p>
                <div className="cr-card">
                  <AssistantCard active={guide && !still} reduced={false} />
                </div>
              </div>
            </div>
          </div>

          {/* The morning, then (the last stop) the owner's brief in its place: a hand-over on its own clock (clavis.css). */}
          <div className="cr-morning" data-brief={brief || undefined}>
            <motion.div aria-hidden className="cr-close cr-end" style={{ opacity: closeO, y: closeY, visibility: closeVis }}>
              <p className="cr-log">{FINALE.log}</p>
              <h2 className="cr-title">{FINALE.title}</h2>
              <Systems />
            </motion.div>
          </div>
          <div aria-hidden className="cr-close cr-brief" data-on={brief || undefined}>
            <p className="cr-log">{BRIEFING.log}</p>
            <h2 className="cr-title">{BRIEFING.title}</h2>
            <p className="cr-sub">{BRIEFING.sub}</p>
            <div className="cr-card">
              <OwnerBrief only="desk" active={brief && !still} reduced={false} />
            </div>
          </div>
          <motion.div aria-hidden className="cr-foot" style={{ opacity: footO }} />
          {/* A fling's light, over the words too (the pause stays above it). */}
          <div ref={flashRef} aria-hidden className="cr-flash" />

          {/* Where the night is: a dot a stop, the one under way pulsing until its scene lands. Then, if the visitor
              rests on it, a hint that the scroll goes on. For the eye only, like the captions. */}
          <div aria-hidden className="cr-dots" data-playing={playing || undefined}>
            {STOPS.map((_, i) => (
              <i key={i} data-s={i < stopAt ? "past" : i === stopAt ? "now" : undefined} />
            ))}
          </div>
          {/* The way out, at any stop (the owner, 2026-12-01): straight to 01, focus with it. */}
          <button
            type="button"
            className="cr-skip mono-label"
            aria-label="Skip the night: go to what Clavis runs"
            onClick={() => {
              const next = document.getElementById("modules");
              if (!next) return;
              scrollToY(next.getBoundingClientRect().top + window.scrollY, { immediate: true });
              const h = next.querySelector<HTMLElement>("h2");
              if (h) {
                h.tabIndex = -1;
                h.focus({ preventScroll: true });
              }
            }}
          >
            <span className="cr-skip-long">Skip the night</span>
            <span className="cr-skip-short">Skip</span>
            <span aria-hidden>↓</span>
          </button>
          <p aria-hidden className="cr-next mono-label" data-on={(!playing && stopAt > 0 && heroIn) || undefined}>
            {stopAt === LAST ? "Scroll on" : "Scroll for next"} <span>↓</span>
          </p>

          <button type="button" className={`cr-pause ${still ? "is-on" : ""}`} aria-pressed={still} aria-label="Pause the hotel's own motion" title={still ? "Play" : "Pause"} onClick={() => setStill((v) => !v)}>
            <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden>
              {still ? <path d="M1.5 1l9.5 6-9.5 6z" fill="currentColor" /> : <path d="M1.5 1h3v12h-3zM7.5 1h3v12h-3z" fill="currentColor" />}
            </svg>
          </button>

          <p className="cr-note mono-label">
            <span className="cr-note-long">Illustrative hotel · Clavis screens from the app</span>
            <span className="cr-note-short">Illustrative hotel</span>
          </p>
        </div>
      </div>
      <ol className="cr-night sr-only">
        {WORDS.map((c) => (
          <li key={c.log}>
            {c.log}.{c.title ? ` ${c.title}` : ""}
            {c.sub ? ` ${c.sub}` : ""}
          </li>
        ))}
        <li>
          {FINALE.log}. One system for the whole hotel: {SYSTEMS.map((s) => (s.tag ? `${s.name} (${s.tag})` : s.name)).join(", ")}.
        </li>
        <li>
          {BRIEFING.log}. {BRIEFING.title} {BRIEFING.sub} Clavis Assistant comes with the pilot.
        </li>
      </ol>
    </Plate>
  );
}
