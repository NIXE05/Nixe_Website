"use client";

import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { Plate, PlateInner } from "@/components/Plate";
import { readTheme } from "@/lib/theme";
import { isXray, onXray } from "@/lib/xray";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import type { FilmScene } from "./film/FilmScene";
import { SCREENS, START, span, type Screen } from "./film/script";
import { Bubble, Caption, TicketChip, WaHeader } from "./parts";

/* ─────────────────────────────────────────────────────────────
   THE FILM: the product, Apple-style. A pinned stage; a silver
   laptop in three.js (film/FilmScene.ts) whose lid opens as the film
   starts, whose screen powers on, and on which the real Clavis
   screens play one feature at a time, full frame, each scanning in
   behind an amber line while the camera takes a new angle. Captions
   of a few words; a phone for the WhatsApp scene (drawn, because the
   chatbot isn't in the app yet).

   Nothing re-renders on scroll: captions are motion values, the scene
   draws on demand. Without WebGL2, or under reduced motion, the screens
   are laid out as stills.
   ───────────────────────────────────────────────────────────── */

const F = 0.016;

function useSceneOpacity(p: MotionValue<number>, i: number) {
  const [a, b] = span(i);
  const N = SCREENS.length;
  const inputs = i === 0 ? [START * 0.72, START * 0.95, b - F, b + F] : i === N - 1 ? [a - F, a + F, 1] : [a - F, a + F, b - F, b + F];
  const outputs = i === 0 ? [0, 1, 1, 0] : i === N - 1 ? [0, 1, 1] : [0, 1, 1, 0];
  return useTransform(p, inputs, outputs);
}

function Title({ p, s, i }: { p: MotionValue<number>; s: Screen; i: number }) {
  const o = useSceneOpacity(p, i);
  const y = useTransform(o, [0, 1], [26, 0]);
  const blur = useTransform(o, [0, 1], ["blur(8px)", "blur(0px)"]);
  return (
    <motion.div className="fm-caption" style={{ opacity: o, y, filter: blur }}>
      <h2 className="fm-title">{s.title}</h2>
      <p className="fm-sub">{s.sub}</p>
    </motion.div>
  );
}

function Chapter({ p, s, i }: { p: MotionValue<number>; s: Screen; i: number }) {
  const o = useSceneOpacity(p, i);
  const op = useTransform(o, [0, 1], [0.38, 1]);
  const w = useTransform(o, [0, 1], [0.15, 1]);
  return (
    <li className="fm-chapter">
      <motion.span style={{ opacity: op }}>{s.label}</motion.span>
      <motion.i aria-hidden style={{ scaleX: w }} />
    </li>
  );
}

function Phone({ p }: { p: MotionValue<number> }) {
  const i = SCREENS.findIndex((s) => s.phone);
  const [a, b] = span(i);
  const o = useTransform(p, [a, a + 0.03, b - 0.03, b], [0, 1, 1, 0]);
  const x = useTransform(o, [0, 1], [120, 0]);
  const r = useTransform(o, [0, 1], [10, -5]);
  return (
    <motion.div className="fm-phone" style={{ opacity: o, x, rotate: r }} aria-hidden>
      <div className="fm-phone-body">
        <WaHeader />
        <div className="flex flex-1 flex-col gap-2.5 px-3 py-3.5" style={{ background: "#E9E2D8" }}>
          <Bubble side="in" time="07:58">
            Hi! What time is breakfast?
          </Bubble>
          <Bubble side="out" time="07:58">
            Good morning! 7 to 10:30 in the restaurant, ground floor. ☕
          </Bubble>
          <TicketChip done>Answered automatically</TicketChip>
          <Bubble side="in" time="08:02">
            Could we get two extra towels in 304?
          </Bubble>
          <Bubble side="out" time="08:02">
            On its way. Housekeeping has it as ticket #418.
          </Bubble>
          <TicketChip>Ticket #418 · Housekeeping</TicketChip>
        </div>
      </div>
    </motion.div>
  );
}

function StaticFilm() {
  return (
    <Plate id="film" tone="night" className="overflow-hidden">
      <PlateInner>
        <div className="grid grid-cols-1 gap-16 md:grid-cols-2">
          {SCREENS.filter((s) => !s.keep).map((s) => (
            <figure key={s.key} className="m-0">
              <div className="overflow-hidden" style={{ borderRadius: 12, background: "#F2F1EE" }}>
                <Image src={s.tex} alt={`The Clavis ${s.label.toLowerCase()} screen.`} width={1600} height={1000} sizes="(min-width: 768px) 46vw, 92vw" className="block h-auto w-full" />
              </div>
              <h2 className="fm-title mt-6" style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)", textAlign: "left" }}>
                {s.title}
              </h2>
              <p className="fm-sub" style={{ textAlign: "left", marginLeft: 0 }}>
                {s.sub}
              </p>
            </figure>
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

export function ClavisFilm() {
  const reduced = useReducedMotionSafe();
  const [mode, setMode] = useState<"pending" | "live" | "static">("pending");
  const track = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<FilmScene | null>(null);
  const { scrollYProgress: p } = useScroll({ target: track, offset: ["start start", "end end"] });
  const introO = useTransform(p, [0, 0.012, START * 0.5, START * 0.7], [0, 1, 1, 0]);

  useMotionValueEvent(p, "change", (v) => sceneRef.current?.setProgress(v));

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
    let handle: FilmScene | null = null;
    const lite = window.matchMedia("(max-width: 767px)").matches;
    // Build the scene when the film is close, not with the page: the hotel
    // has the GPU to itself until then.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        import("./film/FilmScene")
          .then(({ createFilmScene }) =>
            createFilmScene({
              host,
              theme: readTheme(),
              lite,
              onFirstFrame: () => !cancelled && setMode("live"),
              onLost: () => !cancelled && setMode("static"),
            }),
          )
          .then((h) => {
            if (cancelled) return h.dispose();
            handle = h;
            sceneRef.current = h;
            h.setXray(isXray());
            h.setProgress(p.get());
          })
          .catch(() => !cancelled && setMode("static"));
      },
      { rootMargin: "120% 0px" },
    );
    if (track.current) io.observe(track.current);
    const offX = onXray((on) => sceneRef.current?.setXray(on));
    return () => {
      cancelled = true;
      io.disconnect();
      offX();
      handle?.dispose();
      sceneRef.current = null;
    };
  }, [reduced, p]);

  if (mode === "static") return <StaticFilm />;

  return (
    <Plate id="film" tone="night" bare pinned>
      <div ref={track} className="fm-track" style={{ height: `${SCREENS.length * 90 + 90}vh` }}>
        <div className="fm-stage" data-xray-skip>
          <div ref={hostRef} aria-hidden className={`fm-canvas ${mode === "live" ? "is-on" : ""}`} />

          <motion.div className="fm-intro" style={{ opacity: introO }}>
            <span className="mono-label">The product</span>
            <h2 className="fm-title">Everything. One screen.</h2>
          </motion.div>
          <div className="fm-captions">
            {SCREENS.map((s, i) => (
              <Title key={s.key} p={p} s={s} i={i} />
            ))}
          </div>

          <Phone p={p} />

          <ol className="fm-chapters m-0 list-none p-0" aria-hidden>
            {SCREENS.map((s, i) => (
              <Chapter key={s.key} p={p} s={s} i={i} />
            ))}
          </ol>
          <div className="fm-note">
            <Caption kind="app">Clavis Test Hotel · the chat on the phone is illustrative</Caption>
          </div>
        </div>
      </div>
      <ol className="sr-only">
        {SCREENS.map((s) => (
          <li key={s.key}>
            {s.title} {s.sub}
          </li>
        ))}
      </ol>
    </Plate>
  );
}
