"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Button } from "@/components/Button";
import { PlateInner } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { Lens } from "@/components/schematic/Lens";
import { useLensFit } from "@/lib/useLensFit";

import { Device } from "./Device";
import {
  HOME_UI,
  PICO_HERO,
  PICO_HERO_ASIDE,
  PICO_HERO_CHIP,
  PICO_HERO_H1,
  PICO_HERO_LEDE,
  PICO_HERO_LH,
  PICO_HERO_LINES,
  PICO_HERO_PAD,
  PicoHeroSchematic,
  WALLET_UI,
  type Box,
} from "./PicoHeroSchematic";

/**
 * The /pico hero, on Pico's night: true black, the drawing in teal light.
 *
 * Everything on the site exists twice, as a drawing and as the finished
 * system, and this is where Pico shows it: each phone is first DRAWN (its
 * outline plotted, then the regions of its interface dashed in where the
 * real screen has them, measured off the captures), and then EXPOSED, a scan
 * passing down the glass and leaving the real capture behind it. The
 * drawing lifts off; the lens can look back through the finished screen at
 * it, and at the one thing a screenshot cannot show: where the books live.
 *
 * The captures are untouched light-mode screenshots. Their frame is a black
 * bezel with a lit edge and a teal rim light (Device, pico.css).
 *
 * Sources: the copy and the lens drawing are PicoHeroSchematic's (it lists
 * its own); the interface regions are its HOME_UI / WALLET_UI. The caption
 * under the phones is CLAUDE.md's record of how the captures were taken.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
/** The lens arrives once the phones have been drawn and exposed. */
const LENS_DELAY = 2600;

type OpenShots = (set: "screens", at: number) => void;

/** The drawing over a phone before it is exposed. */
function Wire({ ui }: { ui: Box[] }) {
  return (
    <span className="pk-wire" aria-hidden>
      <svg className="pk-plot" viewBox="0 0 100 217.4" preserveAspectRatio="none">
        {/* The screen's own outline, plotted: a rounded rect at 13% / 6.2%. */}
        <rect x="0.5" y="0.5" width="99" height="216.4" rx="13" ry="13.5" pathLength={1} />
      </svg>
      {ui.map((b, i) => (
        <span
          key={i}
          className="pk-wire-box"
          style={
            {
              left: `${b.x}%`,
              top: `${b.y}%`,
              width: `${b.w}%`,
              height: `${b.h}%`,
              borderRadius: b.r ?? 10,
              "--i": i,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/** The capture, behind a slider that a scan line draws down the glass. */
const expose = (img: React.ReactNode) => (
  <>
    <span className="pk-expose">
      <span className="pk-expose-in">{img}</span>
    </span>
    <span className="pk-scan-track" aria-hidden>
      <span className="pk-scan" />
    </span>
  </>
);

/** Fine pointers only: on touch the lens wanders and a tap moves it. */
function InspectHint({ on }: { on: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute right-0 hidden items-center gap-2 pointer-fine:md:flex"
      style={{ top: "calc(100% + 22px)", color: "var(--tone-fg-4)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: on ? 1 : 0 }}
      transition={{ duration: 0.6 }}
    >
      <span className="mono-label" style={{ fontSize: "0.54rem" }}>
        Move to inspect
      </span>
      <span className="block h-px w-6" style={{ background: "currentColor" }} />
    </motion.span>
  );
}

function StatusChip() {
  return (
    <span className="pk-chip mono-label inline-flex items-center gap-2 px-3 py-1.5">
      <span aria-hidden className="pk-chip-dot size-[5px] shrink-0 rounded-full" />
      {PICO_HERO_CHIP}
    </span>
  );
}

export function PicoHero({ onOpen, betaHref, betaLabel }: { onOpen: OpenShots; betaHref: string; betaLabel: string }) {
  const stageRef = useRef<HTMLElement>(null);
  const phonesRef = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);
  const [lensOn, setLensOn] = useState(false);

  useEffect(() => {
    // One frame after mount, so the drawing's first state has painted and
    // the transitions run from it.
    const raf = requestAnimationFrame(() => setDrawn(true));
    const t = window.setTimeout(() => setLensOn(true), LENS_DELAY);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, []);

  // The idle lens wanders the phones, not the copy.
  const fit = useLensFit(stageRef, phonesRef, lensOn, { inset: 0.18 });

  return (
    <section
      ref={stageRef}
      data-tone="night"
      className={`plate plate-night pk-hero relative flex min-h-[100svh] flex-col justify-center overflow-hidden ${drawn ? "is-drawn" : ""}`}
      style={PICO_HERO_PAD}
    >
      <noscript
        dangerouslySetInnerHTML={{
          __html:
            "<style>.pk-hero .pk-expose,.pk-hero .pk-expose-in,.pk-hero .pk-guide{transform:none!important}.pk-hero .pk-wire,.pk-hero .pk-scan-track{display:none!important}</style>",
        }}
      />
      <div className="pk-hero-atmos" aria-hidden />

      {/* PicoHeroSchematic mirrors this block; keep them in step. `w-full`
          because a flex item with auto margins sizes to its content, and the
          headline's explicit lines are narrower than the measure. */}
      <PlateInner className={PICO_HERO.inner}>
        <div className={PICO_HERO.grid}>
          <div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE }}
              className="mb-8"
            >
              <StatusChip />
            </motion.div>

            <DraftHeadline
              as="h1"
              lines={PICO_HERO_LINES}
              lh={PICO_HERO_LH}
              className="pk-hero-h1 mb-8 uppercase"
              style={{ ...PICO_HERO_H1, color: "var(--tone-fg)" }}
              delay={0.1}
              amount={0.05}
              xray={false}
            />

            <motion.p
              className="mb-6 max-w-[48ch] leading-relaxed"
              style={{ fontSize: "1.08rem", color: "var(--tone-fg-2)" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.8, ease: EASE }}
            >
              {PICO_HERO_LEDE}
            </motion.p>

            <motion.p
              className="mb-10 max-w-[48ch] leading-relaxed"
              style={{ fontSize: "0.95rem", color: "var(--tone-fg-3)" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.88, ease: EASE }}
            >
              {PICO_HERO_ASIDE}
            </motion.p>

            <motion.div
              className="flex flex-wrap items-center gap-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.96, ease: EASE }}
            >
              <Button href={betaHref}>{betaLabel}</Button>
              <Button href="#holds" variant="outline">
                What it holds
              </Button>
            </motion.div>
          </div>

          <div ref={phonesRef} className={`${PICO_HERO.phones} pk-hero-phones`}>
            <div className={`${PICO_HERO.phoneA} pk-hero-phone`} style={{ "--t0": "0s" } as CSSProperties}>
              {/* Construction through the phone's edges, run out across the
                  sheet as it is drawn. */}
              <span className="pk-guide pk-guide-h" style={{ top: 0 }} aria-hidden />
              <span className="pk-guide pk-guide-h" style={{ bottom: 0 }} aria-hidden />
              <span className="pk-guide pk-guide-v" style={{ left: 0 }} aria-hidden />
              <span className="pk-guide pk-guide-v" style={{ right: 0 }} aria-hidden />
              <Dimension axis="h" label="9 : 19.5" delay={0.9} style={{ left: 0, right: 0, top: -30 }} />
              <Dimension
                axis="v"
                label="iPhone · iOS 26"
                delay={1.05}
                className="hidden md:block"
                style={{ top: 0, bottom: 0, left: -26 }}
              />
              <Device
                src="/apps/pico/screen-1.png"
                alt="Pico home screen"
                width="100%"
                sizes="(max-width: 640px) 68vw, 244px"
                priority
                lift={false}
                bezel={8}
                overlay={<Wire ui={HOME_UI} />}
                wrapImage={expose}
                onClick={() => onOpen("screens", 0)}
              />
              <span className="pk-hero-caption mono-label" aria-hidden>
                Simulator captures
                <br />
                iPhone 17 Pro · iOS 26.5
              </span>
            </div>
            <div className={`${PICO_HERO.phoneB} pk-hero-phone`} style={{ marginTop: PICO_HERO.drop, "--t0": "0.2s" } as CSSProperties}>
              <Device
                src="/apps/pico/screen-2.png"
                alt="Pico wallet screen"
                width="100%"
                sizes="(max-width: 640px) 46vw, 244px"
                lift={false}
                bezel={8}
                overlay={<Wire ui={WALLET_UI} />}
                wrapImage={expose}
                onClick={() => onOpen("screens", 1)}
              />
              <InspectHint on={lensOn} />
            </div>
          </div>
        </div>
      </PlateInner>

      <Lens active={lensOn} radius={fit.radius} wander={fit.wander} label="Cutaway · where it lives">
        <PicoHeroSchematic ctas={[betaLabel, "What it holds"]} />
      </Lens>
    </section>
  );
}
