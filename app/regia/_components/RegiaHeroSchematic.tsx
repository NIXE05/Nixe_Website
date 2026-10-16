"use client";

import type { CSSProperties, ReactNode } from "react";

import { BookingLedgerDrawing } from "@/components/RegiaScreens";

/**
 * What the /regia hero lens sees: the hero's own drawing, registered to the
 * finished surface, and under the booking ledger the thing the surface never
 * shows, the data model it is a view of. The headline says "not the
 * paperwork"; under the lens, the paperwork is a schema.
 *
 * LAYOUT CONTRACT: this mirrors RegiaHero (./RegiaHero.tsx) exactly (the
 * section's padding and centring, PlateInner's gutters, the grid, the chip,
 * the headline, the lede's measure, the 48px buttons, the ledger and its
 * column), and the ledger itself is mirrored by BookingLedgerDrawing in
 * components/RegiaScreens. Change the hero's spacing or type and change it
 * here too, or the drawing slides off the thing it is a drawing of. The
 * month under the ledger needs no mirroring: the lens's copy (HeroMonth,
 * `drawing`) measures the surface's own stage and ledger.
 *
 * Every label is a fact /regia already states. The client is never named.
 */

export const REGIA_HERO_LINES = ["Run the venue,", "not the", "paperwork."];
export const REGIA_HERO_LH = 0.94;
export const REGIA_HERO_H1: CSSProperties = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  fontSize: "clamp(2.4rem, 5.6vw, 5.4rem)",
  fontWeight: 800,
  letterSpacing: "-0.035em",
};
export const REGIA_HERO_LEDE =
  "Regia is the system a marriage hall actually runs on. Bookings and advances, itemised bills, the expenses against each event and the deposits that follow, all in one place, with the books reconciled as you go.";
export const REGIA_HERO_PAD: CSSProperties = {
  paddingTop: "clamp(140px, 18vh, 210px)",
  paddingBottom: "clamp(120px, 15vh, 170px)",
};
export const REGIA_HERO_GRID =
  "grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-14 lg:gap-20 items-center";
export const REGIA_HERO_CTAS = ["Request a Demo", "Follow a booking"] as const;
export const REGIA_LEDGER_DIM = "Illustrative · drawn in code";
/** The ledger's column: top-aligned beside the headline on lg+, so the
 *  month (HeroMonth) has open floor under the ledger's foot; on narrower
 *  screens the same floor is room below it. */
export const REGIA_LEDGER_COL = "self-start pb-[clamp(150px,40vw,190px)] lg:pb-0 lg:pt-1";

function Note({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span className="schem-label absolute whitespace-nowrap" style={style}>
      {children}
    </span>
  );
}

/** The surface's Dimension, already drawn: the lens shows the finished state. */
function StaticDim({ label, style }: { label: string; style: CSSProperties }) {
  return (
    <div className="absolute" style={{ height: 12, color: "var(--schem)", ...style }}>
      <svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox="0 0 100 12"
        fill="none"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <path d="M0 6H100M0 0V12M100 0V12" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="schem-label"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
          padding: "0 6px",
          background: "var(--schem-bg)",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
    </div>
  );
}

export function RegiaHeroSchematic({ month }: { month?: ReactNode }) {
  return (
    <div className="relative flex h-full flex-col justify-center" style={REGIA_HERO_PAD}>
      {/* The month under the ledger, as its drawing (HeroMonth, drawing). */}
      {month}
      {/* PlateInner, w-full as on the surface */}
      <div className="relative w-full px-6 md:px-10 max-w-[1440px] mx-auto">
        <div className={REGIA_HERO_GRID}>
          {/* Copy column */}
          <div>
            <div className="mb-8">
              <span
                className="mono-label inline-flex items-center gap-2 px-3 py-1.5"
                style={{ border: "1px dashed var(--schem-2)", color: "var(--schem)", fontSize: "0.58rem" }}
              >
                <span
                  className="size-[5px] shrink-0 rounded-full"
                  style={{ boxShadow: "inset 0 0 0 1px var(--schem)" }}
                />
                Live at its first venue
              </span>
            </div>

            <h1
              className="draft mb-8 uppercase"
              style={{ ...REGIA_HERO_H1, lineHeight: REGIA_HERO_LH, "--lh": REGIA_HERO_LH } as CSSProperties}
            >
              <span className="draft-guides is-static" />
              {REGIA_HERO_LINES.map((l) => (
                <span key={l} className="draft-line schem-outline">
                  {l}
                </span>
              ))}
              <span
                className="absolute"
                style={{ left: -16, top: "0.14em", bottom: "0.08em", width: 1, background: "var(--schem-2)" }}
              />
            </h1>

            <p
              className="relative max-w-[46ch] leading-relaxed mb-10"
              style={{ fontSize: "1.08rem", color: "var(--schem)" }}
            >
              {REGIA_HERO_LEDE}
              <span
                className="absolute left-0 right-0"
                style={{ bottom: -10, height: 1, background: "var(--schem-2)" }}
              />
              <Note style={{ right: 0, bottom: -26 }}>Measure · 46ch</Note>
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {REGIA_HERO_CTAS.map((t) => (
                <span
                  key={t}
                  className="relative inline-flex items-center justify-center"
                  style={{ height: 48, paddingInline: 28, border: "1px dashed var(--schem)" }}
                >
                  <span className="mono-label" style={{ color: "var(--schem)" }}>
                    {t}
                  </span>
                  <Note style={{ left: 0, top: -18 }}>48 px</Note>
                </span>
              ))}
            </div>
          </div>

          {/* Ledger column */}
          <div className={REGIA_LEDGER_COL}>
            <div className="relative">
              <StaticDim label={REGIA_LEDGER_DIM} style={{ left: 0, right: 0, top: -30 }} />
              <BookingLedgerDrawing />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
