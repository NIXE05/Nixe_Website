"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/Button";
import { HeroField } from "@/components/HeroField";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { Lens } from "@/components/schematic/Lens";
import {
  HERO_H1_STYLE,
  HERO_HEADLINE,
  HERO_LEDE,
  HeroSchematic,
} from "@/components/sections/HeroSchematic";
import { whenIntroHandsOver } from "@/lib/intro";
import { requestIntent } from "@/lib/intent";

const EASE = [0.22, 1, 0.36, 1] as const;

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
      style={{ color: "var(--tone-fg-4)" }}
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
 * The hero is two things in the same place: the finished surface, and under
 * it the drawing it was built from (HeroSchematic). The lens shows the drawing
 * wherever it goes, and the drawing holds one thing the surface never shows:
 * the architecture the headline is talking about.
 *
 * On a first visit the cold open hands over to this section: nothing here
 * starts until `whenIntroHandsOver` fires, and `.hero-focus` is what the
 * aperture brings into focus.
 */
export function Hero() {
  const [time, setTime] = useState({ blr: "", mkm: "" });
  const [ready, setReady] = useState(false);
  const [lensOn, setLensOn] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  // The hero recedes as the Work plate rises over it.
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const contentOpacity = useTransform(scrollYProgress, [0.15, 0.8], [1, 0]);
  // The lattice lags the page, so it sits behind the headline rather than
  // travelling with it.
  const fieldY = useTransform(scrollYProgress, [0, 1], [0, 60]);

  useEffect(() => whenIntroHandsOver(() => setReady(true)), []);

  // The lens arrives once the headline has been plotted, not before: the
  // first thing to read is the claim, the second is what is under it.
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setLensOn(true), 1900);
    return () => window.clearTimeout(t);
  }, [ready]);

  useEffect(() => {
    const clock = (timeZone: string) =>
      new Date().toLocaleString("en-CA", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone,
      });
    const update = () =>
      setTime({ blr: clock("Asia/Kolkata"), mkm: clock("America/Toronto") });
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  const clock = `Bangalore ${time.blr || "··:··"} · Markham ${time.mkm || "··:··"}`;

  return (
    <section
      ref={sectionRef}
      id="hero"
      data-tone="paper"
      className="plate plate-paper relative h-dvh min-h-[620px] overflow-hidden"
    >
      <div className="hero-focus absolute inset-0 flex flex-col">
        <motion.div className="absolute inset-0" style={{ y: fieldY }}>
          <HeroField />
        </motion.div>

        {/* The clearing: the lattice dims behind the headline so type stays crisp */}
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(64% 52% at 30% 52%, #FAFAF7 0%, rgba(250,250,247,0.82) 46%, rgba(250,250,247,0) 76%)",
          }}
        />

        <ScreenCorner pos="tl" show={ready} />
        <ScreenCorner pos="tr" show={ready} />
        <ScreenCorner pos="bl" show={ready} />
        <ScreenCorner pos="br" show={ready} />

        {/* Coordinate readouts, tucked under the nav */}
        <motion.div
          className="absolute z-10 flex w-full items-center justify-between px-6 md:px-10 pointer-events-none"
          style={{ top: "26px" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: ready ? 1 : 0 }}
          transition={{ duration: 0.6, delay: 1.1 }}
        >
          <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.54rem" }}>
            43.8561° N · 79.2673° W
          </span>
          <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.54rem" }}>
            REF: NXE-001 · REV 2.0
          </span>
        </motion.div>

        {/* Centre stage. HeroSchematic mirrors this block; keep them in step. */}
        <motion.div
          className="relative z-10 flex flex-1 items-center px-6 md:px-10"
          style={{ y: contentY, opacity: contentOpacity }}
        >
          <div className="w-full max-w-[1440px] mx-auto">
            <DraftHeadline
              as="h1"
              lines={HERO_HEADLINE}
              lh={0.92}
              className="uppercase"
              style={{ ...HERO_H1_STYLE, color: "var(--tone-fg)" }}
              active={ready}
              amount={0.05}
              xray={false}
            />

            <motion.p
              className="mt-9 max-w-[42ch] leading-relaxed"
              style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}
              initial={{ opacity: 0, y: 12 }}
              animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              transition={{ duration: 0.8, delay: 0.9, ease: EASE }}
            >
              {HERO_LEDE}
            </motion.p>

            <motion.div
              className="mt-11 flex flex-wrap items-center gap-3"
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

        {/* Base rail */}
        <motion.div
          className="relative z-10 px-6 md:px-10 pb-7 md:pb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: ready ? 1 : 0 }}
          transition={{ duration: 0.7, delay: 1.2 }}
        >
          <div className="max-w-[1440px] mx-auto">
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
                <span
                  aria-hidden
                  className="hidden md:flex items-center gap-2"
                  style={{ color: "var(--tone-fg-4)" }}
                >
                  <span className="mono-label" style={{ fontSize: "0.54rem" }}>
                    {lensOn ? "MOVE TO INSPECT" : "SCROLL"}
                  </span>
                  <span className="block w-6 h-px" style={{ background: "currentColor" }} />
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <Lens
        active={lensOn}
        radius={170}
        wander={{ x: [0.6, 0.84], y: [0.26, 0.7] }}
        label="Schematic · the system"
      >
        <HeroSchematic contentY={contentY} contentOpacity={contentOpacity} clock={clock} />
      </Lens>
    </section>
  );
}
