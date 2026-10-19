"use client";

import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate, PlateInner } from "@/components/Plate";
import { readTheme } from "@/lib/theme";
import { onXray, isXray } from "@/lib/xray";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import type { Anchors, HotelScene } from "./HotelScene";
import { BEATS, INTRO_MS, INTRO_TITLE_MS, clockAt, type Range } from "./timeline";

/* ─────────────────────────────────────────────────────────────
   THE HOTEL COMES ALIVE: the page's opening, Apple-style. A pinned
   stage over a long scroll track: "Clavis" huge, then a hotel drafts
   itself in amber and inks in (HotelScene.ts, three.js, loaded on
   demand), then lives one day, Room 304's, and the night audit puts
   its lights out. Captions are two to four words; the clock and the
   callouts follow the same timeline as the building (timeline.ts).

   Nothing re-renders on scroll: captions are motion values, the
   clock and the callouts are written straight to their nodes.
   Without WebGL2, or under reduced motion, the stage is a plain
   plate with the app's own drawing of its hotel and the captions as
   a list.
   ───────────────────────────────────────────────────────────── */

type Caption = { range: Range; title: string; sub: string };

const CAPTIONS: Caption[] = [
  { range: BEATS.wave, title: "Housekeeping, live.", sub: "Rooms turn from dirty to clean as the team works." },
  { range: BEATS.checkin, title: "Check-in. One scan.", sub: "The guest's ID fills the form, and Form C with it." },
  { range: BEATS.ticket, title: "Requests become tickets.", sub: "Towels for 304, asked on WhatsApp, closed in 7 minutes." },
  { range: BEATS.dinner, title: "Dinner, on the folio.", sub: "Ordered from the room's QR, posted to the bill." },
  { range: BEATS.audit, title: "The night closes itself.", sub: "Night audit at 01:01. Nobody stayed up for it." },
];

const SYSTEMS = ["PMS", "Mobile app", "WhatsApp", "Inventory", "AI"];

/** 0 → 1 → 1 → 0 across a beat, with short fades at its ends. */
function useBeat(p: MotionValue<number>, [a, b]: Range, fade = 0.025) {
  return useTransform(p, [a, a + fade, b - fade, b], [0, 1, 1, 0]);
}

function CaptionBlock({ p, c }: { p: MotionValue<number>; c: Caption }) {
  const o = useBeat(p, c.range);
  const y = useTransform(o, [0, 1], [28, 0]);
  return (
    <motion.div className="hs-caption" style={{ opacity: o, y }}>
      <h2 className="hs-title">{c.title}</h2>
      <p className="hs-sub">{c.sub}</p>
    </motion.div>
  );
}

function Callout({
  p,
  range,
  children,
}: {
  p: MotionValue<number>;
  range: Range;
  children: ReactNode;
}) {
  const o = useBeat(p, range, 0.02);
  const y = useTransform(o, [0, 1], [10, 0]);
  return (
    <motion.div className="hs-callout" style={{ opacity: o, y }}>
      {children}
    </motion.div>
  );
}

/** A callout's steps, each lit from its own point in the beat. */
function Step({ p, at, children, done }: { p: MotionValue<number>; at: number; children: ReactNode; done?: boolean }) {
  const o = useTransform(p, [at, at + 0.012], [0, 1]);
  const x = useTransform(o, [0, 1], [-8, 0]);
  return (
    <motion.div className={`hs-step ${done ? "is-done" : ""}`} style={{ opacity: o, x }}>
      {children}
    </motion.div>
  );
}

function Fallback() {
  return (
    <Plate id="hotel" tone="night" className="overflow-hidden">
      <PlateInner>
        <div className="mb-14 md:mb-20">
          <span className="hs-chip">Hospitality PMS · Pre-launch</span>
          <h1 className="hs-name mt-6">
            Clavis<span className="hs-dot">.</span>
          </h1>
          <p className="hs-tagline">The key to running it all, intelligently.</p>
          <div className="mt-8">
            <ClavisWaitlistButton>Request Early Access</ClavisWaitlistButton>
          </div>
        </div>
        <figure className="m-0">
          <div className="overflow-hidden" style={{ borderRadius: 14, background: "#F4F2EE" }}>
            <Image
              src="/apps/clavis/screens/hotel-drawing.png"
              alt="The Clavis dashboard's drawing of a hotel: two floors of rooms, each coloured by status (dirty, occupied, cleaning, clean)."
              width={1000}
              height={365}
              sizes="(min-width: 1440px) 1360px, 94vw"
              className="block h-auto w-full"
            />
          </div>
          <figcaption className="mono-label mt-3" style={{ color: "var(--tone-fg-3)", fontSize: "0.56rem" }}>
            From the app · the front desk&apos;s drawing of the hotel
          </figcaption>
        </figure>
        <ol className="m-0 mt-14 grid list-none grid-cols-1 gap-8 p-0 md:grid-cols-3">
          {CAPTIONS.map((c) => (
            <li key={c.title} className="pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
              <div className="hs-list-title">{c.title}</div>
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

export function HotelStage() {
  const reduced = useReducedMotionSafe();
  const [mode, setMode] = useState<"pending" | "live" | "static">("pending");
  const trackRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef<HotelScene | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const calloutsRef = useRef<HTMLDivElement>(null);
  const leaderRef = useRef<SVGLineElement>(null);
  const leaderDot = useRef<SVGCircleElement>(null);

  const { scrollYProgress: p } = useScroll({ target: trackRef, offset: ["start start", "end end"] });

  const titleO = useTransform(p, [0, 0.03, 0.055], [1, 1, 0]);
  const titleY = useTransform(p, [0, 0.055], [0, -60]);
  const hintO = useTransform(p, [0, 0.02], [1, 0]);
  const clockO = useTransform(p, [0.05, 0.08, 0.84, 0.88], [0, 1, 1, 0]);
  const closeO = useTransform(p, [BEATS.close[0] + 0.01, BEATS.close[0] + 0.04], [0, 1]);
  const closeY = useTransform(closeO, [0, 1], [30, 0]);
  const noteO = useTransform(p, [0.02, 0.05], [0, 1]);
  const leaderO = useTransform(
    p,
    [BEATS.checkin[0] + 0.02, BEATS.checkin[0] + 0.04, BEATS.audit[1] - 0.02, BEATS.audit[1]],
    [0, 0.85, 0.85, 0],
  );

  useMotionValueEvent(p, "change", (v) => {
    sceneRef.current?.setProgress(v);
    if (clockRef.current) clockRef.current.textContent = clockAt(v);
  });

  useEffect(() => {
    if (reduced) {
      setMode("static");
      return;
    }
    const host = hostRef.current;
    if (!host) return;
    try {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) {
        setMode("static");
        return;
      }
      probe.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      setMode("static");
      return;
    }
    let cancelled = false;
    let handle: HotelScene | null = null;
    const lite = window.matchMedia("(max-width: 767px)").matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    // Where the callouts sit (fixed on the stage): measured on resize, never per frame.
    let home = { x: 0, y: 0 };
    const measure = () => {
      const box = calloutsRef.current?.getBoundingClientRect();
      const stage = host.getBoundingClientRect();
      if (box) home = { x: box.left - stage.left, y: box.top - stage.top + 18 };
      if (box && host.clientWidth < 768) home = { x: box.left - stage.left + box.width / 2, y: box.top - stage.top };
    };
    const ro = new ResizeObserver(measure);
    ro.observe(host);

    // The opening plays by itself, once, when the page is opened at its top.
    // Any wheel, key, touch or click skips to its end; so does a page that
    // was opened further down (a deep link, a restored scroll).
    const stage = stageRef.current;
    const setIntro = (v: "wait" | "play" | "done") => stage && (stage.dataset.intro = v);
    let timers: number[] = [];
    const finish = () => {
      setIntro("done");
      sceneRef.current?.skipIntro();
      timers.forEach((t) => window.clearTimeout(t));
      timers = [];
      off();
    };
    const onInput = () => finish();
    const opts = { passive: true, capture: true } as const;
    const off = () => {
      window.removeEventListener("wheel", onInput, opts);
      window.removeEventListener("touchstart", onInput, opts);
      window.removeEventListener("keydown", onInput, opts);
      window.removeEventListener("pointerdown", onInput, opts);
    };
    const begin = () => {
      if (window.scrollY > 8 || stage?.dataset.intro === "done") return finish();
      setIntro("play");
      sceneRef.current?.playIntro();
      window.addEventListener("wheel", onInput, opts);
      window.addEventListener("touchstart", onInput, opts);
      window.addEventListener("keydown", onInput, opts);
      window.addEventListener("pointerdown", onInput, opts);
      timers.push(window.setTimeout(finish, INTRO_MS + 200));
    };
    // If the scene is slow to arrive, the title does not wait for it.
    timers.push(window.setTimeout(() => stage?.dataset.intro === "wait" && finish(), 2600));
    import("./HotelScene")
      .then(({ createHotelScene }) =>
        createHotelScene({
          host,
          theme: readTheme(),
          lite,
          font: getComputedStyle(document.body).fontFamily,
          onFirstFrame: () => {
            if (cancelled) return;
            setMode("live");
            begin();
          },
          onLost: () => !cancelled && setMode("static"),
          onProject: (a: Anchors) => {
            // The leader runs from the callouts' corner to the room, or to the
            // roof for the night audit.
            const at = p.get() >= BEATS.audit[0] ? a.roof : a.room;
            const l = leaderRef.current;
            if (l) {
              l.setAttribute("x1", String(home.x));
              l.setAttribute("y1", String(home.y));
              l.setAttribute("x2", String(at.x));
              l.setAttribute("y2", String(at.y));
            }
            leaderDot.current?.setAttribute("cx", String(at.x));
            leaderDot.current?.setAttribute("cy", String(at.y));
          },
        }),
      )
      .then((h) => {
        if (cancelled) return h.dispose();
        handle = h;
        sceneRef.current = h;
        h.setXray(isXray());
        h.setProgress(p.get());
        if (stage?.dataset.intro === "play") h.playIntro();
        if (stage?.dataset.intro === "done") h.skipIntro();
      })
      .catch(() => !cancelled && setMode("static"));
    const offX = onXray((on) => sceneRef.current?.setXray(on));
    return () => {
      cancelled = true;
      offX();
      off();
      timers.forEach((t) => window.clearTimeout(t));
      ro.disconnect();
      handle?.dispose();
      sceneRef.current = null;
    };
  }, [reduced, p]);

  if (mode === "static") return <Fallback />;

  return (
    <Plate id="hotel" tone="night" bare pinned>
      <div ref={trackRef} className="hs-track">
        <div ref={stageRef} className="hs-stage" data-xray-skip data-intro="wait" style={{ ["--intro-title" as string]: `${INTRO_TITLE_MS}ms` }}>
          <div aria-hidden className="hs-sky" />
          <div ref={hostRef} aria-hidden className={`hs-canvas ${mode === "live" ? "is-on" : ""}`} />

          {/* The title: what the page is, before the hotel draws itself */}
          <motion.div className="hs-hero" style={{ opacity: titleO, y: titleY }}>
            <div className="hs-hero-in">
            <span className="hs-chip">Hospitality PMS · Pre-launch</span>
            <h1 className="hs-name">
              Clavis<span className="hs-dot">.</span>
            </h1>
            <p className="hs-tagline">The key to running it all, intelligently.</p>
            <div className="hs-cta mt-8 flex flex-wrap items-center gap-3">
              <ClavisWaitlistButton>Request Early Access</ClavisWaitlistButton>
            </div>
            </div>
          </motion.div>
          {/* The opening's letterbox: closed while the film plays, open for the page */}
          <div aria-hidden className="hs-bars" />
          <motion.div aria-hidden className="hs-hint mono-label" style={{ opacity: hintO }}>
            Scroll · one day at the hotel
          </motion.div>

          <div className="hs-captions">
            {CAPTIONS.map((c) => (
              <CaptionBlock key={c.title} p={p} c={c} />
            ))}
          </div>

          <motion.div aria-hidden className="hs-clock" style={{ opacity: clockO }}>
            <span className="mono-label hs-clock-label">Grand Marina · one day</span>
            <span ref={clockRef} className="hs-clock-time">
              06:30
            </span>
          </motion.div>

          {/* Room 304's day, pinned to the room */}
          <svg aria-hidden className="hs-leader">
            <motion.g style={{ opacity: leaderO }}>
              <line ref={leaderRef} x1="0" y1="0" x2="0" y2="0" />
              <circle ref={leaderDot} cx="0" cy="0" r="4" />
            </motion.g>
          </svg>
          <div aria-hidden ref={calloutsRef} className="hs-callouts">
            <Callout p={p} range={[BEATS.checkin[0] + 0.02, BEATS.checkin[1]]}>
              <div className="hs-card-label">Room 304 · check-in</div>
              <Step p={p} at={BEATS.checkin[0] + 0.03}>Passport read · details filled</Step>
              <Step p={p} at={BEATS.checkin[0] + 0.055} done>
                Form C ready
              </Step>
            </Callout>
            <Callout p={p} range={[BEATS.ticket[0] + 0.01, BEATS.ticket[1]]}>
              <div className="hs-card-label">WhatsApp · Room 304</div>
              <Step p={p} at={BEATS.ticket[0] + 0.02}>&ldquo;Two extra towels, please?&rdquo;</Step>
              <Step p={p} at={BEATS.ticket[0] + 0.045}>Ticket #418 · Housekeeping</Step>
              <Step p={p} at={BEATS.ticket[0] + 0.075} done>
                Closed · 7 min
              </Step>
            </Callout>
            <Callout p={p} range={[BEATS.dinner[0] + 0.01, BEATS.dinner[1]]}>
              <div className="hs-card-label">Room QR · 20:00</div>
              <Step p={p} at={BEATS.dinner[0] + 0.02}>Masala dosa · Veg fried rice</Step>
              <Step p={p} at={BEATS.dinner[0] + 0.05}>Kitchen ticket raised</Step>
              <Step p={p} at={BEATS.dinner[0] + 0.075} done>
                ₹578 on the folio
              </Step>
            </Callout>
            <Callout p={p} range={[BEATS.audit[0] + 0.03, BEATS.audit[1]]}>
              <div className="hs-card-label">Night audit · 01:01</div>
              <Step p={p} at={BEATS.audit[0] + 0.04}>Folios posted · day closed</Step>
              <Step p={p} at={BEATS.audit[0] + 0.07} done>
                Morning numbers ready
              </Step>
            </Callout>
          </div>

          {/* The close: the five systems, one line */}
          <motion.div className="hs-close" style={{ opacity: closeO, y: closeY }}>
            <h2 className="hs-title">One system. The whole hotel.</h2>
            <ul className="hs-systems m-0 list-none p-0">
              {SYSTEMS.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </motion.div>

          <motion.div aria-hidden className="hs-note mono-label" style={{ opacity: noteO }}>
            Illustrative hotel · drawn in code
          </motion.div>
        </div>
      </div>
      {/* For assistive tech: the day, as text */}
      <ol className="sr-only">
        {CAPTIONS.map((c) => (
          <li key={c.title}>
            {c.title} {c.sub}
          </li>
        ))}
        <li>One system. The whole hotel: {SYSTEMS.join(", ")}.</li>
      </ol>
    </Plate>
  );
}
