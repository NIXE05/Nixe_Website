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

/** Pinned progress over which the headline un-drafts (ink back to outline,
 *  then the guides retract). */
const UNDRAFT = [0.22, 0.38] as const;
/** Pinned progress over which the lede and the buttons step down and go. */
const COPY_OUT = [0.22, 0.3] as const;

/**
 * What the scroll-linked layers rest at when the hero does not pin. Explicit
 * values, never `undefined`: dropping a motion value from `style` leaves its
 * last inline value behind. Under reduced motion the track is one screen
 * tall from first paint, so the progress reads 1 before the hero knows it is
 * static, and the copy was left at opacity 0, which blanked the hero.
 */
const AT_REST = { opacity: 1, y: 0 };

/** The pinned run's chapters, read off the drawing's own scale bar. */
const PHASES = [
  { at: 0, label: "Drawing" },
  { at: 0.12, label: "System" },
  { at: 0.3, label: "Assembly" },
  { at: 0.66, label: "Core" },
] as const;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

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

/** A note on the system: a dot at its anchor, a leader, and its name. The
 *  scene places the text clear of the other notes and draws the leader. */
function Note({ anchor, show, text, xr, className = "" }: { anchor: string; show: string; text: string; xr?: boolean; className?: string }) {
  return (
    <div className={`hl hl-note ${className}`} data-anchor={anchor} data-show={show} data-xr={xr ? "1" : undefined}>
      <span className="hl-dot" />
      <span className="hl-leg" data-hl-leg />
      <span className="hl-text" data-hl-text>
        {text}
      </span>
    </div>
  );
}

/** A callout at a point on the trust boundary, read out clear of it. */
function Callout({ name, text }: { name: string; text: string }) {
  return (
    <div className={`hl-call hl-${name}`} data-hl={name}>
      <span className="hl-dot" />
      <span className="hl-leg" data-hl-leg />
      <span className="hl-text" data-hl-text>
        {text}
      </span>
    </div>
  );
}

type Undraft = {
  lines: { ink: HTMLElement; outline: HTMLElement; scan: HTMLElement }[];
  guides: HTMLElement | null;
  on: boolean;
};

/**
 * The hero is THE SYSTEM the headline names: an intelligent system with its
 * trust engineered in, built in WebGL (components/three/). Security at the
 * base, intelligence inside a trust boundary that stops threats, product on
 * top, and the NIXE X at the core.
 *
 * It pins for a run of scroll and the drawing becomes the system:
 *   entrance   the camera pulls back out of the X the cold open dived into,
 *              while the edges draw outward from the core
 *   0 → .2     the faces fill, from the ground up: lit, solid, running
 *   .2 → .6    the headline un-drafts back into its drawing, and the layers
 *              come apart and name themselves
 *   .6 → 1     the camera dives through the layers to the core; the X lights
 *              and is drafted again round itself, as the site opened; its
 *              node flares and the pin hands over to the Work plate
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
  const copyRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HeroScene | null>(null);
  const undraftRef = useRef<Undraft | null>(null);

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

  const isStatic = phase === "static";
  const pinned = !isStatic;
  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });
  // The lede and buttons step down and go as the assembly opens; the
  // headline does not fade, it un-drafts (below). The veil that keeps the
  // copy legible goes with the copy.
  const copyOpacity = useTransform(scrollYProgress, [COPY_OUT[0], COPY_OUT[1]], [1, 0]);
  const copyY = useTransform(scrollYProgress, [COPY_OUT[0], COPY_OUT[1]], [0, 12]);
  const veilOpacity = useTransform(scrollYProgress, [UNDRAFT[0], UNDRAFT[1]], [1, 0]);
  const railOpacity = useTransform(scrollYProgress, [0.62, 0.8], [1, 0]);
  const gauge = useTransform(scrollYProgress, [0, 1], [0, 1]);
  // The stage's foot settles into the floor's one colour as the pin ends, so 01's horizon continues from a uniform
  // edge (the floor's ring otherwise passes the bottom corners lighter: app/styles/hero.css .hero-foot).
  const footOpacity = useTransform(scrollYProgress, [0.82, 0.97], [0, 1]);
  const [copyGone, setCopyGone] = useState(false);

  /**
   * The headline un-drafts as the system's own drawing takes the stage: line
   * by line from the last, a plotter head lifts the ink back off to the
   * outline, the outline fades, then the guides it was plotted on retract.
   * DraftHeadline's drawn-in state is its resting CSS; this only overrides
   * it inline while `u` > 0 (with !important on the head, whose resting
   * state is held by an animation), so at 0 everything is exactly as
   * drafted and scrolling back re-inks it.
   */
  const applyUndraft = (p: number) => {
    const root = copyRef.current;
    if (!root) return;
    if (!undraftRef.current) {
      const h1 = root.querySelector<HTMLElement>(".draft");
      if (!h1) return;
      const lines = Array.from(h1.querySelectorAll<HTMLElement>(":scope > .draft-line")).map((l) => ({
        ink: l.querySelector<HTMLElement>(".draft-ink")!,
        outline: l.querySelector<HTMLElement>(".draft-outline")!,
        scan: l.querySelector<HTMLElement>(".draft-scan")!,
      }));
      if (lines.some((l) => !l.ink || !l.outline || !l.scan)) return;
      undraftRef.current = { lines, guides: h1.querySelector<HTMLElement>(":scope > .draft-guides"), on: false };
    }
    const st = undraftRef.current;
    const u = pinnedRef.current ? clamp01((p - UNDRAFT[0]) / (UNDRAFT[1] - UNDRAFT[0])) : 0;
    if (u <= 0) {
      if (!st.on) return;
      st.on = false;
      // Hand back to the drafted CSS without replaying its transitions (a
      // jump back to the top would otherwise re-ink the headline from
      // wherever it was): set the drafted state inline first, with no
      // transition, and drop the inline styles once that has applied.
      for (const { ink, outline, scan } of st.lines) {
        ink.style.clipPath = "inset(-0.3em -0.15em -0.3em -0.1em)";
        outline.style.opacity = "0";
        scan.style.setProperty("opacity", "0", "important");
      }
      if (st.guides) {
        st.guides.style.opacity = "0";
        st.guides.style.transform = "scaleX(1)";
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (st.on) return;
          for (const { ink, outline, scan } of st.lines) {
            for (const el of [ink, outline]) {
              el.style.removeProperty("clip-path");
              el.style.removeProperty("opacity");
              el.style.removeProperty("transition");
            }
            scan.style.removeProperty("transform");
            scan.style.removeProperty("opacity");
          }
          if (st.guides) {
            st.guides.style.removeProperty("transform");
            st.guides.style.removeProperty("opacity");
            st.guides.style.removeProperty("transition");
          }
        }),
      );
      return;
    }
    st.on = true;
    const n = st.lines.length;
    st.lines.forEach(({ ink, outline, scan }, i) => {
      const l = clamp01(u * 2.2 - (n - 1 - i) * 0.35);
      const k = clamp01(l / 0.7);
      ink.style.transition = "none";
      // Right inset from -0.15em (all ink) to 100% + 0.1em (none: the clip
      // closes on its own left inset, or the glyphs' glow leaks through).
      ink.style.clipPath = `inset(-0.3em calc(${(k * 100).toFixed(2)}% + ${(k * 0.25 - 0.15).toFixed(3)}em) -0.3em -0.1em)`;
      outline.style.transition = "none";
      outline.style.clipPath = "inset(-0.3em -0.15em -0.3em -0.1em)";
      outline.style.opacity = (k > 0 ? 1 - clamp01((l - 0.62) / 0.38) : 0).toFixed(3);
      scan.style.setProperty("transform", `translateX(${(-k * 100).toFixed(2)}%)`, "important");
      scan.style.setProperty("opacity", k > 0.01 && k < 0.99 ? "1" : "0", "important");
    });
    if (st.guides) {
      st.guides.style.transition = "none";
      st.guides.style.opacity = (clamp01(u * 5) * (1 - clamp01((u - 0.8) / 0.2))).toFixed(3);
      st.guides.style.transform = `scaleX(${(1 - clamp01((u - 0.74) / 0.26)).toFixed(4)})`;
    }
  };

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    let c = 0;
    PHASES.forEach((ph, i) => p >= ph.at && (c = i));
    setChapter((prev) => (prev === c ? prev : c));
    // Gone once it has faded to nothing, so hiding it never pops.
    const gone = p > COPY_OUT[1] - 0.004;
    setCopyGone((prev) => (prev === gone ? prev : gone));
    applyUndraft(p);
  });
  // A reload part-way down the pin starts there.
  useEffect(() => {
    applyUndraft(scrollYProgress.get());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, ready]);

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
          copy: copyRef.current,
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

            {/* The system. It draws its own X-ray (pure wireframe), so the
                site-wide X-ray restyling leaves it alone. */}
            <div ref={hostRef} className={`hero-canvas ${phase === "live" ? "is-on" : ""}`} data-xray-skip aria-hidden />

            {/* Keeps the copy legible over the scene; goes with it. */}
            <motion.div className="hero-veil" aria-hidden style={pinned ? { opacity: veilOpacity } : AT_REST} />
            {pinned && <motion.div className="hero-foot" aria-hidden style={{ opacity: footOpacity }} />}

            {/* Labels the scene projects from 3D, and the lens it moves. */}
            <div ref={overlayRef} className="hero-overlay" data-xray-skip aria-hidden>
              {/* The layers name themselves: a bill of materials in the copy's
                  column, each line led out to its platform (or, where the
                  column has no room, a tag beside each platform). */}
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
                    <div className="hl-tag-item">{LAYER_ITEMS[i][0]}</div>
                  </div>
                  <span className="hl-lead" data-hl-lead />
                  <span className="hl-tick" />
                  <span className="hl-head" data-hl-head />
                </div>
              ))}
              <Note anchor="dome" show="rest" text="Trust boundary · model tier" className="hl-note-strong is-left" />
              {HERO_NOTES.map((n) => (
                <Note key={n.anchor} anchor={n.anchor} show="lens" text={n.text} xr={n.xr} />
              ))}
              <div className="hl hl-dim" data-anchor="gap" data-show="dim">
                <span className="hl-text">
                  Pitch <span data-hl-gap>{GAP_TIGHT.toFixed(2)}</span>
                </span>
              </div>
              <div className="hl hl-dim" data-anchor="width" data-show="dim">
                <span className="hl-text">6.00</span>
              </div>
              <Callout name="impact" text="Prompt injection → blocked" />
              <Callout name="inspect" text="Input · inspected" />
              {/* The finale: the X drafted again round itself, in the cold
                  open's vocabulary (lib/mark.ts). */}
              <div className="hl hl-fin hl-fin-title" data-anchor="finTitle" data-show="fin" data-at="0.12">
                <span className="hl-text">NIXE · X</span>
              </div>
              <div className="hl hl-fin hl-fin-cap" data-anchor="finCap" data-show="fin" data-at="0.62">
                <span className="hl-text">Cap 100</span>
              </div>
              <div className="hl hl-fin hl-fin-stem" data-anchor="finStem" data-show="fin" data-at="0.78">
                <span className="hl-text">Stem 21</span>
              </div>
              <div className="hl hl-fin hl-fin-angle" data-anchor="finAngle" data-show="fin" data-at="0.88">
                <span className="hl-text">∠ 32.6°</span>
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
            <div ref={copyRef} className={`hero-copy ${pinned && copyGone ? "is-gone" : ""}`}>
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

                <motion.div className="hero-copy-out" style={pinned ? { opacity: copyOpacity, y: copyY } : AT_REST}>
                  <motion.p
                    className="hero-lede mt-7 md:mt-9 max-w-[40ch] leading-relaxed"
                    style={{ color: "var(--tone-fg-2)", textWrap: "pretty" }}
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
                </motion.div>
              </div>
            </div>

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

                  {/* md:pr clears the X-ray dock, which is fixed in this
                      corner on every page. Its "Hold X" invitation lives on
                      the dock; a second copy here collided with it.
                      "Security", not "Cybersecurity": at 768px the longer
                      word left 15px between this and the clock, and the two
                      read as one run. */}
                  <div className="flex items-center gap-6 md:pr-[104px]">
                    <span className="mono-label hidden sm:inline" style={{ color: "var(--tone-fg-3)" }}>
                      Websites · Products · Cybersecurity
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
