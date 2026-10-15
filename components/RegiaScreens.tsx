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
 * `BookingLedgerDrawing` is the ledger's own DRAWING, for the /regia hero lens.
 * It shares every metric below with `BookingLedger`, which is what keeps it
 * registered under the lens: change one and you must change the other.
 */

const INK = "#0A0A0A";
const dim = (a: number) => `rgba(10,10,10,${a})`;
const EASE = [0.22, 1, 0.36, 1] as const;
const JAKARTA = "var(--font-jakarta), system-ui, sans-serif";

/* Frame metrics, shared by the surface and the drawing. */
const FRAME_RADIUS = 14;
const TITLE_H = 34;
const TITLE_SIDE_W = 44;

export function BrowserFrame({
  label,
  children,
  className,
  style,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden
      className={`overflow-hidden ${className ?? ""}`}
      style={{
        borderRadius: FRAME_RADIUS,
        background: "#FFFFFF",
        border: `1px solid ${dim(0.1)}`,
        boxShadow: "0 24px 60px rgba(10,10,10,0.16), 0 4px 12px rgba(10,10,10,0.07)",
        ...style,
      }}
    >
      <div
        className="flex items-center px-4"
        style={{
          height: TITLE_H,
          borderBottom: `1px solid ${dim(0.07)}`,
          background: "linear-gradient(180deg, #FBFBF9 0%, #F2F1EC 100%)",
        }}
      >
        <div className="flex items-center gap-[6px]" style={{ width: TITLE_SIDE_W }}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{ width: 9, height: 9, borderRadius: "50%", background: dim(0.14) }}
            />
          ))}
        </div>
        <div className="flex flex-1 justify-center">
          <span
            className="mono-label"
            style={{ color: dim(0.4), fontSize: "0.55rem", letterSpacing: "0.1em" }}
          >
            {label}
          </span>
        </div>
        <div style={{ width: TITLE_SIDE_W }} />
      </div>
      <div style={{ background: "#FFFFFF" }}>{children}</div>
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

export function BookingLedger({ compact = false }: { compact?: boolean }) {
  return (
    <BrowserFrame label={LEDGER_TITLE}>
      <div className={compact ? "p-5" : "p-6"}>
        <div className="flex items-baseline justify-between mb-5">
          <div>
            <div className="mono-label mb-1.5" style={{ color: dim(0.42), fontSize: T.event }}>
              {LEDGER_EVENT}
            </div>
            <div
              style={{
                fontFamily: JAKARTA,
                fontSize: compact ? T.balanceCompact : T.balance,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: INK,
              }}
            >
              {LEDGER_BALANCE}
            </div>
          </div>
          <span
            className="mono-label px-2 py-1"
            style={{ fontSize: T.status, color: dim(0.55), border: `1px solid ${dim(0.14)}` }}
          >
            {LEDGER_STATUS}
          </span>
        </div>

        <div className="flex flex-col">
          {BILL_LINES.slice(0, compact ? 4 : 5).map(([label, amount], i) => (
            <motion.div
              key={label}
              className="flex items-center justify-between py-2.5"
              style={{ borderTop: `1px solid ${dim(0.07)}` }}
              initial={{ opacity: 0, x: -8 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.1 + i * 0.07, ease: EASE }}
            >
              <span style={{ fontSize: T.line, color: dim(0.7) }}>{label}</span>
              <span className="mono-label" style={{ fontSize: T.amount, color: dim(0.85) }}>
                {amount}
              </span>
            </motion.div>
          ))}
          <div
            className="flex items-center justify-between py-3 mt-1"
            style={{ borderTop: `1px solid ${dim(0.18)}` }}
          >
            <span className="mono-label" style={{ fontSize: T.advances, color: dim(0.5) }}>
              {LEDGER_ADVANCES[0]}
            </span>
            <span className="mono-label" style={{ fontSize: T.amount, color: dim(0.5) }}>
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
          dimension line already uses). */}
      <div
        className="absolute left-0 right-0 hidden flex-col items-start gap-1 lg:flex"
        style={{ bottom: "calc(100% + 44px)" }}
      >
        <span className="schem-label" style={{ fontSize: "0.56rem" }}>
          Vue 3 · Supabase · Postgres
        </span>
        <span className="schem-label" style={{ fontSize: "0.5rem", opacity: 0.8 }}>
          Row-level security · admin / staff / viewer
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

      {/* Below the frame: the rest of the model, which no single screen shows. */}
      <span
        aria-hidden
        className="absolute"
        style={{ left: 28, top: "100%", height: 16, width: 1, background: "var(--schem)" }}
      />
      <div
        className="absolute left-0 right-0 flex flex-col gap-2"
        style={{ top: "calc(100% + 16px)" }}
      >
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
        <span className="schem-label hidden lg:block" style={{ fontSize: "0.5rem", opacity: 0.8 }}>
          Categories · GST · cleaning · EB · water · gas · AC · room rent · generator
        </span>
        <span className="schem-label lg:hidden" style={{ fontSize: "0.5rem", opacity: 0.8 }}>
          Vue 3 · Supabase · Postgres
        </span>
      </div>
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

export function RegiaDashboard() {
  return (
    <BrowserFrame label="Dashboard · 2026">
      <div className="p-6">
        {/* KPI row */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {KPIS.map(([k, v], i) => (
            <motion.div
              key={k}
              className="px-3 py-3"
              style={{ border: `1px solid ${dim(0.08)}`, borderRadius: 8 }}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.08 * i, ease: EASE }}
            >
              <div className="mono-label mb-1.5" style={{ color: dim(0.4), fontSize: "0.46rem" }}>
                {k}
              </div>
              <div
                style={{
                  fontFamily: JAKARTA,
                  fontSize: "0.95rem",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  color: INK,
                }}
              >
                {v}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Monthly revenue */}
        <div className="mb-6">
          <div className="mono-label mb-3" style={{ color: dim(0.4), fontSize: "0.46rem" }}>
            Monthly revenue
          </div>
          <div className="flex items-end gap-[6px]" style={{ height: 74 }}>
            {BARS.map((h, i) => (
              <motion.span
                key={i}
                className="flex-1 block"
                style={{ background: dim(i === 9 ? 0.78 : 0.16), borderRadius: 2 }}
                initial={{ height: 0 }}
                whileInView={{ height: `${h}%` }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: 0.15 + i * 0.035, ease: EASE }}
              />
            ))}
          </div>
        </div>

        {/* Upcoming */}
        <div className="mono-label mb-2" style={{ color: dim(0.4), fontSize: "0.46rem" }}>
          Upcoming
        </div>
        <div className="flex flex-col">
          {UPCOMING.map(([date, what]) => (
            <div
              key={date + what}
              className="flex items-center justify-between py-2"
              style={{ borderTop: `1px solid ${dim(0.07)}` }}
            >
              <span className="mono-label" style={{ fontSize: "0.55rem", color: dim(0.75) }}>
                {date}
              </span>
              <span style={{ fontSize: "0.78rem", color: dim(0.6) }}>{what}</span>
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

export function RegiaCalendar() {
  return (
    <BrowserFrame label="Calendar · Nov 2026">
      <div className="p-5">
        <div className="grid grid-cols-7 gap-1.5 mb-2">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <div
              key={i}
              className="mono-label text-center"
              style={{ color: dim(0.32), fontSize: "0.46rem" }}
            >
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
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
                  background: booked ? INK : held ? dim(0.09) : "transparent",
                  border: booked ? "none" : `1px solid ${dim(0.07)}`,
                  color: booked ? "#F5F4EF" : dim(0.5),
                  fontSize: "0.6rem",
                  fontWeight: booked ? 700 : 400,
                }}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.3, delay: 0.008 * day, ease: EASE }}
              >
                {day}
              </motion.div>
            );
          })}
        </div>
        <div className="flex items-center gap-5 mt-4 pt-3" style={{ borderTop: `1px solid ${dim(0.07)}` }}>
          {[
            ["Booked", INK],
            ["Held", dim(0.18)],
          ].map(([label, colour]) => (
            <span key={label} className="flex items-center gap-2">
              <span style={{ width: 8, height: 8, borderRadius: 2, background: colour }} />
              <span className="mono-label" style={{ fontSize: "0.46rem", color: dim(0.5) }}>
                {label}
              </span>
            </span>
          ))}
        </div>
      </div>
    </BrowserFrame>
  );
}
