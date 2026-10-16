"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/Button";
import { PlateInner } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { Lens } from "@/components/schematic/Lens";
import { WaitlistButton } from "@/components/WaitlistButton";

import { AppIcon, Chip } from "./AppIcon";
import { HEADLINE, LEDE, META, RELEASE, SCREENS, STATUS } from "./content";
import { HeroCourt } from "./court/HeroCourt";
import { PhoneShot, STAGE } from "./Phone";
import { PhoneSchematic } from "./PhoneSchematic";

const EASE = [0.22, 1, 0.36, 1] as const;

/** A drafting corner, as the homepage hero carries at its frame. */
function Corner({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) {
  const d = { tl: "M1 11L1 1L11 1", tr: "M1 1L11 1L11 11", br: "M11 1L11 11L1 11", bl: "M11 11L1 11L1 1" }[pos];
  const at = {
    tl: "top-[92px] left-5 md:left-9",
    tr: "top-[92px] right-5 md:right-9",
    bl: "bottom-6 left-5 md:left-9",
    br: "bottom-6 right-5 md:right-9",
  }[pos];
  return (
    <motion.svg
      aria-hidden
      className={`pointer-events-none absolute z-10 ${at}`}
      width="18"
      height="18"
      viewBox="0 0 13 13"
      fill="none"
      style={{ color: "var(--schem-2)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, delay: 0.9 }}
    >
      <path d={d} stroke="currentColor" strokeWidth="1.2" />
    </motion.svg>
  );
}

/**
 * The hero, on Courtsy's night: deep court. Three layers, as everywhere on
 * the site, the drawing and the finished thing in one place:
 *
 *   the court   a badminton court plotted in luminous line as the page opens
 *               (court/heroCourt.ts), the ground the product stands on
 *   the app     the real home screen, lit like a screen in the dark
 *   the lens    the drawing the home screen was built from (PhoneSchematic),
 *               wherever the loupe goes
 *
 * The phone stage is half of a LAYOUT CONTRACT with PhoneSchematic. Change
 * its paddings or the phone's width in STAGE (Phone.tsx), never here, or the
 * drawing slides off the screen it describes.
 */
export function CourtsyHero() {
  const [lensOn, setLensOn] = useState(false);
  const [radius, setRadius] = useState(150);
  const [touch, setTouch] = useState(false);
  const phoneRef = useRef<HTMLDivElement>(null);

  // The lens arrives once the headline has been plotted and the court is
  // down (court/heroDrawing.ts, HERO_PLOT_S): first the claim, then the
  // ground, then what is under the screen.
  useEffect(() => {
    const t = window.setTimeout(() => setLensOn(true), 2600);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 767px)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => {
      setRadius(narrow.matches ? 112 : 150);
      setTouch(!fine.matches);
    };
    update();
    narrow.addEventListener("change", update);
    fine.addEventListener("change", update);
    return () => {
      narrow.removeEventListener("change", update);
      fine.removeEventListener("change", update);
    };
  }, []);

  return (
    <section
      id="top"
      data-tone="night"
      // A full screen of night on every display, its content held in the
      // middle of it: a tall monitor gets more court, not a strip of the next
      // plate under a short hero.
      className="plate plate-night courtsy-hero relative flex flex-col justify-center"
      style={{ paddingTop: "clamp(124px, 16vh, 176px)", paddingBottom: "clamp(64px, 9vh, 104px)" }}
    >
      <div aria-hidden className="courtsy-hero-atmos" />
      <HeroCourt phoneRef={phoneRef} />
      <div aria-hidden className="courtsy-hero-veil" />

      <Corner pos="tl" />
      <Corner pos="tr" />
      <Corner pos="bl" />
      <Corner pos="br" />

      {/* The ground's title, set by the frame's corner as a figure is titled
          on a sheet. Only where the court runs behind both columns; stacked,
          it is a strip behind the device. Sources: court/spec.ts (BWF Law 1)
          and AddMatchView.swift (badminton is the sport every match starts on). */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute right-9 top-[116px] z-10 hidden text-right xl:block"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 2.4 }}
      >
        <div className="mono-label" style={{ color: "var(--schem)", fontSize: "0.54rem" }}>
          Badminton · BWF Law 1
        </div>
        <div className="mono-label mt-1.5" style={{ color: "var(--tone-fg-3)", fontSize: "0.54rem" }}>
          13.40 × 6.10 m · the app&apos;s default sport
        </div>
      </motion.div>

      <PlateInner className="relative z-10 w-full">
        {/* Side by side from lg: a tablet held sideways (1024 to 1279) gets
            the court, the claim and the app in its first screen, as a laptop
            does. Stacked below that. */}
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2 lg:gap-10 xl:gap-12">
          {/* The claim */}
          <div>
            <motion.div
              className="mb-9 flex items-center gap-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE }}
            >
              <AppIcon size={52} />
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap">
                <Chip live>{STATUS}</Chip>
                <Chip>{RELEASE}</Chip>
              </div>
            </motion.div>

            <DraftHeadline
              as="h1"
              lines={HEADLINE}
              lh={0.92}
              delay={0.1}
              // Sized so the longer line fills its column without wrapping:
              // full width below lg, half the measure beside the phone above it
              // ("TABS SETTLED." is 6.84 em: 434 px in the 448 px column at 1024).
              className="courtsy-hero-h1 uppercase text-[length:clamp(2.3rem,11.4vw,5.7rem)] lg:text-[length:clamp(3.5rem,6.2vw,5.7rem)]"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontWeight: 800,
                letterSpacing: "-0.04em",
                color: "var(--tone-fg)",
              }}
            />

            <motion.p
              className="courtsy-hero-quiet mt-8 max-w-[46ch] leading-relaxed"
              style={{ fontSize: "1.08rem", color: "var(--tone-fg-2)" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.75, ease: EASE }}
            >
              {LEDE}
            </motion.p>

            <motion.div
              className="mt-10 flex flex-wrap items-center gap-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9, ease: EASE }}
            >
              <WaitlistButton variant="tone">Join the Waitlist</WaitlistButton>
              <Button href="#features" variant="outline">
                See features
              </Button>
            </motion.div>

            <motion.dl
              // Weighted to the two long values, so neither breaks on a "·"
              // in the half-width column at 1280; two to a row in the narrower
              // half-width column of a tablet held sideways.
              className="courtsy-hero-quiet relative mt-12 grid grid-cols-1 gap-6 pt-8 sm:grid-cols-[1.2fr_1.2fr_0.75fr] sm:gap-5 lg:grid-cols-2 xl:grid-cols-[1.2fr_1.2fr_0.75fr]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 1.1 }}
            >
              <motion.span
                aria-hidden
                className="absolute left-0 right-0 top-0 h-px origin-left"
                style={{ background: "var(--tone-line)" }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1.1, delay: 1.1, ease: [0.16, 1, 0.3, 1] }}
              />
              {META.map((m) => (
                <div key={m.label} className="flex flex-col gap-2">
                  <dt className="mono-label" style={{ color: "var(--schem)", fontSize: "0.58rem" }}>
                    {m.label}
                  </dt>
                  <dd className="m-0" style={{ fontSize: "0.95rem", color: "var(--tone-fg-2)" }}>
                    {m.value}
                  </dd>
                </div>
              ))}
            </motion.dl>
          </div>

          {/* The product, and its drawing */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.3, ease: EASE }}
          >
            {/* The stage. The lens's coordinate readout gets a ground of its
                own: on a narrow screen it lands on the capture. */}
            <div
              className="relative mx-auto w-full max-w-[640px] [&_.lens-readout]:bg-[var(--tone-bg)] [&_.lens-readout]:px-1.5 [&_.lens-readout]:py-1"
              style={{ paddingTop: STAGE.padTop, paddingBottom: STAGE.padBottom }}
            >
              <div ref={phoneRef} data-hero-phone className="relative mx-auto" style={{ width: STAGE.phoneW }}>
                <Dimension axis="h" label="9 : 19.5" delay={0.6} style={{ left: 0, right: 0, top: -30 }} />
                <PhoneShot
                  src={SCREENS[0].src}
                  alt={SCREENS[0].alt}
                  sizes="(max-width: 767px) 232px, 292px"
                  load="lcp"
                  ground="night"
                />
              </div>

              <Lens
                active={lensOn}
                radius={radius}
                wander={{ x: [0.24, 0.76], y: [0.12, 0.86] }}
                label="Anatomy · home screen"
              >
                <PhoneSchematic />
              </Lens>
            </div>

            <div
              aria-hidden
              className="mx-auto flex max-w-[640px] items-center justify-between"
              style={{ color: "var(--tone-fg-3)" }}
            >
              <span className="mono-label" style={{ fontSize: "0.54rem" }}>
                Fig. 01 · Home
              </span>
              <span className="mono-label flex items-center gap-2" style={{ fontSize: "0.54rem" }}>
                {touch ? "Tap to inspect" : "Move to inspect"}
                <span className="block h-px w-6" style={{ background: "currentColor" }} />
              </span>
            </div>
          </motion.div>
        </div>
      </PlateInner>
    </section>
  );
}
