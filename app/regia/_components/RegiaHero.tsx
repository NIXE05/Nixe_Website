"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/Button";
import { PlateInner } from "@/components/Plate";
import { BookingLedger, BookingLedgerDrawing } from "@/components/RegiaScreens";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { useLensFit } from "@/lib/useLensFit";

import { HeroLens } from "./HeroLens";
import { HeroMonth } from "./month/HeroMonth";
import {
  REGIA_HERO_CTAS,
  REGIA_HERO_GRID,
  REGIA_HERO_H1,
  REGIA_HERO_LEDE,
  REGIA_HERO_LH,
  REGIA_HERO_LINES,
  REGIA_HERO_PAD,
  REGIA_LEDGER_COL,
  REGIA_LEDGER_DIM,
  RegiaHeroSchematic,
} from "./RegiaHeroSchematic";

/**
 * The /regia hero, on Regia's own night: a warm dark lit in copper.
 *
 * The page's idea in one move. The headline is plotted (DraftHeadline), and
 * beside it the booking ledger is DRAFTED: its drawing (the same
 * BookingLedgerDrawing the lens shows, registered to it line for line) is
 * plotted left to right in luminous copper, the finished ledger inks in a
 * beat behind it, and the drawing lifts off. The ledger is the app in its
 * own dark mode (RegiaScreens, tone="dark"). Then the lens arrives and lets
 * you look back through the finished bill at the data model under it.
 *
 * The entrance is CSS (regia.css, `.rg-ledger-*`): transforms on sliders, a
 * clip-path on the drawing, all one-shot. Under reduced motion it is simply
 * the finished state.
 *
 * Every label here is a fact the page states: the sector and region are the
 * production facts below, the modules are the module list, the stack is the
 * stack. The client is never named.
 */

const DEMO_HREF = "/?intent=regia#contact";
const EASE = [0.22, 1, 0.36, 1] as const;
/** The lens arrives once the month is down and the ledger drafted and inked. */
const LENS_DELAY = 3900;

function StatusChip() {
  return (
    <span className="rg-chip mono-label inline-flex items-center gap-2 px-3 py-1.5">
      <span aria-hidden className="rg-chip-dot size-[5px] rounded-full shrink-0" />
      Live at its first venue
    </span>
  );
}

function Corner({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) {
  const d = { tl: "M1 11L1 1L11 1", tr: "M1 1L11 1L11 11", br: "M11 1L11 11L1 11", bl: "M11 11L1 11L1 1" }[pos];
  // At the viewport's own corners, clear of the nav's wordmark and button.
  const cls = {
    tl: "top-3 left-3 md:top-4 md:left-4",
    tr: "top-3 right-3 md:top-4 md:right-4",
    bl: "bottom-3 left-3 md:bottom-4 md:left-4",
    br: "bottom-3 right-3 md:bottom-4 md:right-4",
  }[pos];
  return (
    <svg className={`rg-corner absolute pointer-events-none z-10 ${cls}`} width="18" height="18" viewBox="0 0 13 13" fill="none" aria-hidden>
      <path d={d} stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/** Fine pointers on lg+ only, above the ledger's top-right: the floor
 *  under the ledger is the month's. On touch the lens wanders and a tap
 *  moves it. */
function InspectHint({ on }: { on: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="rg-inspect pointer-events-none absolute right-0 hidden items-center gap-2 pointer-fine:lg:flex"
      style={{ bottom: "calc(100% + 46px)", color: "var(--tone-fg-4)" }}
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

export function RegiaHero() {
  const stageRef = useRef<HTMLElement>(null);
  const ledgerRef = useRef<HTMLDivElement>(null);
  const [lensOn, setLensOn] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setLensOn(true), reduced ? 0 : LENS_DELAY);
    return () => window.clearTimeout(t);
  }, []);

  // The idle lens wanders the ledger and dips just past its foot, into the
  // month it stands on, whose drawing the lens carries too.
  const fit = useLensFit(stageRef, ledgerRef, lensOn, { inset: 0.2, below: 90 });

  return (
    <section
      ref={stageRef}
      data-tone="night"
      className="rg-hero plate plate-night relative flex min-h-[100svh] flex-col justify-center overflow-hidden"
      style={REGIA_HERO_PAD}
    >
      <div className="rg-hero-atmos" aria-hidden />
      {/* The month the booking sits in, drafted under the ledger. */}
      <HeroMonth stageRef={stageRef} ledgerRef={ledgerRef} />
      <Corner pos="tl" />
      <Corner pos="tr" />
      <Corner pos="bl" />
      <Corner pos="br" />

      {/* Readouts tucked under the nav (not on phones, where it is busy) */}
      <div className="rg-readout absolute z-10 hidden md:flex w-full items-center justify-between px-6 md:px-10 pointer-events-none" style={{ top: 104 }} aria-hidden>
        <span className="mono-label">Marriage halls · event venues</span>
        <span className="mono-label">Tamil Nadu, India</span>
      </div>

      {/* RegiaHeroSchematic mirrors this block; keep them in step. `w-full`
          because a flex item with auto margins sizes to its content, and the
          headline's explicit lines are narrower than the measure. */}
      <PlateInner className="relative z-10 w-full">
        <div className={REGIA_HERO_GRID}>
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
              lines={REGIA_HERO_LINES}
              lh={REGIA_HERO_LH}
              className="rg-hero-h1 mb-8 uppercase"
              style={{ ...REGIA_HERO_H1, color: "var(--tone-fg)" }}
              delay={0.1}
              amount={0.05}
              xray={false}
            />

            <motion.p
              className="max-w-[46ch] leading-relaxed mb-10"
              style={{ fontSize: "1.08rem", color: "var(--tone-fg-2)" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.75, ease: EASE }}
            >
              {REGIA_HERO_LEDE}
            </motion.p>

            <motion.div
              className="flex flex-wrap items-center gap-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9, ease: EASE }}
            >
              <Button href={DEMO_HREF}>{REGIA_HERO_CTAS[0]}</Button>
              <Button href="#hall" variant="outline">
                {REGIA_HERO_CTAS[1]}
              </Button>
            </motion.div>
          </div>

          <div className={REGIA_LEDGER_COL}>
            <div ref={ledgerRef} className="rg-ledger relative">
              <Dimension axis="h" label={REGIA_LEDGER_DIM} delay={2.5} style={{ left: 0, right: 0, top: -30 }} />
              {/* The drawing, plotted first; it lifts off once the ink is down. */}
              <div className="rg-ledger-draw" aria-hidden>
                <BookingLedgerDrawing />
              </div>
              {/* The ink: the finished ledger, wiped in behind the plotter. */}
              <div className="rg-ledger-ink">
                <div className="rg-ledger-in">
                  <BookingLedger tone="dark" animate={false} />
                </div>
              </div>
              <span className="rg-ledger-head" aria-hidden />
              <InspectHint on={lensOn} />
            </div>
          </div>
        </div>
      </PlateInner>

      {/* Base rail */}
      <div className="rg-hero-rail absolute left-0 right-0 bottom-0 z-10 px-6 md:px-10 pb-7 md:pb-8">
        <div
          className="max-w-[1440px] mx-auto flex flex-col-reverse gap-3 pt-5 md:flex-row md:items-center md:justify-between"
          style={{ borderTop: "1px solid var(--tone-line)" }}
        >
          <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
            Bookings · Billing · Expenses · Deposits · Reports
          </span>
          <span className="mono-label hidden sm:inline md:pr-[104px]" style={{ color: "var(--tone-fg-3)" }}>
            Vue 3 · Supabase · Postgres
          </span>
        </div>
      </div>

      <HeroLens active={lensOn} radius={fit.radius} wander={fit.wander} label="Beneath · the data model">
        <RegiaHeroSchematic month={<HeroMonth stageRef={stageRef} ledgerRef={ledgerRef} drawing />} />
      </HeroLens>
    </section>
  );
}
