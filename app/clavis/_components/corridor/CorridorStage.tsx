"use client";

import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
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
import { play } from "./sound";
import { SoundToggle } from "./SoundToggle";
import { BEATS, CAPTIONS, CUES, DOWN, FINALE as MORNING, UP, flareAt, type Caption } from "./story";

/* ─────────────────────────────────────────────────────────────
   ONE NIGHT AT THE GRAND MARINA: Clavis's world. A pinned stage over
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

   The overlay is drawn for the eye: screen readers read the night from
   the list after the stage, once. Reduced motion, no WebGL, or a GPU
   that drops the context mid-scroll all get the stills (Fallback).
   ───────────────────────────────────────────────────────────── */

/* The morning, and the whole system as the owner lists it. WhatsApp guest
   messaging is being built and AI is not wired yet, so both say "next". */
const FINALE = { log: "06:30 · Front desk · Morning", title: "One system. The whole hotel." };
const SYSTEMS: { name: string; next?: boolean }[] = [
  { name: "PMS" },
  { name: "Mobile app" },
  { name: "WhatsApp", next: true },
  { name: "Inventory" },
  { name: "AI", next: true },
];

/* Without JS there is no night to walk: the track folds to the title's one
   screen and the night is read from its list, shown as ordinary text. */
const NO_SCRIPT =
  '<style>[data-theme="clavis"] .cr-track{height:auto}[data-theme="clavis"] .cr-night{position:static;width:auto;height:auto;max-width:1440px;margin:0 auto;padding:48px 24px 96px;overflow:visible;clip:auto;clip-path:none;white-space:normal;font-size:1.05rem;line-height:1.6;color:var(--tone-fg-2)}[data-theme="clavis"] .cr-night li+li{margin-top:1.1rem}@media (min-width:768px){[data-theme="clavis"] .cr-night{padding-left:40px;padding-right:40px}}</style>';

/** Faded out is gone: out of hit-testing and the tab order, not only unseen. */
const shown = (o: number) => (o < 0.02 ? "hidden" : "visible");

function useWindow(p: MotionValue<number>, a: number, b: number, fade = 0.012) {
  return useTransform(p, [a, a + fade, b - fade, b], [0, 1, 1, 0]);
}

function CaptionBlock({ p, c }: { p: MotionValue<number>; c: Caption }) {
  const [a, b] = BEATS[c.beat];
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
          {s.next && <em> · next</em>}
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
          {CAPTIONS.filter((c) => c.title).map((c) => (
            <li key={c.beat} className="pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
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
  const lastP = useRef(0);
  // The title waits for the opening shot, when there is one.
  const [heroIn, setHeroIn] = useState(true);

  const { scrollYProgress: scroll } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  /* What the scene is showing: it follows the scroll with a little weight (CorridorScene's follow()), and
     the captions follow it rather than the scroll, so words and pictures never drift apart. Without a
     scene it is the scroll itself. */
  const p = useMotionValue(0);
  const heroO = useTransform(p, [0, 0.035, 0.058], [1, 1, 0]);
  // The caption side's shade lifts while the camera passes through a flare, or it greys half the light.
  // Its own layer's opacity: a variable on the stage would restyle everything under it on every frame.
  const scrimO = useTransform(p, (v) => 1 - Math.max(flareAt(v, UP.flare), flareAt(v, DOWN.flare)));
  const heroY = useTransform(p, [0, 0.058], [0, -50]);
  const heroVis = useTransform(heroO, shown);
  const hintO = useTransform(p, [0, 0.015], [1, 0]);
  const closeO = useTransform(p, [...MORNING.caption], [0, 1]);
  const closeY = useTransform(closeO, [0, 1], [26, 0]);
  const closeVis = useTransform(closeO, shown);

  useMotionValueEvent(scroll, "change", (v) => {
    const prev = lastP.current;
    lastP.current = v;
    // No scene, no story to follow: still loading, or the stills. The captions follow the scroll.
    const s = sceneRef.current;
    if (!s) return void p.set(v);
    s.setProgress(v);
    // Sounds fire when the scroll crosses them going forward. A jump (a
    // fling, a key, a link) plays only the last one it crossed, not a pile.
    if (v <= prev) return;
    const jump = v - prev > 0.03;
    let last: (typeof CUES)[number] | null = null;
    for (const c of CUES) {
      if (prev >= c.at || v < c.at) continue;
      if (!jump) play(c.cue);
      else if (!last || c.at > last.at) last = c;
    }
    if (last) play(last.cue);
  });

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
      timers.push(window.setTimeout(() => !cancelled && setHeroIn(true), 4600));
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
          h.setProgress(scroll.get());
          lastP.current = scroll.get();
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
            <span>Scroll · one night at the Grand Marina</span>
          </motion.div>

          {/* For the eye only: the list after the stage reads the night out. */}
          <div ref={capsRef} aria-hidden className="cr-captions">
            {CAPTIONS.map((c) => (
              <CaptionBlock key={c.beat} p={p} c={c} />
            ))}
          </div>

          <motion.div aria-hidden className="cr-close" style={{ opacity: closeO, y: closeY, visibility: closeVis }}>
            <p className="cr-log">{FINALE.log}</p>
            <h2 className="cr-title">{FINALE.title}</h2>
            <Systems />
          </motion.div>

          <p className="cr-note mono-label">
            <span className="cr-note-long">Illustrative hotel · Clavis screens from the app · WhatsApp chat drawn (next)</span>
            <span className="cr-note-short">Illustrative · WhatsApp drawn (next)</span>
          </p>
        </div>
      </div>
      <ol className="cr-night sr-only">
        {CAPTIONS.map((c) => (
          <li key={c.beat}>
            {c.log}.{c.title ? ` ${c.title}` : ""}
            {c.sub ? ` ${c.sub}` : ""}
          </li>
        ))}
        <li>
          {FINALE.log}. One system for the whole hotel: {SYSTEMS.map((s) => (s.next ? `${s.name} (next)` : s.name)).join(", ")}.
        </li>
      </ol>
    </Plate>
  );
}
