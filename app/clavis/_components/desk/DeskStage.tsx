"use client";

import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent } from "react";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate, PlateInner } from "@/components/Plate";
import { readTheme } from "@/lib/theme";
import { isXray, onXray } from "@/lib/xray";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { OPEN_EVENT, introPlaying } from "../intro/gate";
import type { DeskScene } from "./DeskScene";
import { play } from "./sound";
import { SoundToggle } from "./SoundToggle";
import { BEATS, CAPTIONS, CUES, type Caption } from "./story";

/* ─────────────────────────────────────────────────────────────
   THE NIGHT DESK: Clavis's world. A pinned stage over a long scroll
   track; the scene (DeskScene.ts, three.js, loaded on demand) is a
   hotel's front desk at night, and the scroll walks through it: the
   ink on each old habit lifts off as light and lands as its Clavis
   screen (ink.ts).
   The lamp comes on when the intro opens (intro/ClavisIntro.tsx), or
   on arrival if there is no intro.

   After the intro the lamp clicks on in the camera's face and the
   camera pulls back to the desk; the title waits for it to settle.

   Captions come in two hands: the old way, written in the
   receptionist's hand (Caveat), and the Clavis way in the page's
   type. Sounds follow the story (sound.ts), off until the visitor
   turns them on. Nothing re-renders on scroll.
   ───────────────────────────────────────────────────────────── */

/* The whole system, as the owner lists it. WhatsApp guest messaging is
   being built and AI is not wired yet, so both say "next". */
const SYSTEMS: { name: string; next?: boolean }[] = [
  { name: "PMS" },
  { name: "Mobile app" },
  { name: "WhatsApp", next: true },
  { name: "Inventory" },
  { name: "AI", next: true },
];

function useWindow(p: MotionValue<number>, a: number, b: number, fade = 0.012) {
  return useTransform(p, [a, a + fade, b - fade, b], [0, 1, 1, 0]);
}

function CaptionBlock({ p, c }: { p: MotionValue<number>; c: Caption }) {
  const [a, b] = BEATS[c.beat];
  const oldO = useWindow(p, a - 0.004, a + 0.052);
  const newO = useWindow(p, a + 0.05, b - 0.006);
  const y = useTransform(newO, [0, 1], [24, 0]);
  const blur = useTransform(newO, [0, 1], ["blur(8px)", "blur(0px)"]);
  return (
    <>
      <motion.p className="dk-old" style={{ opacity: oldO }}>
        {c.old}
      </motion.p>
      <motion.div className="dk-cap" style={{ opacity: newO, y, filter: blur }}>
        <h2 className="dk-title">{c.title}</h2>
        <p className="dk-sub">{c.sub}</p>
      </motion.div>
    </>
  );
}

function Fallback() {
  return (
    <Plate id="desk" tone="night" className="overflow-hidden">
      <PlateInner>
        <span className="dk-chip">Hotel operating system · Pre-launch</span>
        <h1 className="dk-name mt-6">
          <i aria-hidden />
          Clavis
        </h1>
        <p className="dk-tagline">The key to running it all, intelligently.</p>
        <div className="mt-8">
          <ClavisWaitlistButton>Request Early Access</ClavisWaitlistButton>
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
          {CAPTIONS.map((c) => (
            <li key={c.title} className="pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
              <p className="dk-old-static">{c.old}</p>
              <div className="dk-list-title">{c.title}</div>
              <p className="mt-2" style={{ color: "var(--tone-fg-2)", fontSize: "0.98rem", lineHeight: 1.55 }}>
                {c.sub}
              </p>
            </li>
          ))}
        </ol>
      </PlateInner>
    </Plate>
  );
}

export function DeskStage() {
  const reduced = useReducedMotionSafe();
  const [mode, setMode] = useState<"pending" | "live" | "static">("pending");
  const trackRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DeskScene | null>(null);
  const lastP = useRef(0);
  // The title waits for the opening shot, when there is one.
  const [heroIn, setHeroIn] = useState(true);

  const { scrollYProgress: p } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const heroO = useTransform(p, [0, 0.035, 0.058], [1, 1, 0]);
  const heroY = useTransform(p, [0, 0.058], [0, -50]);
  const hintO = useTransform(p, [0, 0.015], [1, 0]);
  const closeO = useTransform(p, [BEATS.close[0] + 0.01, BEATS.close[0] + 0.04], [0, 1]);
  const closeY = useTransform(closeO, [0, 1], [26, 0]);

  useMotionValueEvent(p, "change", (v) => {
    const s = sceneRef.current;
    s?.setProgress(v);
    // Cues fire when the scroll crosses them going forward.
    const prev = lastP.current;
    if (v > prev) {
      for (const c of CUES) {
        if (prev < c.at && v >= c.at) {
          if (c.act === "slam") {
            // The thud lands with the stamp, a beat after it starts down.
            s?.slam();
            window.setTimeout(() => play(c.cue), 150);
          } else play(c.cue);
          if (c.act === "ring") s?.ring();
          if (c.act === "sway") s?.sway();
        }
      }
    }
    lastP.current = v;
  });

  useEffect(() => {
    if (reduced) return setMode("static");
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
    let handle: DeskScene | null = null;
    const lite = window.matchMedia("(max-width: 767px)").matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    const css = getComputedStyle(host);
    const handFamily = css.getPropertyValue("--font-hand").trim() || "cursive";
    const brandFamily = css.getPropertyValue("--font-jakarta").trim() || "system-ui, sans-serif";
    const timers: number[] = [];
    // The lamp: switched on by the intro (with the opening shot), or on arrival if there is none.
    const waiting = introPlaying();
    let opened = !waiting;
    setHeroIn(!waiting);
    const switchOn = (h: DeskScene, cinematic: boolean) => {
      h.lampOn(!cinematic && window.scrollY > 40, cinematic);
      timers.push(window.setTimeout(() => play("click"), cinematic ? 420 : 0));
    };
    const onOpen = () => {
      if (opened) return;
      opened = true;
      // Whatever happens to the scene, the title comes back.
      timers.push(window.setTimeout(() => !cancelled && setHeroIn(true), 4200));
      if (sceneRef.current) switchOn(sceneRef.current, true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    // If the intro is cleared without opening (its failsafe), open anyway.
    if (waiting) timers.push(window.setTimeout(onOpen, 16500));

    Promise.all([
      document.fonts.load(`700 40px ${handFamily}`).catch(() => null),
      document.fonts.load(`800 120px ${brandFamily}`).catch(() => null),
      import("./DeskScene"),
    ])
      .then(([, , { createDeskScene }]) =>
        createDeskScene({
          host,
          theme: readTheme(),
          lite,
          hand: handFamily,
          brand: brandFamily,
          opening: waiting,
          onFirstFrame: () => !cancelled && setMode("live"),
          onOpened: () => !cancelled && setHeroIn(true),
          onLost: () => !cancelled && setMode("static"),
        }),
      )
      .then((h) => {
        if (cancelled) return h.dispose();
        handle = h;
        sceneRef.current = h;
        h.setXray(isXray());
        h.setProgress(p.get());
        lastP.current = p.get();
        if (opened && waiting) switchOn(h, true);
        else if (!waiting) {
          // Arriving without the intro: the lamp still clicks on, a beat after the page.
          timers.push(window.setTimeout(() => !cancelled && switchOn(h, false), 350));
        }
      })
      .catch(() => !cancelled && setMode("static"));
    const offX = onXray((on) => sceneRef.current?.setXray(on));
    return () => {
      cancelled = true;
      offX();
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener(OPEN_EVENT, onOpen);
      handle?.dispose();
      sceneRef.current = null;
    };
  }, [reduced, p]);

  // Ring the bell: it's on the desk, so it answers a click.
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const s = sceneRef.current;
    const host = hostRef.current;
    if (!s || !host) return;
    const r = host.getBoundingClientRect();
    if (s.pick(e.clientX - r.left, e.clientY - r.top) === "bell") {
      s.ring();
      play("ding");
    }
  };

  if (mode === "static") return <Fallback />;

  return (
    <Plate id="desk" tone="night" bare pinned>
      <div ref={trackRef} className="dk-track">
        <div className="dk-stage" data-xray-skip data-hero={heroIn ? "in" : "wait"} onClick={onClick}>
          <div ref={hostRef} aria-hidden className={`dk-canvas ${mode === "live" ? "is-on" : ""}`} />

          <motion.div className="dk-hero" style={{ opacity: heroO, y: heroY }}>
            <span className="dk-chip">Hotel operating system · Pre-launch</span>
            <h1 className="dk-name">
              <i aria-hidden />
              Clavis
            </h1>
            <p className="dk-tagline">The key to running it all, intelligently.</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ClavisWaitlistButton>Request Early Access</ClavisWaitlistButton>
              <SoundToggle />
            </div>
            <p className="dk-psst" aria-hidden>
              psst, ring the bell <span>↘</span>
            </p>
          </motion.div>
          <motion.div aria-hidden className="dk-hint mono-label" style={{ opacity: hintO }}>
            <span>Scroll · one night at the front desk</span>
          </motion.div>

          <div className="dk-captions">
            {CAPTIONS.map((c) => (
              <CaptionBlock key={c.beat} p={p} c={c} />
            ))}
          </div>

          <motion.div className="dk-close" style={{ opacity: closeO, y: closeY }}>
            <h2 className="dk-title">Not another tool.</h2>
            <p className="dk-sub">One system for the whole hotel.</p>
            <ul className="dk-systems m-0 list-none p-0">
              {SYSTEMS.map((s) => (
                <li key={s.name}>
                  {s.name}
                  {s.next && <em> · next</em>}
                </li>
              ))}
            </ul>
          </motion.div>

          <div aria-hidden className="dk-note mono-label">
            Illustrative desk and old PMS · Clavis screens from the app
          </div>
        </div>
      </div>
      <ol className="sr-only">
        {CAPTIONS.map((c) => (
          <li key={c.beat}>
            {c.old} {c.title} {c.sub}
          </li>
        ))}
        <li>
          Not another tool. One system for the whole hotel:{" "}
          {SYSTEMS.map((s) => (s.next ? `${s.name} (next)` : s.name)).join(", ")}.
        </li>
      </ol>
    </Plate>
  );
}
