"use client";

import { MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { NixeMark } from "@/components/brand/NixeMark";
import { Button } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { BookingLedger, RegiaCalendar, RegiaDashboard } from "@/components/RegiaScreens";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { Lens } from "@/components/schematic/Lens";
import { SmoothScroll } from "@/components/SmoothScroll";

import {
  REGIA_HERO_GRID,
  REGIA_HERO_H1,
  REGIA_HERO_LEDE,
  REGIA_HERO_LH,
  REGIA_HERO_LINES,
  REGIA_HERO_PAD,
  REGIA_LEDGER_DIM,
  RegiaHeroSchematic,
} from "./_components/RegiaHeroSchematic";
import { useLensFit } from "@/lib/useLensFit";

/* ─────────────────────────────────────────────────────────────
   Regia. Built on the venue-management system already running at
   a marriage hall in Tamil Nadu (the client is deliberately not
   named). Uses the homepage plate/tone system rather than the
   older bespoke styling on /clavis and /courtsy.

   v2: the hero ledger is the page's one lens. Under it the bill
   turns into the data model it is a view of (RegiaHeroSchematic +
   BookingLedgerDrawing), using only facts this page states.

   Sheets: hero, 01 modules, 02 production, 03 next, 04 demo, then
   the shared Footer as 05 / 05.
   ───────────────────────────────────────────────────────────── */

const DEMO_HREF = "/?intent=regia#contact";
const EASE = [0.22, 1, 0.36, 1] as const;
/** The lens arrives once the headline has been plotted, not before. */
const LENS_DELAY = 1900;

const MODULES = [
  {
    num: "01",
    title: "Bookings",
    body: "Every date, held in one calendar. Customer, hall rent, notes and status on the record, with up to three advance payments tracked per booking in cash, cheque or online.",
    points: ["Calendar view", "Upcoming / completed / cancelled", "Advance payments"],
  },
  {
    num: "02",
    title: "Billing",
    body: "Itemised bills built from your own categories: GST, cleaning, EB, water, gas, AC, room rent, generator. Per-unit rates where they apply. Export the finished bill as a PDF.",
    points: ["Configurable categories", "Per-unit billing", "PDF export"],
  },
  {
    num: "03",
    title: "Expenses and deposits",
    body: "Log what each event actually cost against your own expense heads, and record bank deposits against the account they landed in. The margin on a booking stops being a guess.",
    points: ["Per-booking expenses", "Bank deposits", "Multiple accounts"],
  },
  {
    num: "04",
    title: "Dashboard",
    body: "Revenue, expenses, net profit and booking counts at a glance, a monthly revenue chart with a year selector, and the upcoming events list the office actually works from.",
    points: ["Live KPIs", "Monthly charts", "Upcoming events"],
  },
  {
    num: "05",
    title: "Reports",
    body: "Consolidated financials across bookings and date ranges, so closing a month is a review rather than a rebuild from receipts and a notebook.",
    points: ["Date-range reports", "Cross-booking totals"],
  },
  {
    num: "06",
    title: "Roles and access",
    body: "Admin, staff and viewer roles enforced in the database itself through row-level security, not just hidden in the interface. Staff run the day. Owners see the money.",
    points: ["Admin / staff / viewer", "Row-level security"],
  },
] as const;

const NEXT_UP = [
  {
    num: "01",
    title: "White-label per venue",
    body: "Each venue on its own isolated project with its own branding, provisioned from one canonical set of migrations. Physical separation, so a cross-venue data leak is not possible.",
  },
  {
    num: "02",
    title: "Native iOS and Android",
    body: "The Capacitor shell is scaffolded. Push notifications for new bookings and advance reminders, biometric lock on resume, and a separately listed app per venue.",
  },
  {
    num: "03",
    title: "Self-serve onboarding",
    body: "Venues provision themselves instead of being set up by hand, so Regia can take on halls faster than we can visit them.",
  },
] as const;

const FACTS = [
  ["Status", "Live at its first venue"],
  ["Sector", "Marriage halls, event venues"],
  ["Region", "Tamil Nadu, India"],
  ["Stack", "Vue 3, Supabase, Postgres"],
] as const;

/** Regia has no logo file: the name is set in type, everywhere. */
function RegiaWordmark({ size = 1.15 }: { size?: number }) {
  return (
    <span
      className="select-none inline-block"
      style={{
        fontFamily: "var(--font-jakarta), system-ui, sans-serif",
        fontSize: `${size}rem`,
        fontWeight: 800,
        letterSpacing: "0.14em",
        color: "var(--tone-fg)",
      }}
    >
      REGIA
    </span>
  );
}

function StatusChip() {
  return (
    <span
      className="mono-label inline-flex items-center gap-2 px-3 py-1.5"
      style={{
        border: "1px solid var(--tone-line)",
        color: "var(--tone-fg-2)",
        fontSize: "0.58rem",
      }}
    >
      <span
        aria-hidden
        className="size-[5px] rounded-full shrink-0"
        style={{
          background: "var(--tone-fg)",
          animation: "blipPulse 2.6s ease-in-out infinite",
        }}
      />
      Live at its first venue
    </span>
  );
}

/* ─── Page chrome ─── */

/** "By NIXE", with the logotype rather than the word. Its bottom edge sits on
 *  the label's baseline and its height is the label's cap height. */
function ByNixe() {
  return (
    <Link
      href="/"
      className="hidden items-baseline gap-2 no-underline transition-opacity duration-200 hover:opacity-60 sm:inline-flex"
      style={{ color: "var(--tone-fg-3)" }}
    >
      <span className="mono-label">By</span>
      <NixeMark title="NIXE" style={{ height: 8, width: "auto" }} />
    </Link>
  );
}

function RegiaNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight / 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // `plate-paper` (without `plate`) publishes the tone variables the nav
  // reads: it sits outside every plate, so without it the CTA's
  // `var(--tone-fg)` background resolved to nothing.
  return (
    <nav
      className={`plate-paper fixed top-0 left-0 right-0 z-[1000] flex items-center justify-between transition-[padding] duration-500 ${
        scrolled ? "px-4 py-3.5" : "px-6 py-[22px] md:px-10 md:py-[26px]"
      }`}
      style={{ transitionTimingFunction: "var(--ease-out-x)" }}
    >
      <div
        className="relative flex w-full items-center justify-between transition-all duration-500"
        style={
          scrolled
            ? {
                background: "color-mix(in srgb, var(--tone-bg) 92%, transparent)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                borderRadius: "10px",
                padding: "8px 16px",
                border: "1px solid var(--tone-line-soft)",
                boxShadow: "0 2px 20px rgba(10,10,10,0.06)",
              }
            : {}
        }
      >
        <Link href="/regia" aria-label="Regia home" className="no-underline">
          <RegiaWordmark size={scrolled ? 1 : 1.15} />
        </Link>

        <div className="flex items-center gap-6">
          <ByNixe />
          <a
            href={DEMO_HREF}
            className="mono-label whitespace-nowrap no-underline px-4 py-2.5 transition-opacity duration-200 hover:opacity-85"
            style={{ background: "var(--tone-fg)", color: "var(--tone-bg)" }}
          >
            Request a Demo
          </a>
        </div>
      </div>
    </nav>
  );
}

/** The slim product sign-off that sits on the shared Footer. */
function ProductRow() {
  return (
    <div data-tone="ink" className="plate plate-ink">
      <PlateInner>
        <div
          className="flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between"
          style={{ borderTop: "1px solid var(--tone-line)" }}
        >
          <RegiaWordmark size={1.15} />
          <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
            A NIXE product
          </span>
          <Link
            href="/"
            className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
            style={{ color: "var(--tone-fg-3)" }}
          >
            ← Back to NIXE
          </Link>
        </div>
      </PlateInner>
    </div>
  );
}

/* ─── Sections ─── */

function RegiaHero() {
  const stageRef = useRef<HTMLElement>(null);
  const ledgerRef = useRef<HTMLDivElement>(null);
  const [lensOn, setLensOn] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setLensOn(true), LENS_DELAY);
    return () => window.clearTimeout(t);
  }, []);

  // The idle lens wanders the ledger and a little past its foot, where the
  // drawing carries the half of the model no single screen shows.
  const fit = useLensFit(stageRef, ledgerRef, lensOn, { inset: 0.2, below: 56 });

  return (
    <section
      ref={stageRef}
      data-tone="paper"
      className="plate plate-paper relative flex min-h-[92vh] flex-col justify-center overflow-hidden"
      style={REGIA_HERO_PAD}
    >
      <div className="absolute inset-0 blueprint-dot pointer-events-none" />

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
              className="mb-8 uppercase"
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
              <Button href={DEMO_HREF}>Request a Demo</Button>
              <Button href="#modules" variant="outline">
                What it runs
              </Button>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.4, ease: EASE }}
          >
            <div ref={ledgerRef} className="relative">
              <Dimension
                axis="h"
                label={REGIA_LEDGER_DIM}
                delay={0.9}
                style={{ left: 0, right: 0, top: -30 }}
              />
              <BookingLedger />
              <InspectHint on={lensOn} />
            </div>
          </motion.div>
        </div>
      </PlateInner>

      <Lens active={lensOn} radius={fit.radius} wander={fit.wander} label="Beneath · the data model">
        <RegiaHeroSchematic />
      </Lens>
    </section>
  );
}

/** Fine pointers only: on touch the lens wanders and a tap moves it. */
function InspectHint({ on }: { on: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute right-0 hidden items-center gap-2 pointer-fine:md:flex"
      style={{ top: "calc(100% + 20px)", color: "var(--tone-fg-4)" }}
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

function RegiaModules() {
  return (
    <Plate id="modules" tone="bone" index="01">
      <PlateInner>
        <SectionHead
          index="01"
          label="What it runs"
          headline={["Every event,", "end to end."]}
          kicker="Six modules covering the whole life of a booking, from the date being held to the month being closed."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
          {MODULES.map((m, i) => (
            <motion.div
              key={m.num}
              className="pt-7"
              style={{ borderTop: "1px solid var(--tone-line)" }}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.6, delay: (i % 3) * 0.08, ease: EASE }}
            >
              <div className="mono-label mb-5" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
                {m.num} / Module
              </div>
              <h3
                className="mb-4"
                style={{
                  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                  fontSize: "clamp(1.35rem, 2vw, 1.75rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.1,
                  color: "var(--tone-fg)",
                }}
              >
                {m.title}
              </h3>
              <p
                className="mb-6 leading-relaxed"
                style={{ fontSize: "0.95rem", color: "var(--tone-fg-2)" }}
              >
                {m.body}
              </p>
              <ul className="list-none p-0 m-0 flex flex-wrap gap-2">
                {m.points.map((pt) => (
                  <li
                    key={pt}
                    className="mono-label px-2.5 py-1.5"
                    style={{
                      fontSize: "0.55rem",
                      color: "var(--tone-fg-3)",
                      border: "1px solid var(--tone-line)",
                    }}
                  >
                    {pt}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>

        {/* The two screens the office lives in */}
        <motion.div
          className="mt-20 md:mt-24 grid grid-cols-1 lg:grid-cols-[1.3fr_0.7fr] gap-8 items-start"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <RegiaDashboard />
          <RegiaCalendar />
        </motion.div>
        <p
          className="mono-label mt-6 text-center"
          style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}
        >
          Illustrative interface · figures are examples
        </p>
      </PlateInner>
    </Plate>
  );
}

function RegiaProof() {
  return (
    <Plate id="production" tone="ink" index="02">
      <div className="absolute inset-0 blueprint-dot pointer-events-none" />
      <PlateInner className="relative z-10">
        <SectionHead
          index="02"
          label="In production"
          headline={["Not a demo.", "A working office."]}
          kicker="Regia was not designed in the abstract. It was built against a real hall, and changed by the people who use it every week."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-14 lg:gap-24 items-start">
          <div className="flex flex-col gap-7">
            <p
              className="leading-relaxed"
              style={{ fontSize: "clamp(1.15rem, 1.7vw, 1.5rem)", color: "var(--tone-fg)" }}
            >
              A marriage hall in Tamil Nadu has been running its bookings, billing and accounts
              on Regia since 2026. Real dates, real money, real month-ends.
            </p>
            <p
              className="leading-relaxed max-w-[54ch]"
              style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}
            >
              That is where the unglamorous parts came from: per-unit billing on the items that
              vary, advances set as a share of hall rent, an afternoon slot alongside the evening
              one, money fields that step in thousands rather than ones. None of it was on the
              first spec. All of it came back from the owner.
            </p>

            <dl
              className="grid grid-cols-2 gap-y-6 gap-x-8 mt-4 pt-8"
              style={{ borderTop: "1px solid var(--tone-line)" }}
            >
              {FACTS.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1.5">
                  <dt className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}>
                    {k}
                  </dt>
                  <dd className="m-0" style={{ fontSize: "0.95rem", color: "var(--tone-fg)" }}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <motion.blockquote
            className="m-0 p-8"
            style={{ border: "1px solid var(--tone-line)" }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <div className="mono-label mb-6" style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}>
              What changed
            </div>
            <ul className="list-none p-0 m-0 flex flex-col gap-5">
              {[
                "Bills that used to live in a notebook now close with the booking.",
                "The margin on an event is visible before the next one is booked.",
                "Staff enter the day's work. Owners see the month without asking.",
              ].map((line) => (
                <li key={line} className="flex gap-4">
                  <span
                    aria-hidden
                    className="block h-px w-5 shrink-0"
                    style={{ background: "var(--tone-fg-4)", marginTop: "0.7em" }}
                  />
                  <span style={{ fontSize: "0.98rem", color: "var(--tone-fg-2)", lineHeight: 1.6 }}>
                    {line}
                  </span>
                </li>
              ))}
            </ul>
          </motion.blockquote>
        </div>
      </PlateInner>
    </Plate>
  );
}

function RegiaNext() {
  return (
    <Plate id="next" tone="paper" index="03">
      <PlateInner>
        <SectionHead
          index="03"
          label="What's next"
          headline={["One hall proved it.", "Now it scales."]}
          kicker="Regia is being taken from a system that runs one venue to a product that runs many."
          className="mb-14 md:mb-20"
        />

        <div className="flex flex-col">
          {NEXT_UP.map((n, i) => (
            <motion.div
              key={n.num}
              className="grid grid-cols-1 md:grid-cols-[auto_1fr_1.4fr] gap-6 md:gap-12 py-9 items-baseline"
              style={{ borderTop: "1px solid var(--tone-line)" }}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.6, delay: i * 0.09, ease: EASE }}
            >
              <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
                {n.num}
              </span>
              <h3
                style={{
                  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                  fontSize: "clamp(1.3rem, 2.2vw, 2rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.025em",
                  lineHeight: 1.05,
                  color: "var(--tone-fg)",
                }}
              >
                {n.title}
              </h3>
              <p className="leading-relaxed" style={{ fontSize: "0.98rem", color: "var(--tone-fg-2)" }}>
                {n.body}
              </p>
            </motion.div>
          ))}
          <div style={{ borderTop: "1px solid var(--tone-line)" }} />
        </div>
      </PlateInner>
    </Plate>
  );
}

function RegiaCTA() {
  return (
    <Plate id="demo" tone="ink" index="04">
      <div className="absolute inset-0 blueprint-dot pointer-events-none" />
      <PlateInner className="relative z-10">
        <div className="max-w-[46ch]">
          <div className="mono-label mb-8" style={{ color: "var(--tone-fg-3)" }}>
            04 / Request a demo
          </div>
          <DraftHeadline
            as="h2"
            lines={["See it on", "your own dates."]}
            lh={0.95}
            className="uppercase mb-8"
            style={{
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
              fontSize: "clamp(2rem, 4.6vw, 4.4rem)",
              fontWeight: 800,
              letterSpacing: "-0.035em",
              color: "var(--tone-fg)",
            }}
          />
          <p
            className="leading-relaxed mb-11"
            style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}
          >
            Tell us how your hall runs today and we will walk you through Regia against your
            own bookings and your own bill heads. No obligation, and no setup on your side.
          </p>
          <Button href={DEMO_HREF}>Request a Demo</Button>
        </div>
      </PlateInner>
    </Plate>
  );
}

export default function RegiaPage() {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll />
      <RegiaNav />
      <main className="relative">
        <RegiaHero />
        <RegiaModules />
        <RegiaProof />
        <RegiaNext />
        <RegiaCTA />
      </main>
      <ProductRow />
      <Footer sheet="05 / 05" />
    </MotionConfig>
  );
}
