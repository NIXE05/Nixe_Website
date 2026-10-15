"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";

import { Button } from "@/components/Button";
import { PlateInner } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { Lens } from "@/components/schematic/Lens";
import { WaitlistButton } from "@/components/WaitlistButton";

import { AppIcon, Chip } from "./AppIcon";
import { HEADLINE, LEDE, META, RELEASE, SCREENS, STATUS } from "./content";
import { PhoneShot, STAGE } from "./Phone";
import { PhoneSchematic } from "./PhoneSchematic";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The hero is the claim on the left and the product on the right, and the
 * product is two things in one place: the finished home screen, and under it
 * the drawing it was built from (PhoneSchematic). The lens shows the drawing
 * wherever it goes: every region outlined where it sits, with leader lines to
 * what feeds it.
 *
 * The stage below is half of a LAYOUT CONTRACT with PhoneSchematic. Change its
 * paddings or the phone's width in STAGE (Phone.tsx), never here, or the
 * drawing slides off the screen it describes.
 */
export function CourtsyHero() {
  const [lensOn, setLensOn] = useState(false);
  const [radius, setRadius] = useState(150);
  const [touch, setTouch] = useState(false);

  // The lens arrives once the headline has been plotted: first the claim, then
  // what is under it.
  useEffect(() => {
    const t = window.setTimeout(() => setLensOn(true), 1700);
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
      data-tone="paper"
      className="plate plate-paper relative overflow-hidden"
      style={{ paddingTop: "clamp(124px, 16vh, 176px)", paddingBottom: "clamp(56px, 8vh, 96px)" }}
    >
      <div aria-hidden className="blueprint-dot pointer-events-none absolute inset-0" style={{ opacity: 0.75 }} />

      <PlateInner className="relative z-10">
        <div className="grid grid-cols-1 items-center gap-14 xl:grid-cols-2 xl:gap-12">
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
              // full width below xl, half the measure beside the phone above it.
              className="uppercase text-[length:clamp(2.3rem,11.4vw,5.7rem)] xl:text-[length:clamp(4rem,6.2vw,5.7rem)]"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontWeight: 800,
                letterSpacing: "-0.04em",
                color: "var(--tone-fg)",
              }}
            />

            <motion.p
              className="mt-8 max-w-[46ch] leading-relaxed"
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
              // in the half-width column at 1280.
              className="relative mt-12 grid grid-cols-1 gap-6 pt-8 sm:grid-cols-[1.2fr_1.2fr_0.75fr] sm:gap-5"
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
                  <dt className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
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
            {/* The stage. The lens's coordinate readout gets a paper backing
                here: on a narrow screen it lands on the capture, not on paper. */}
            <div
              className="relative mx-auto w-full max-w-[640px] [&_.lens-readout]:bg-[var(--tone-bg)] [&_.lens-readout]:px-1.5 [&_.lens-readout]:py-1"
              style={{ paddingTop: STAGE.padTop, paddingBottom: STAGE.padBottom }}
            >
              <div className="relative mx-auto" style={{ width: STAGE.phoneW }}>
                <Dimension axis="h" label="9 : 19.5" delay={0.6} style={{ left: 0, right: 0, top: -30 }} />
                <PhoneShot
                  src={SCREENS[0].src}
                  alt={SCREENS[0].alt}
                  sizes="(max-width: 767px) 232px, 292px"
                  load="lcp"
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
              style={{ color: "var(--tone-fg-4)" }}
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
