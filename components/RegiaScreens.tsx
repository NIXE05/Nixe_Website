"use client";

import { motion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";

/**
 * Illustrative Regia UI, drawn in code.
 *
 * Regia has no screenshots and no deployed URL, and its only live install is a
 * client's production database with real customer names and bookings in it.
 * These are built from the documented feature set instead: the numbers are
 * invented, the structure is not. Marked aria-hidden throughout — they are
 * decoration, and the surrounding copy carries the meaning.
 *
 * Two layers of colour, kept apart on purpose:
 *
 *   the product   everything inside a frame is Regia's own interface, so it
 *                 wears the app's own palette (smb-hall-management,
 *                 src/style.css: `:root` for light, `[data-theme="dark"]` for
 *                 dark). `tone` picks which, and the colours reach the markup
 *                 as --rg-* variables set on the frame.
 *   the chrome    the mock browser window around it is ours, not the
 *                 product's, so it is drawn from the plate it sits on
 *                 (--tone-*, --shadow-tint): the same frame reads right on
 *                 NIXE's cool paper, on Regia's cream and on Regia's night.
 *
 * `BookingLedgerDrawing` is the ledger's own DRAWING, for the /regia hero lens.
 * It shares every metric below with `BookingLedger`, which is what keeps it
 * registered under the lens: change one and you must change the other.
 *
 * `drawing` on the frame, the dashboard and the calendar renders the same
 * markup as its own drawing: the product's colours become the plate's drawing
 * colour (--schem*), fills become outlines and hatching, and every box keeps
 * its size, so the drawing lies exactly over the finished screen (/regia
 * drafts them in, drawing first, then ink). `animate={false}` turns off the
 * screens' own entrance where something else stages them.
 */

export type ScreenTone = "light" | "dark";

/** The app's palette, light and dark (src/style.css in the app). */
const APP: Record<ScreenTone, Record<string, string>> = {
  light: {
    "--rg-paper": "#FAF8F3",
    "--rg-paper-2": "#F2EFE7",
    "--rg-ink": "#1A1A1A",
    "--rg-ink-2": "#3D3D3D",
    "--rg-ash": "#7A766D",
    "--rg-ash-2": "#A8A498",
    "--rg-hair": "#D6D2C5",
    "--rg-hair-2": "#E8E4D9",
    "--rg-accent": "#B5651D",
    "--rg-accent-soft": "#F5E6D3",
    "--rg-accent-ink": "#8B4E15",
  },
  dark: {
    "--rg-paper": "#161513",
    "--rg-paper-2": "#1C1B18",
    "--rg-ink": "#F5F0E6",
    "--rg-ink-2": "#BFBAB0",
    "--rg-ash": "#8A857C",
    "--rg-ash-2": "#605C54",
    "--rg-hair": "#2A2926",
    "--rg-hair-2": "#222220",
    "--rg-accent": "#B5651D",
    "--rg-accent-soft": "#3A2A1A",
    "--rg-accent-ink": "#D4844A",
  },
};

/** The same screens as their drawing: product colours to the drawing colour,
 *  grounds to nothing. */
const DRAWING_VARS: Record<string, string> = {
  "--rg-paper": "transparent",
  "--rg-paper-2": "transparent",
  "--rg-ink": "var(--schem)",
  "--rg-ink-2": "var(--schem)",
  "--rg-ash": "var(--schem-2)",
  "--rg-ash-2": "var(--schem-3)",
  "--rg-hair": "var(--schem-3)",
  "--rg-hair-2": "var(--schem-3)",
  "--rg-accent": "var(--schem)",
  "--rg-accent-soft": "transparent",
  "--rg-accent-ink": "var(--schem)",
};
/** A drawing's section hatch, for what the screen fills solid. */
const HATCH = "repeating-linear-gradient(135deg, var(--schem-3) 0 1px, transparent 1px 5px)";

const EASE = [0.22, 1, 0.36, 1] as const;
const JAKARTA = "var(--font-jakarta), system-ui, sans-serif";

/* Frame metrics, shared by the surface and the drawing. */
const FRAME_RADIUS = 14;
const TITLE_H = 34;
const TITLE_SIDE_W = 44;

/** The chrome's ink: a fraction of the plate's text colour. */
const chrome = (pct: number) => `color-mix(in srgb, var(--tone-fg, #1A1A1A) ${pct}%, transparent)`;

export function BrowserFrame({
  label,
  children,
  className,
  style,
  tone = "light",
  drawing = false,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  tone?: ScreenTone;
  /** The frame as its own drawing (see the note at the top). */
  drawing?: boolean;
}) {
  const dark = tone === "dark";
  return (
    <div
      aria-hidden
      data-rg-tone={drawing ? undefined : tone}
      data-rg-drawing={drawing ? "" : undefined}
      className={`rg-frame overflow-hidden ${className ?? ""}`}
      style={{
        ...((drawing ? DRAWING_VARS : APP[tone]) as CSSProperties),
        borderRadius: FRAME_RADIUS,
        background: drawing ? "transparent" : "var(--rg-paper)",
        border: drawing ? "1px solid var(--schem)" : `1px solid ${chrome(dark ? 14 : 10)}`,
        // A shadow is the plate's own tint (black on the dark plates).
        boxShadow: drawing
          ? "none"
          : dark
            ? "0 30px 80px -24px color-mix(in srgb, var(--shadow-tint, #000) 80%, transparent), 0 6px 16px color-mix(in srgb, var(--shadow-tint, #000) 40%, transparent)"
            : "0 24px 60px color-mix(in srgb, var(--shadow-tint, #0A0A0A) 15%, transparent), 0 4px 12px color-mix(in srgb, var(--shadow-tint, #0A0A0A) 7%, transparent)",
        ...style,
      }}
    >
      <div
        className="flex items-center px-4"
        style={{
          height: TITLE_H,
          borderBottom: drawing ? "1px dashed var(--schem-2)" : `1px solid ${chrome(dark ? 10 : 7)}`,
          background: drawing
            ? "transparent"
            : `linear-gradient(180deg, var(--tone-raise, #FFFFFF) 0%, color-mix(in srgb, var(--tone-fg, #1A1A1A) ${dark ? 3 : 4.5}%, var(--tone-raise, #FFFFFF)) 100%)`,
        }}
      >
        <div className="flex items-center gap-[6px]" style={{ width: TITLE_SIDE_W }}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={
                drawing
                  ? { width: 9, height: 9, borderRadius: "50%", border: "1px solid var(--schem-2)" }
                  : { width: 9, height: 9, borderRadius: "50%", background: chrome(dark ? 18 : 14) }
              }
            />
          ))}
        </div>
        <div className="flex flex-1 justify-center">
          <span
            className="mono-label"
            style={{
              color: drawing ? "var(--schem)" : chrome(dark ? 52 : 42),
              fontSize: "0.55rem",
              letterSpacing: "0.1em",
            }}
          >
            {label}
          </span>
        </div>
        <div style={{ width: TITLE_SIDE_W }} />
      </div>
      <div style={{ background: "var(--rg-paper)" }}>{children}</div>
    </div>
  );
}

/* ─── Booking ledger: an itemised bill with advances netted off ─── */

const LEDGER_TITLE = "Booking · 14 Nov 2026";
const LEDGER_EVENT = "Reception · Main hall";
const LEDGER_BALANCE = "Balance ₹ 47,700";
const LEDGER_STATUS = "Upcoming";
const LEDGER_ADVANCES = ["Less advances", "₹ 63,000"] as const;

const BILL_LINES = [
  ["Hall rent", "₹ 85,000"],
  ["Air conditioning", "₹ 12,000"],
  ["Generator", "₹ 6,500"],
  ["Cleaning", "₹ 4,000"],
  ["EB and water", "₹ 3,200"],
] as const;

/* Type sizes, shared by the surface and the drawing. */
const T = {
  event: "0.52rem",
  balance: "1.15rem",
  balanceCompact: "1rem",
  status: "0.5rem",
  line: "0.82rem",
  amount: "0.6rem",
  advances: "0.55rem",
} as const;

export function BookingLedger({
  compact = false,
  tone = "light",
  animate = true,
}: {
  compact?: boolean;
  tone?: ScreenTone;
  /** Rows rise in when first seen. Off where something else stages the ledger. */
  animate?: boolean;
}) {
  return (
    <BrowserFrame label={LEDGER_TITLE} tone={tone}>
      <div className={compact ? "p-5" : "p-6"}>
        <div className="flex items-baseline justify-between mb-5">
          <div>
            <div className="mono-label mb-1.5" style={{ color: "var(--rg-ash)", fontSize: T.event }}>
              {LEDGER_EVENT}
            </div>
            <div
              style={{
                fontFamily: JAKARTA,
                fontSize: compact ? T.balanceCompact : T.balance,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "var(--rg-ink)",
              }}
            >
              {LEDGER_BALANCE}
            </div>
          </div>
          <span
            className="mono-label px-2 py-1"
            style={{ fontSize: T.status, color: "var(--rg-accent-ink)", border: "1px solid var(--rg-hair)" }}
          >
            {LEDGER_STATUS}
          </span>
        </div>

        <div className="flex flex-col">
          {BILL_LINES.slice(0, compact ? 4 : 5).map(([label, amount], i) => (
            <motion.div
              key={label}
              className="flex items-center justify-between py-2.5"
              style={{ borderTop: "1px solid var(--rg-hair-2)" }}
              initial={animate ? { opacity: 0, x: -8 } : false}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.1 + i * 0.07, ease: EASE }}
            >
              <span style={{ fontSize: T.line, color: "var(--rg-ink-2)" }}>{label}</span>
              <span className="mono-label" style={{ fontSize: T.amount, color: "var(--rg-ink)" }}>
                {amount}
              </span>
            </motion.div>
          ))}
          <div
            className="flex items-center justify-between py-3 mt-1"
            style={{ borderTop: "1px solid var(--rg-hair)" }}
          >
            <span className="mono-label" style={{ fontSize: T.advances, color: "var(--rg-ash)" }}>
              {LEDGER_ADVANCES[0]}
            </span>
            <span className="mono-label" style={{ fontSize: T.amount, color: "var(--rg-ash)" }}>
              {LEDGER_ADVANCES[1]}
            </span>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

/* ─── The ledger's drawing ───────────────────────────────────────
   What the /regia hero lens sees: the same frame, rows and paddings as
   BookingLedger (non-compact), drawn in outline, with the data model the
   surface never shows written onto it. Every label is a fact /regia states:

     booking     customer, hall rent, notes and status on the record;
                 upcoming / completed / cancelled
     bill        itemised from your own categories (GST, cleaning, EB,
                 water, gas, AC, room rent, generator); per-unit rates
                 where they apply; exported as a PDF
     advances    up to three per booking, in cash, cheque or online
     expenses    per booking, against your own expense heads
     deposits    recorded against the bank account they landed in
     stack       Vue 3 · Supabase · Postgres; admin / staff / viewer
                 enforced by row-level security

   The balance arithmetic is the illustrative figures' own:
   85,000 + 12,000 + 6,500 + 4,000 + 3,200 = 1,10,700, less 63,000.
   ─────────────────────────────────────────────────────────────── */

function Tag({
  children,
  className,
  style,
  wrap = false,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Wrap inside the notes column instead of running on one line. */
  wrap?: boolean;
}) {
  return (
    <span
      className={`schem-label absolute ${wrap ? "" : "whitespace-nowrap"} ${className ?? ""}`}
      style={{
        fontSize: "0.5rem",
        letterSpacing: "0.12em",
        lineHeight: 1.3,
        ...(wrap ? NOTES_COL : null),
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/** The notes column inside the bill: from 46% across to just short of the
 *  amounts, so a note wraps rather than running into a figure at any width. */
const NOTES_LEFT = "46%";
const NOTES_COL: CSSProperties = { left: NOTES_LEFT, right: 74 };

function ModelNode({ n, children }: { n?: string; children: ReactNode }) {
  return (
    <span
      className="schem-label relative inline-flex items-center gap-1.5 whitespace-nowrap"
      style={{
        fontSize: "0.5rem",
        letterSpacing: "0.12em",
        lineHeight: 1.3,
        padding: "4px 7px 3px",
        border: "1px solid var(--schem)",
        background: "var(--schem-bg)",
      }}
    >
      {n && <span style={{ opacity: 0.6 }}>{n}</span>}
      {children}
    </span>
  );
}

const Arrow = () => (
  <span className="schem-label" aria-hidden style={{ fontSize: "0.55rem" }}>
    →
  </span>
);

export function BookingLedgerDrawing() {
  const rowLine = "1px dashed var(--schem-3)";

  return (
    <div className="relative">
      {/* Above the frame (lg+ only: below lg this is the grid gap, which the
          dimension line already uses): the stack, then the rest of the model,
          which no single screen shows. On lg+ the floor under the ledger's
          foot belongs to the /regia hero's month, so the model sits up here. */}
      <div
        className="rg-ledger-notes-above absolute left-0 right-0 hidden flex-col items-start gap-2 lg:flex"
        style={{ bottom: "calc(100% + 44px)" }}
      >
        <span className="schem-label" style={{ fontSize: "0.5rem", opacity: 0.8 }}>
          Vue 3 · Supabase · Postgres · row-level security · admin / staff / viewer
        </span>
        <ModelChain />
        <span className="schem-label" style={{ fontSize: "0.5rem", opacity: 0.8 }}>
          Categories · GST · cleaning · EB · water · gas · AC · room rent · generator
        </span>
      </div>

      <div
        className="overflow-hidden"
        style={{ borderRadius: FRAME_RADIUS, border: "1px solid var(--schem)" }}
      >
        <div
          className="flex items-center px-4"
          style={{ height: TITLE_H, borderBottom: "1px dashed var(--schem-2)" }}
        >
          <div className="flex items-center gap-[6px]" style={{ width: TITLE_SIDE_W }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{ width: 9, height: 9, borderRadius: "50%", border: "1px solid var(--schem-2)" }}
              />
            ))}
          </div>
          <div className="flex flex-1 justify-center">
            <span
              className="mono-label"
              style={{ color: "var(--schem)", fontSize: "0.55rem", letterSpacing: "0.1em" }}
            >
              {LEDGER_TITLE}
            </span>
          </div>
          <div className="flex justify-end" style={{ width: TITLE_SIDE_W }}>
            <span className="schem-label" style={{ fontSize: "0.46rem", opacity: 0.7 }}>
              01
            </span>
          </div>
        </div>

        <div className="relative p-6">
          {/* Header: the booking record */}
          <div className="relative flex items-baseline justify-between mb-5">
            <div className="relative">
              <div className="mono-label mb-1.5" style={{ color: "var(--schem)", fontSize: T.event }}>
                {LEDGER_EVENT}
              </div>
              <div
                className="schem-outline"
                style={{
                  fontFamily: JAKARTA,
                  fontSize: T.balance,
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                }}
              >
                {LEDGER_BALANCE}
              </div>
              <Tag style={{ left: 0, top: "calc(100% + 2px)" }}>
                = Bill ₹ 1,10,700 − advances ₹ 63,000
              </Tag>
            </div>
            <span
              className="relative mono-label px-2 py-1"
              style={{ fontSize: T.status, color: "var(--schem)", border: "1px dashed var(--schem)" }}
            >
              {LEDGER_STATUS}
              <Tag className="hidden sm:block" style={{ right: 0, top: "calc(100% + 7px)", textAlign: "right" }}>
                Upcoming / completed / cancelled
              </Tag>
            </span>
            <Tag className="hidden sm:block" style={{ right: 0, bottom: "calc(100% + 4px)", opacity: 0.75 }}>
              Booking · customer · hall rent · notes · status
            </Tag>
          </div>

          {/* Bill lines */}
          <div className="flex flex-col">
            {BILL_LINES.map(([label, amount], i) => (
              <div
                key={label}
                className="relative flex items-center justify-between py-2.5"
                style={{ borderTop: i === 0 ? "1px solid var(--schem-2)" : rowLine }}
              >
                <span style={{ fontSize: T.line, color: "var(--schem)" }}>{label}</span>

                {i === 0 && (
                  <Tag wrap style={{ top: "50%", transform: "translateY(-50%)" }}>
                    On the booking
                  </Tag>
                )}

                {/* A bracket down the itemised lines, with what they are */}
                {i > 0 && (
                  <span
                    aria-hidden
                    className="absolute"
                    style={{
                      left: `calc(${NOTES_LEFT} - 8px)`,
                      top: i === 1 ? 8 : 0,
                      bottom: i === BILL_LINES.length - 1 ? 8 : 0,
                      width: 1,
                      background: "var(--schem)",
                    }}
                  />
                )}
                {(i === 1 || i === BILL_LINES.length - 1) && (
                  <span
                    aria-hidden
                    className="absolute"
                    style={{
                      left: `calc(${NOTES_LEFT} - 8px)`,
                      width: 6,
                      height: 1,
                      background: "var(--schem)",
                      ...(i === 1 ? { top: 8 } : { bottom: 8 }),
                    }}
                  />
                )}
                {/* One block across the middle two lines, wrapping in the
                    notes column; up to four lines fit in two rows. */}
                {i === 2 && (
                  <>
                    <Tag wrap className="hidden sm:block" style={{ top: 6 }}>
                      02 · Itemised bill
                      <br />
                      <span style={{ opacity: 0.8 }}>Your own categories</span>
                      <br />
                      <span style={{ opacity: 0.8 }}>Per-unit rates where they apply</span>
                    </Tag>
                    <Tag wrap className="sm:hidden" style={{ top: "50%", transform: "translateY(-50%)" }}>
                      02 · Bill
                    </Tag>
                  </>
                )}

                <span className="mono-label" style={{ fontSize: T.amount, color: "var(--schem)" }}>
                  {amount}
                </span>
              </div>
            ))}

            <div
              className="relative flex items-center justify-between py-3 mt-1"
              style={{ borderTop: "1px solid var(--schem-2)" }}
            >
              <span className="mono-label" style={{ fontSize: T.advances, color: "var(--schem)" }}>
                {LEDGER_ADVANCES[0]}
              </span>
              <Tag wrap className="hidden sm:block" style={{ top: "50%", transform: "translateY(-50%)" }}>
                03 · Up to 3 · cash / cheque / online
              </Tag>
              <Tag wrap className="sm:hidden" style={{ top: "50%", transform: "translateY(-50%)" }}>
                03 · Up to 3
              </Tag>
              <span className="mono-label" style={{ fontSize: T.amount, color: "var(--schem)" }}>
                {LEDGER_ADVANCES[1]}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Below the frame, below lg: the rest of the model. */}
      <span
        aria-hidden
        className="absolute lg:hidden"
        style={{ left: 28, top: "100%", height: 16, width: 1, background: "var(--schem)" }}
      />
      <div
        className="absolute left-0 right-0 flex flex-col gap-2 lg:hidden"
        style={{ top: "calc(100% + 16px)" }}
      >
        <ModelChain />
        <span className="schem-label" style={{ fontSize: "0.5rem", opacity: 0.8 }}>
          Vue 3 · Supabase · Postgres
        </span>
      </div>
    </div>
  );
}

/** The parts of the model the ledger does not show, in the order money moves. */
function ModelChain() {
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
      <ModelNode n="04">
        Expenses<span className="hidden sm:inline"> · your heads</span>
      </ModelNode>
      <Arrow />
      <ModelNode n="05">
        Deposits<span className="hidden sm:inline"> · bank account</span>
      </ModelNode>
      <span className="schem-label hidden px-1 sm:inline" style={{ fontSize: "0.5rem", opacity: 0.6 }}>
        ·
      </span>
      <ModelNode>Bill → PDF</ModelNode>
    </div>
  );
}

/* ─── Dashboard: KPIs, a monthly revenue chart, upcoming events ─── */

const KPIS = [
  ["Revenue", "₹ 12.4L"],
  ["Expenses", "₹ 3.1L"],
  ["Net profit", "₹ 9.3L"],
  ["Bookings", "34"],
] as const;

const BARS = [42, 58, 35, 71, 64, 88, 52, 76, 61, 94, 70, 46];

const UPCOMING = [
  ["14 Nov", "Reception · Main hall"],
  ["21 Nov", "Wedding · Full day"],
  ["03 Dec", "Reception · Main hall"],
] as const;

export function RegiaDashboard({
  tone = "light",
  drawing = false,
  animate = true,
}: {
  tone?: ScreenTone;
  /** The dashboard as its own drawing, registered to the screen. */
  drawing?: boolean;
  /** The KPIs rise and the bars grow when first seen. Off where something
   *  else stages the screen, and always off for the drawing. */
  animate?: boolean;
}) {
  const still = drawing || !animate;
  return (
    <BrowserFrame label="Dashboard · 2026" tone={tone} drawing={drawing}>
      <div className="p-6">
        {/* KPI row */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {KPIS.map(([k, v], i) => (
            <motion.div
              key={k}
              className="px-3 py-3"
              style={{ border: "1px solid var(--rg-hair-2)", borderRadius: 8 }}
              initial={still ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.08 * i, ease: EASE }}
            >
              <div className="mono-label mb-1.5" style={{ color: "var(--rg-ash)", fontSize: "0.46rem" }}>
                {k}
              </div>
              <div
                className={drawing ? "schem-outline" : undefined}
                style={{
                  fontFamily: JAKARTA,
                  // A narrow phone gives each KPI about 60px: the figure
                  // shrinks rather than breaking "₹" from its number.
                  fontSize: "clamp(0.72rem, 2.9vw, 0.95rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  whiteSpace: "nowrap",
                  color: drawing ? undefined : "var(--rg-ink)",
                }}
              >
                {v}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Monthly revenue: the selected month in the app's accent (in the
            drawing, hatched, as a section is) */}
        <div className="mb-6">
          <div className="mono-label mb-3" style={{ color: "var(--rg-ash)", fontSize: "0.46rem" }}>
            Monthly revenue
          </div>
          <div className="flex items-end gap-[6px]" style={{ height: 74 }}>
            {BARS.map((h, i) => (
              <motion.span
                key={i}
                className="flex-1 block"
                style={
                  drawing
                    ? {
                        background: i === 9 ? HATCH : "transparent",
                        boxShadow: `inset 0 0 0 1px ${i === 9 ? "var(--schem)" : "var(--schem-3)"}`,
                        borderRadius: 2,
                      }
                    : {
                        background: i === 9 ? "var(--rg-accent)" : "color-mix(in srgb, var(--rg-ash-2) 45%, transparent)",
                        borderRadius: 2,
                      }
                }
                initial={still ? { height: `${h}%` } : { height: 0 }}
                whileInView={{ height: `${h}%` }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: 0.15 + i * 0.035, ease: EASE }}
              />
            ))}
          </div>
        </div>

        {/* Upcoming */}
        <div className="mono-label mb-2" style={{ color: "var(--rg-ash)", fontSize: "0.46rem" }}>
          Upcoming
        </div>
        <div className="flex flex-col">
          {UPCOMING.map(([date, what]) => (
            <div
              key={date + what}
              className="flex items-center justify-between py-2"
              style={{ borderTop: "1px solid var(--rg-hair-2)" }}
            >
              <span className="mono-label" style={{ fontSize: "0.55rem", color: "var(--rg-ink)" }}>
                {date}
              </span>
              <span style={{ fontSize: "0.78rem", color: "var(--rg-ink-2)" }}>{what}</span>
            </div>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}

/* ─── Calendar: the month, with held dates marked ─── */

const BOOKED = new Set([3, 9, 14, 15, 21, 27]);
const HELD = new Set([6, 18]);
/** 1 November 2026 is a Sunday: six blank cells ahead of it in a week that
 *  starts on Monday. */
const LEAD = 6;

export function RegiaCalendar({
  tone = "light",
  drawing = false,
  animate = true,
}: {
  tone?: ScreenTone;
  /** The calendar as its own drawing, registered to the screen. */
  drawing?: boolean;
  /** The days pop in when first seen. Off where something else stages the
   *  screen, and always off for the drawing. */
  animate?: boolean;
}) {
  const still = drawing || !animate;
  // Booked days are filled in the app; in the drawing they are hatched and
  // ruled, and held days are dashed. Borders never change a day's size (the
  // boxes are border-box), so the drawing stays in register.
  const dayStyle = (booked: boolean, held: boolean): CSSProperties =>
    drawing
      ? {
          background: booked ? HATCH : "transparent",
          border: booked ? "1px solid var(--schem)" : held ? "1px dashed var(--schem-2)" : "1px solid var(--schem-3)",
          color: "var(--schem)",
        }
      : {
          background: booked ? "var(--rg-ink)" : held ? "var(--rg-accent-soft)" : "transparent",
          border: booked ? "none" : `1px solid ${held ? "transparent" : "var(--rg-hair-2)"}`,
          color: booked ? "var(--rg-paper)" : held ? "var(--rg-accent-ink)" : "var(--rg-ash)",
        };
  return (
    <BrowserFrame label="Calendar · Nov 2026" tone={tone} drawing={drawing}>
      <div className="p-5">
        <div className="grid grid-cols-7 gap-1.5 mb-2">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <div
              key={i}
              className="mono-label text-center"
              style={{ color: "var(--rg-ash)", fontSize: "0.46rem" }}
            >
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: LEAD }, (_, i) => (
            <div key={`lead-${i}`} style={{ aspectRatio: "1 / 1" }} />
          ))}
          {Array.from({ length: 30 }, (_, i) => i + 1).map((day) => {
            const booked = BOOKED.has(day);
            const held = HELD.has(day);
            return (
              <motion.div
                key={day}
                className="flex items-center justify-center"
                style={{
                  aspectRatio: "1 / 1",
                  borderRadius: 5,
                  ...dayStyle(booked, held),
                  fontSize: "0.6rem",
                  fontWeight: booked || held ? 700 : 400,
                }}
                initial={still ? false : { opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.3, delay: 0.008 * day, ease: EASE }}
              >
                {day}
              </motion.div>
            );
          })}
        </div>
        <div className="flex items-center gap-5 mt-4 pt-3" style={{ borderTop: "1px solid var(--rg-hair-2)" }}>
          {(["Booked", "Held"] as const).map((label) => (
            <span key={label} className="flex items-center gap-2">
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  ...(drawing
                    ? label === "Booked"
                      ? { background: HATCH, border: "1px solid var(--schem)" }
                      : { border: "1px dashed var(--schem-2)" }
                    : { background: label === "Booked" ? "var(--rg-ink)" : "var(--rg-accent-soft)" }),
                }}
              />
              <span className="mono-label" style={{ fontSize: "0.46rem", color: "var(--rg-ash)" }}>
                {label}
              </span>
            </span>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}
