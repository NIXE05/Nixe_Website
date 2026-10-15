"use client";

import { motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Button } from "@/components/Button";
import { Plate } from "@/components/Plate";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import {
  CoreDrawing,
  HERO_H1_STYLE,
  HERO_HEADLINE,
  HERO_LEDE,
  HERO_NOTES,
  SystemDrawing,
} from "@/components/sections/HeroSchematic";
import type { HeroScene } from "@/components/three/HeroScene";
import { GAP_TIGHT, LAYER_ITEMS, LAYER_NAMES } from "@/components/three/model";
import { requestIntent } from "@/lib/intent";
import { whenIntroHandsOver } from "@/lib/intro";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Pinned progress over which the copy recedes. */
const COPY_OUT = [0.22, 0.38] as const;

/**
 * What the scroll-linked layers rest at when the hero does not pin. Explicit
 * values, never `undefined`: dropping a motion value from `style` leaves its
 * last inline value behind. Under reduced motion the track is one screen
 * tall from first paint, so the progress reads 1 before the hero knows it is
 * static, and the copy was left at opacity 0, which blanked the hero.
 */
const AT_REST = { opacity: 1, scale: 1, y: 0 };

/** The pinned run's chapters, read off the drawing's own scale bar. */
const PHASES = [
  { at: 0, label: "Drawing" },
  { at: 0.12, label: "System" },
  { at: 0.3, label: "Assembly" },
  { at: 0.66, label: "Core" },
] as const;

function ScreenCorner({ pos, show }: { pos: "tl" | "tr" | "bl" | "br"; show: boolean }) {
  const d = {
    tl: "M1 11L1 1L11 1",
    tr: "M1 1L11 1L11 11",
    br: "M11 1L11 11L1 11",
    bl: "M11 11L1 11L1 1",
  }[pos];
  const cls = {
    tl: "top-6 left-5 md:left-9",
    tr: "top-6 right-5 md:right-9",
    bl: "bottom-6 left-5 md:left-9",
    br: "bottom-6 right-5 md:right-9",
  }[pos];
  return (
    <motion.svg
      className={`absolute pointer-events-none z-10 ${cls}`}
      width="18"
      height="18"
      viewBox="0 0 13 13"
      fill="none"
      style={{ color: "var(--schem-2)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: show ? 1 : 0 }}
      transition={{ duration: 0.6, delay: 0.9 }}
      aria-hidden="true"
    >
      <path d={d} stroke="currentColor" strokeWidth="1.2" />
    </motion.svg>
  );
}

/**
 * The hero is THE SYSTEM the headline names: an intelligent system with its
 * trust engineered in, built in WebGL (components/three/). Security at the
 * base, intelligence inside a trust boundary that stops threats, product on
 * top, and the NIXE X at the core.
 *
 * It pins for a run of scroll and the drawing becomes the system:
 *   entrance   the camera pulls back out of the X the cold open dived into,
 *              while the edges draw outward from the core
 *   0 → .2     the faces fill, from the ground up
 *   .2 → .6    the layers come apart and name themselves
 *   .6 → 1     the camera dives through the layers to the core, the copy
 *              recedes, and the pin hands over to the Work plate
 *
 * three.js is imported in an effect, so it never blocks first paint. Until it
 * draws, first paint is the X (CoreDrawing) exactly where the scene starts.
 * Without WebGL, under reduced motion, or if loading fails, the hero is the
 * system's luminous drawing (SystemDrawing) and does not pin.
 */
export function Hero() {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HeroScene | null>(null);

  const [time, setTime] = useState({ blr: "", mkm: "" });
  /** The cold open has handed over (or there was none). */
  const [ready, setReady] = useState(false);
  /** boot: the drawing shows. live: the canvas shows. static: no 3D at all. */
  const [phase, setPhase] = useState<"boot" | "live" | "static">("boot");
  /** Which drawing stands in while the scene is not live. */
  const [fallback, setFallback] = useState<"core" | "system">("core");
  const [lite, setLite] = useState(false);
  const [chapter, setChapter] = useState(0);
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;
  const liveAt = useRef(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });
  // The copy recedes as the assembly opens and its bill of materials takes
  // the column (at 1440 × 900 the two cannot share it), and is gone before
  // the camera dives.
  const copyOpacity = useTransform(scrollYProgress, [COPY_OUT[0], COPY_OUT[1]], [1, 0]);
  const copyScale = useTransform(scrollYProgress, [COPY_OUT[0], COPY_OUT[1] + 0.06], [1, 0.95]);
  const copyY = useTransform(scrollYProgress, [COPY_OUT[0], COPY_OUT[1] + 0.06], [0, -30]);
  const railOpacity = useTransform(scrollYProgress, [0.62, 0.8], [1, 0]);
  const gauge = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const [copyGone, setCopyGone] = useState(false);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    let c = 0;
    PHASES.forEach((ph, i) => p >= ph.at && (c = i));
    setChapter((prev) => (prev === c ? prev : c));
    // Gone once it has faded to nothing (~3%), so hiding it never pops.
    const gone = p > COPY_OUT[1] - 0.005;
    setCopyGone((prev) => (prev === gone ? prev : gone));
  });

  useEffect(() => whenIntroHandsOver(() => setReady(true)), []);

  // Load the scene. Reads the motion preference here, after mount, so the
  // server render and the first client render agree.
  useEffect(() => {
    const stage = stageRef.current;
    const host = hostRef.current;
    const track = trackRef.current;
    const overlay = overlayRef.current;
    if (!stage || !host || !track || !overlay) return;

    const isLite = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    setLite(isLite);
    const goStatic = () => {
      setPhase("static");
      setFallback("system");
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      goStatic();
      return;
    }
    // three.js needs WebGL2. Ask before downloading it.
    try {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) {
        goStatic();
        return;
      }
      probe.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      goStatic();
      return;
    }

    let cancelled = false;
    let handle: HeroScene | null = null;
    import("@/components/three/HeroScene")
      .then(({ createHeroScene }) =>
        createHeroScene({
          stage,
          host,
          track,
          overlay,
          lite: isLite,
          onFirstFrame: () => {
            if (cancelled) return;
            liveAt.current = performance.now();
            setPhase("live");
          },
          onLost: () => !cancelled && goStatic(),
        }),
      )
      .then((h) => {
        if (cancelled) {
          h.dispose();
          return;
        }
        handle = h;
        sceneRef.current = h;
      })
      .catch(() => {
        if (!cancelled) goStatic();
      });
    return () => {
      cancelled = true;
      handle?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // If the scene has not drawn a while after the hand-over, show the whole
  // system as a drawing rather than an X on its own.
  useEffect(() => {
    if (!ready || phase !== "boot") return;
    const t = window.setTimeout(() => setFallback("system"), 2600);
    return () => window.clearTimeout(t);
  }, [ready, phase]);

  // The entrance: once the cold open has handed over AND the scene is live.
  // If the canvas has only just appeared, let it settle in first.
  useEffect(() => {
    if (!ready || phase !== "live") return;
    const wait = Math.max(0, 320 - (performance.now() - liveAt.current));
    const t = window.setTimeout(() => {
      sceneRef.current?.begin(fallbackRef.current === "system" ? "late" : "full");
    }, wait);
    return () => window.clearTimeout(t);
  }, [ready, phase]);

  useEffect(() => {
    const clock = (timeZone: string) =>
      new Date().toLocaleString("en-CA", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone,
      });
    const update = () => setTime({ blr: clock("Asia/Kolkata"), mkm: clock("America/Toronto") });
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  const clock = `Bangalore ${time.blr || "··:··"} · Markham ${time.mkm || "··:··"}`;
  const isStatic = phase === "static";
  const pinned = !isStatic;

  return (
    <Plate id="hero" tone="night" pinned={pinned} bare className={`hero-plate ${isStatic ? "is-static" : ""}`}>
      <div ref={trackRef} className="hero-track">
        <div ref={stageRef} className="hero-stage">
          <div className="hero-focus">
            {/* The drawing: what shows until (or instead of) the system. */}
            <div className={`hero-drawing ${phase === "live" ? "is-under" : ""}`} aria-hidden>
              <CoreDrawing className={fallback === "core" ? "is-on" : ""} />
              {fallback === "system" && <SystemDrawing lite={lite} />}
            </div>

            {/* The system. */}
            <div ref={hostRef} className={`hero-canvas ${phase === "live" ? "is-on" : ""}`} aria-hidden />

            {/* Keeps the copy legible over the scene; goes with it. */}
            <motion.div className="hero-veil" aria-hidden style={pinned ? { opacity: copyOpacity } : AT_REST} />

            {/* Labels the scene projects from 3D, and the lens it moves. */}
            <div ref={overlayRef} className="hero-overlay" aria-hidden>
              {/* The layers name themselves: a bill of materials in the copy's
                  column, each line led out to its platform. */}
              {LAYER_NAMES.map((name, i) => (
                <div key={name} className="hl hl-layer" data-anchor={`layer${i}`} data-show="layer" data-layer={i}>
                  <span className="hl-dot" />
                </div>
              ))}
              {LAYER_NAMES.map((name, i) => (
                <div key={name} className="hl-bom" data-bom={i}>
                  <div className="hl-card">
                    <div className="hl-kicker">
                      <span className="hl-idx">{`0${i + 1}`}</span>
                      <span className="hl-name" data-hl-name>
                        {name}
                      </span>
                    </div>
                    {i === 0 && <div className="hl-sub">· The foundation</div>}
                    <ul>
                      {LAYER_ITEMS[i].map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <span className="hl-lead" data-hl-lead />
                  <span className="hl-tick" />
                  <span className="hl-head" data-hl-head />
                </div>
              ))}
              <div className="hl hl-note hl-note-strong is-left" data-anchor="dome" data-show="rest">
                <span className="hl-dot" />
                <span className="hl-text">Trust boundary · model tier</span>
              </div>
              {HERO_NOTES.map((n) => (
                <div key={n.anchor} className="hl hl-note" data-anchor={n.anchor} data-show="lens">
                  <span className="hl-dot" />
                  <span className="hl-text">{n.text}</span>
                </div>
              ))}
              <div className="hl hl-dim" data-anchor="gap" data-show="dim">
                <span className="hl-text">
                  Pitch <span data-hl-gap>{GAP_TIGHT.toFixed(2)}</span>
                </span>
              </div>
              <div className="hl hl-dim" data-anchor="width" data-show="dim">
                <span className="hl-text">6.00</span>
              </div>
              <div className="hl hl-impact" data-hl="impact">
                <span className="hl-dot" />
                <span className="hl-text">Prompt injection → blocked</span>
              </div>
              <div className="hero-lens" data-hl="lens">
                <svg className="hero-lens-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                  <circle cx="50" cy="50" r="49.5" vectorEffect="non-scaling-stroke" />
                </svg>
                <span className="hero-lens-tick t" />
                <span className="hero-lens-tick r" />
                <span className="hero-lens-tick b" />
                <span className="hero-lens-tick l" />
                <span className="hero-lens-read">
                  <span data-hl-read>X 0000 · Y 0000</span>
                  <br />
                  <span style={{ opacity: 0.6 }}>X-ray · the system</span>
                </span>
              </div>
            </div>

            <ScreenCorner pos="tl" show={ready} />
            <ScreenCorner pos="tr" show={ready} />
            <ScreenCorner pos="bl" show={ready} />
            <ScreenCorner pos="br" show={ready} />

            {/* Coordinate readouts, tucked under the nav (not on phones,
                where the nav's buttons sit on the same line) */}
            <motion.div
              className="absolute z-10 hidden md:flex w-full items-center justify-between px-6 md:px-10 pointer-events-none"
              style={{ top: "26px" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: ready ? 1 : 0 }}
              transition={{ duration: 0.6, delay: 1.1 }}
            >
              <span className="mono-label" style={{ color: "var(--schem-2)", fontSize: "0.54rem" }}>
                43.8561° N · 79.2673° W
              </span>
              <span className="mono-label" style={{ color: "var(--schem-2)", fontSize: "0.54rem" }}>
                REF: NXE-001 · REV 2.0
              </span>
            </motion.div>

            {/* The copy */}
            <motion.div
              className={`hero-copy ${pinned && copyGone ? "is-gone" : ""}`}
              style={pinned ? { opacity: copyOpacity, scale: copyScale, y: copyY } : AT_REST}
            >
              <div className="hero-copy-inner">
                <DraftHeadline
                  as="h1"
                  lines={HERO_HEADLINE}
                  lh={0.92}
                  className="uppercase hero-h1"
                  style={{ ...HERO_H1_STYLE, color: "var(--tone-fg)" }}
                  active={ready}
                  amount={0.05}
                  xray={false}
                />

                <motion.p
                  className="hero-lede mt-7 md:mt-9 max-w-[40ch] leading-relaxed"
                  style={{ color: "var(--tone-fg-2)" }}
                  initial={{ opacity: 0, y: 12 }}
                  animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  transition={{ duration: 0.8, delay: 0.9, ease: EASE }}
                >
                  {HERO_LEDE}
                </motion.p>

                <motion.div
                  className="hero-actions mt-8 md:mt-11 flex flex-wrap items-center gap-3"
                  initial={{ opacity: 0, y: 12 }}
                  animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  transition={{ duration: 0.8, delay: 1.05, ease: EASE }}
                >
                  <Button href="#contact" onClick={() => requestIntent("consultation")}>
                    Request a Consultation
                  </Button>
                  <Button href="#work" variant="outline">
                    View Work
                  </Button>
                </motion.div>
              </div>
            </motion.div>

            {/* The pinned run's scale bar */}
            {pinned && (
              <motion.div
                className="hero-gauge"
                aria-hidden
                initial={{ opacity: 0 }}
                animate={{ opacity: ready ? 1 : 0 }}
                transition={{ duration: 0.7, delay: 1.4 }}
              >
                <span className="hero-gauge-label">
                  {String(chapter + 1).padStart(2, "0")} · {PHASES[chapter].label}
                </span>
                <span className="hero-gauge-bar">
                  {PHASES.map((ph) => (
                    <span key={ph.label} className="hero-gauge-tick" style={{ top: `${ph.at * 100}%` } as CSSProperties} />
                  ))}
                  <motion.span className="hero-gauge-fill" style={{ scaleY: gauge }} />
                </span>
              </motion.div>
            )}

            {/* Base rail */}
            <motion.div className="hero-rail" style={pinned ? { opacity: railOpacity } : AT_REST}>
              <motion.div
                className="max-w-[1440px] mx-auto"
                initial={{ opacity: 0 }}
                animate={{ opacity: ready ? 1 : 0 }}
                transition={{ duration: 0.7, delay: 1.2 }}
              >
                <div
                  className="flex flex-col-reverse gap-3 pt-5 md:flex-row md:items-center md:justify-between"
                  style={{ borderTop: "1px solid var(--tone-line)" }}
                >
                  <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
                    {clock}
                  </span>

                  <div className="flex items-center gap-6">
                    <span className="mono-label hidden sm:inline" style={{ color: "var(--tone-fg-3)" }}>
                      Cybersecurity · AI · Applications
                    </span>
                    <span aria-hidden className="hero-hint">
                      <span className="hero-key">X</span>
                      <span className="mono-label">Hold X to see how it&apos;s built</span>
                    </span>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </Plate>
  );
}
