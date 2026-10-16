"use client";

import { MotionConfig, motion } from "framer-motion";
import Link from "next/link";

import { Button } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { RegiaCalendar, RegiaDashboard } from "@/components/RegiaScreens";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { SmoothScroll } from "@/components/SmoothScroll";

import { DatesDrawing } from "./DatesDrawing";
import { Drafted } from "./Drafted";
import { HallPlate } from "./hall/HallPlate";
import { ScaleDrawing } from "./ScaleDrawing";
import { SEAM_PAD, Seam } from "./Seam";
import { RegiaHero } from "./RegiaHero";
import { RegiaNav, RegiaWordmark } from "./RegiaNav";
import { RevisionsDrawing } from "./RevisionsDrawing";

/* ─────────────────────────────────────────────────────────────
   Regia. Built on the venue-management system already running at
   a marriage hall in Tamil Nadu (the client is deliberately not
   named), on Regia's own palette: cream paper by day, a warm dark
   by night, the drawing in copper (globals.css, data-theme="regia").

   Sheets, light and dark in turn:
     hero         night   the ledger drafted, and the lens
     01 the hall  night   the set piece: one booking, end to end
     02 modules   paper   what it runs, and the two screens
     03 in prod.  ink     a working office
     04 next      bone    from one hall to many
     05 demo      night   your own dates
     footer       ink     06 / 06
   Where a dark plate meets a light one the two never meet on screen:
   the dark carries on into the light plate's padding with the house
   lights along its edge, and the scroll moves it (Seam.tsx).
   ───────────────────────────────────────────────────────────── */

const DEMO_HREF = "/?intent=regia#contact";
const EASE = [0.22, 1, 0.36, 1] as const;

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

function RegiaModules() {
  return (
    <Plate id="modules" tone="paper" index="02" className="rg-modules" style={{ paddingTop: SEAM_PAD, paddingBottom: SEAM_PAD }}>
      {/* The hall's night drains up out of the top; the office's ink rises
          into the foot. */}
      <Seam edge="top" dark="night" from="hall" />
      <Seam edge="bottom" dark="ink" dots />
      <PlateInner>
        <SectionHead
          index="02"
          label="What it runs"
          headline={["Every event,", "end to end."]}
          kicker="Six modules covering the whole life of a booking, from the date being held to the month being closed."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
          {MODULES.map((m, i) => (
            <motion.div
              key={m.num}
              className="rg-module pt-7"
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
              <p className="mb-6 leading-relaxed" style={{ fontSize: "0.95rem", color: "var(--tone-fg-2)" }}>
                {m.body}
              </p>
              <ul className="list-none p-0 m-0 flex flex-wrap gap-2">
                {m.points.map((pt) => (
                  <li
                    key={pt}
                    className="mono-label px-2.5 py-1.5"
                    style={{ fontSize: "0.55rem", color: "var(--tone-fg-3)", border: "1px solid var(--tone-line)" }}
                  >
                    {pt}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>

        {/* The two screens the office lives in, drafted in: each one's
            drawing first, then the finished screen behind the plotter. */}
        <div className="relative mt-24 md:mt-28 grid grid-cols-1 lg:grid-cols-[1.3fr_0.7fr] gap-8 items-start">
          <div className="relative">
            <Dimension axis="h" label="Dashboard · illustrative" delay={0.1} style={{ left: 0, right: 0, top: -30 }} />
            <Drafted drawing={<RegiaDashboard drawing />}>
              <RegiaDashboard animate={false} />
            </Drafted>
          </div>
          <div className="relative mt-10 lg:mt-0">
            <Dimension axis="h" label="Calendar · Nov 2026" delay={0.3} style={{ left: 0, right: 0, top: -30 }} />
            <Drafted drawing={<RegiaCalendar drawing />} delay={0.3}>
              <RegiaCalendar animate={false} />
            </Drafted>
          </div>
        </div>
        <p className="mono-label mt-6 text-center" style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}>
          Illustrative interface · figures are examples
        </p>
      </PlateInner>
    </Plate>
  );
}

function RegiaProof() {
  return (
    <Plate id="production" tone="ink" index="03">
      <div className="absolute inset-0 blueprint-dot pointer-events-none" />
      <PlateInner className="relative z-10">
        <SectionHead
          index="03"
          label="In production"
          headline={["Not a demo.", "A working office."]}
          kicker="Regia was not designed in the abstract. It was built against a real hall, and changed by the people who use it every week."
          className="mb-14 md:mb-20"
        />

        {/* The story on the left, closing on what changed and the facts; on
            the right the same story drawn, beside the paragraph that lists
            the revisions it marks. */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-14 lg:gap-20 items-start">
          <div className="flex flex-col gap-7">
            <p className="leading-relaxed" style={{ fontSize: "clamp(1.15rem, 1.7vw, 1.5rem)", color: "var(--tone-fg)" }}>
              A marriage hall in Tamil Nadu has been running its bookings, billing and accounts
              on Regia since 2026. Real dates, real money, real month-ends.
            </p>
            <p className="leading-relaxed max-w-[54ch]" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              That is where the unglamorous parts came from: per-unit billing on the items that
              vary, advances set as a share of hall rent, an afternoon slot alongside the evening
              one, money fields that step in thousands rather than ones. None of it was on the
              first spec. All of it came back from the owner.
            </p>

            <motion.div
              className="rg-changed mt-4 pt-8"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.7, ease: EASE }}
            >
              <div className="mono-label mb-6" style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}>
                What changed
              </div>
              <ul className="list-none p-0 m-0 flex flex-col gap-4">
                {[
                  "Bills that used to live in a notebook now close with the booking.",
                  "The margin on an event is visible before the next one is booked.",
                  "Staff enter the day's work. Owners see the month without asking.",
                ].map((line) => (
                  <li key={line} className="flex gap-4">
                    <span aria-hidden className="block h-px w-5 shrink-0" style={{ background: "var(--schem-2)", marginTop: "0.8em" }} />
                    <span style={{ fontSize: "1.02rem", color: "var(--tone-fg)", lineHeight: 1.55 }}>{line}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            <dl className="grid grid-cols-2 gap-y-6 gap-x-8 mt-4 pt-8" style={{ borderTop: "1px solid var(--tone-line)" }}>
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

          {/* The same story, drawn: the form, as the owner revised it. */}
          <div className="rg-rev-wrap">
            <RevisionsDrawing />
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}

function RegiaNext() {
  return (
    <Plate id="next" tone="bone" index="04" style={{ paddingTop: SEAM_PAD, paddingBottom: SEAM_PAD }}>
      <Seam edge="top" dark="ink" dots />
      <Seam edge="bottom" dark="night" from="cta" />
      <PlateInner>
        <SectionHead
          index="04"
          label="What's next"
          headline={["One hall proved it.", "Now it scales."]}
          kicker="Regia is being taken from a system that runs one venue to a product that runs many."
          className="mb-14 md:mb-20"
        />

        <ScaleDrawing />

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
    <Plate id="demo" tone="night" index="05" className="rg-cta">
      <div className="rg-cta-atmos" aria-hidden />
      <PlateInner className="relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_0.9fr] gap-16 lg:gap-20 items-center">
          <div className="max-w-[46ch]">
            <div className="mono-label mb-8" style={{ color: "var(--schem)" }}>
              05 / Request a demo
            </div>
            <DraftHeadline
              as="h2"
              lines={["See it on", "your own dates."]}
              lh={0.95}
              className="rg-cta-h2 uppercase mb-8"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "clamp(2rem, 4.6vw, 4.4rem)",
                fontWeight: 800,
                letterSpacing: "-0.035em",
                color: "var(--tone-fg)",
              }}
            />
            <p className="leading-relaxed mb-11" style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}>
              Tell us how your hall runs today and we will walk you through Regia against your
              own bookings and your own bill heads. No obligation, and no setup on your side.
            </p>
            <Button href={DEMO_HREF}>Request a Demo</Button>
          </div>
          <DatesDrawing />
        </div>
      </PlateInner>
    </Plate>
  );
}

export function RegiaPage() {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll />
      <RegiaNav />
      <main className="relative">
        <RegiaHero />
        <HallPlate />
        <RegiaModules />
        <RegiaProof />
        <RegiaNext />
        <RegiaCTA />
      </main>
      <ProductRow />
      <Footer sheet="06 / 06" />
    </MotionConfig>
  );
}
