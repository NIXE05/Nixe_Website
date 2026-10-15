"use client";

import { AnimatePresence, MotionConfig, motion, useScroll, useTransform } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import { NixeMark } from "@/components/brand/NixeMark";
import { Button } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { Lens } from "@/components/schematic/Lens";
import { SmoothScroll } from "@/components/SmoothScroll";
import { lockScroll } from "@/lib/scroll";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import {
  PICO_HERO,
  PICO_HERO_ASIDE,
  PICO_HERO_CHIP,
  PICO_HERO_H1,
  PICO_HERO_LEDE,
  PICO_HERO_LH,
  PICO_HERO_LINES,
  PICO_HERO_PAD,
  PicoHeroSchematic,
} from "./_components/PicoHeroSchematic";
import { useLensFit } from "@/lib/useLensFit";

/* ─────────────────────────────────────────────────────────────
   Pico — personal finance for iPhone.

   Built on the homepage plate/tone system (like /regia), not the
   older bespoke styling on /clavis and /courtsy.

   Every claim on this page is traceable to the app source at
   NIXE/Internal Projects/iOS - Pico. Two that are easy to get
   wrong if you edit from memory:

   1. Pico DOES make network requests now, and this page said the
      opposite until 2026-09-10. The app fetches the European
      Central Bank's daily reference rates (ECBRateProvider),
      automatically on foreground, once per publication day, and
      the setting DEFAULTS ON. MKLocalSearch runs too, but only
      when the person taps "Search Apple Maps". Neither sends
      anything about the user, and there is still no server of
      ours — that last part is the claim worth making, so plate
      06 makes it and the privacy policy carries the detail.
      Per the user's call, FX is disclosed in the policy and is
      NOT sold as a feature here.
   2. There is still NO price feed. MarketData.swift keeps the
      QuoteProvider seam empty for licensing reasons, so equity
      prices are typed and dated. Do not merge this with the FX
      fact; they have different reasons.
   3. Only four currencies are supported (CAD, INR, SGD, USD),
      deliberately — see SupportedCurrency.swift. Never write
      "any currency" or "150 currencies".

   Widgets ARE shipped (PicoWidgetsExtension is a real embedded
   app-extension target: net worth, cash flow, IOUs, quick add),
   so they belong in the feature list, not in "What's next". The
   financial coach is still unshipped — AI_COACH_PLAN.md defers
   it to 1.1 and GhostChat is not presented in the UI.

   Screenshots are real captures from iPhone 17 Pro on iOS 26.5,
   light mode, status bar pinned to 9:41, using the app's own
   seeded demo data. The four capture-*.png were taken on
   2026-10-05 (iPhone 18 Pro simulator, iOS 27, 9:41) from the
   app's A66 UI test with its PICO_SEED_INBOX sample data.

   Quick Capture (the 2026-10 release, PR #12 in the app repo)
   is checked against Core/Capture/:
     · Siri: LogExpenseIntent + VoicePlan. It asks how you paid
       only until it learns the shop (last five payments there on
       one account), the category only for an unknown shop.
       Transfers and card-bill payments are read back first.
     · Apple Pay and bank SMS need a Shortcuts automation the
       PERSON builds. Pico cannot read Messages or Wallet. Say so.
     · Receipts: VisionKit camera / photo, Vision OCR on device.
     · The on-device model (FoundationModels) only fills fields the
       rules left empty, and a rule-read amount always wins. The
       tips (InsightEngine) still use no model at all.
     · Ask Pico answers spend, budget-left and balance questions.
   Pico Plus exists (yearly, monthly, lifetime). Free is 80
   entries a month from this release (PlusLimits.freeEntries).
   Widgets that ship: Net Worth, This Week, Activity, plus the
   Add Expense control. All Plus; they hide figures under App Lock.

   v2: the hero phones are the page's one lens, a cutaway showing
   where the books live (PicoHeroSchematic). It says only what
   plate 06 and the datasheet already say, and leaves FX out.
   Every phone opens the lightbox on its own set of captures.

   Sheets: hero, 01–08, then the shared Footer as 09 / 09.
   ───────────────────────────────────────────────────────────── */

/** Drop the public TestFlight link here when the build is up; it takes over
 *  every beta CTA on the page. Until then they route to the contact form,
 *  which lands the enquiry already labelled "Pico Beta" (see lib/intent.ts). */
const TESTFLIGHT_URL: string | null = null;

const BETA_HREF = TESTFLIGHT_URL ?? "/?intent=pico#contact";
const BETA_LABEL = TESTFLIGHT_URL ? "Join the TestFlight" : "Request Beta Access";

const EASE = [0.22, 1, 0.36, 1] as const;
/** The lens arrives once the headline has been plotted, not before. */
const LENS_DELAY = 1900;

const SCREENS = [
  { src: "/apps/pico/screen-1.png", label: "Home", note: "Left to spend, what's owed, bills due" },
  { src: "/apps/pico/screen-2.png", label: "Wallet", note: "Every account as a card, in one stack" },
  { src: "/apps/pico/screen-3.png", label: "Transactions", note: "Searchable, filtered, day by day" },
  { src: "/apps/pico/screen-4.png", label: "Plan", note: "Budget pace against the month's clock" },
  { src: "/apps/pico/screen-5.png", label: "Net worth", note: "Assets minus liabilities, over time" },
  { src: "/apps/pico/screen-7.png", label: "Trips", note: "What a trip cost, pinned where it happened" },
] as const;

/* ─── Lightbox sets: every phone on the page opens its own ─── */

type Shot = { src: string; alt: string };

const CAPTURE_SHOTS: Shot[] = [
  {
    src: "/apps/pico/capture-siri.png",
    alt: "Pico home, saying Siri logged $20.00 at Tim Hortons, with three captured spends waiting to check",
  },
  {
    src: "/apps/pico/capture-inbox.png",
    alt: "Pico's review list: an ATM withdrawal, a Starbucks Apple Pay payment and a Swiggy bank message",
  },
  {
    src: "/apps/pico/capture-try.png",
    alt: "Pico reading a bank text: ₹340 to Swiggy, account ending 1234, paid with UPI",
  },
  { src: "/apps/pico/capture-guide.png", alt: "Pico's Apple Pay setup guide, showing it is working" },
];
const DARK_SHOTS: Shot[] = [
  { src: "/apps/pico/dark-home.png", alt: "Pico home in dark mode" },
  { src: "/apps/pico/dark-account.png", alt: "Pico wallet in dark mode" },
];
const TRIP_SHOTS: Shot[] = [
  {
    src: "/apps/pico/screen-6.png",
    alt: "Pico trips globe, showing a flight path to Vancouver and a train to Montreal",
  },
  { src: "/apps/pico/screen-7.png", alt: "Pico Trips" },
];

const SHOT_SETS = {
  screens: { title: "Pico screens", shots: SCREENS.map((s) => ({ src: s.src, alt: `Pico ${s.label}` })) },
  capture: { title: "Pico Quick Capture", shots: CAPTURE_SHOTS },
  dark: { title: "Pico in dark mode", shots: DARK_SHOTS },
  trips: { title: "Pico trips", shots: TRIP_SHOTS },
  keypad: { title: "Pico keypad", shots: [{ src: "/apps/pico/keypad.png", alt: "Pico new-transaction keypad" }] },
} satisfies Record<string, { title: string; shots: Shot[] }>;

type SetKey = keyof typeof SHOT_SETS;
type OpenShots = (set: SetKey, at: number) => void;

const MODULES = [
  {
    num: "01",
    title: "The wallet",
    body: "Twenty-one kinds of account in one stack: cash and debit, chequing, savings and fixed deposits, credit cards, loans, money lent and borrowed, brokerages, and the transit and membership cards that hold value but are not net worth.",
    points: ["Cards, loans, deposits", "Points and passes", "Excluded from net worth"],
  },
  {
    num: "02",
    title: "Entries in seconds",
    body: "A keypad that does arithmetic, so a split bill is typed rather than worked out first. Each entry carries its account, category, currency and note, and can be tagged to the person it was really for, or to the shop it was paid to, without splitting into two rows. Or skip the keypad: say it to Siri, tap Apple Pay, or let your bank's text do it.",
    points: ["Expression keypad", "Foreign currency", "Siri, Apple Pay, bank SMS"],
  },
  {
    num: "03",
    title: "Plan",
    body: "Budgets that show their pace against the month's clock, not just a total. Recurring rules and subscriptions that are confirmed when due rather than posted behind your back. Savings goals that hold money aside without spending it. Trips and events that gather a run of spending into one figure.",
    points: ["Pace, not just totals", "Confirm when due", "Earmarked goals"],
  },
  {
    num: "04",
    title: "Net worth",
    body: "Everything you own minus everything you owe, drawn over time. The line begins where your dated history begins: Pico will not invent a flat past to make an early chart look fuller than the record supports.",
    points: ["Assets and liabilities", "Dated history only", "1M to all-time"],
  },
  {
    num: "05",
    title: "Books",
    body: "Keep personal money and a side business in separate ledgers, with an account shared between them where it genuinely is one account. Exchange rates are held per book, from the European Central Bank's published daily table or typed by hand, and a combined total that cannot be priced says so rather than showing a wrong number.",
    points: ["Several ledgers", "Shared accounts", "Per-book rates"],
  },
  {
    num: "06",
    title: "Nothing lost",
    body: "Deleting moves things to a Recycle Bin. Emptying it is the only real delete in the whole app. And the entire library exports to one JSON file you keep: every ledger, account, transaction, budget, rule, goal, holding and rate.",
    points: ["Soft delete", "One-file export", "Replace or merge"],
  },
  {
    num: "07",
    title: "On the Home Screen",
    body: "Three widgets: net worth, what is left to spend this week, and a square for every day of spending, which opens the keypad when tapped. An Add Expense button sits in Control Center or on the Lock Screen. The widgets read a small summary the app writes as it closes, and with App Lock on they show no figures at all.",
    points: ["Net worth at a glance", "Add Expense control", "Blank under App Lock"],
  },
] as const;

const PRECISION = [
  {
    head: "Numbers line up",
    body: "Tabular figures, so a column of money aligns on the decimal point. Negatives carry accounting parentheses as well as colour, which is what a red-green colourblind reader actually reads.",
  },
  {
    head: "Real minor units",
    body: "Currencies are not all two decimal places, and Pico does not pretend otherwise. Rounding is banker's rounding, applied once, where the arithmetic ends.",
  },
  {
    head: "Prices carry their date",
    body: "There is no market feed. Holding prices are typed by you and stamped with the moment you typed them, and every figure derived from one is labelled with that date. Nothing is dressed up as live.",
  },
  {
    head: "A rate says which day it is from",
    body: "Exchange rates can come from the European Central Bank's published daily table, which is a reference rate set once each business day and not a dealing rate. Pico stores the day the bank published it, not the day it was downloaded, and shows that date. Over a weekend those differ, and a Saturday entry quietly taking Friday's number while claiming to be today's is exactly the error the date is there to prevent.",
  },
  {
    head: "The tips do arithmetic, not guesswork",
    body: "Pico notices things: a subscription that renewed, a budget running hot, a balance heading low. Every line it says traces back to a rule you could read and a sum you could check. No model writes them. Where Pico does use Apple's on-device model, it is only to read a messy sentence or receipt into fields, and an amount the rules can read always beats the model's.",
  },
] as const;

const FACTS = [
  ["Platform", "iPhone · iOS 26"],
  ["Status", "TestFlight beta"],
  ["Price", "Free · Pico Plus is optional"],
  ["Account", "None. There is nothing to sign up for"],
  ["Sync", "Your own private iCloud database"],
  ["Currencies", "CAD · INR · SGD · USD"],
  ["Logging", "Keypad · Siri · Apple Pay · bank SMS · receipts"],
  ["Widgets", "Three, plus an Add Expense control"],
] as const;

const NEXT_UP = [
  {
    num: "01",
    title: "A financial coach that cannot be wrong about money",
    body: "Ask Pico already answers what you spent, what is left and what you owe. Next is the harder question: whether you can afford something, with the figures behind the answer. The arithmetic stays deterministic code over your own ledger; the on-device model only reads the question and phrases the result. A model that does the sums is occasionally confidently wrong, and the failure mode is telling someone they can afford what they cannot.",
  },
  {
    num: "02",
    title: "A licensed price feed, if one earns its place",
    body: "The provider seam is kept whole, so a licensed feed is a single conformance away and no call site changes. Until one is licensed for redistribution, typed prices with an honest date beat borrowed ones with a fake heartbeat.",
  },
] as const;

/* ─── Chrome ─── */

function PicoWordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="inline-flex select-none items-center" style={{ height: size }}>
      <Image
        src="/apps/pico/icon.png"
        alt="Pico"
        width={size}
        height={size}
        className="rounded-[22%]"
        style={{ border: "1px solid var(--tone-line)" }}
      />
      <span
        className="ml-3"
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: `${size * 0.52}px`,
          fontWeight: 800,
          letterSpacing: "0.14em",
          color: "var(--tone-fg)",
        }}
      >
        PICO
      </span>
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
        className="size-[5px] shrink-0 rounded-full"
        style={{ background: "var(--tone-fg)", animation: "blipPulse 2.6s ease-in-out infinite" }}
      />
      {PICO_HERO_CHIP}
    </span>
  );
}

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

function PicoNav() {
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
      className={`plate-paper fixed left-0 right-0 top-0 z-[1000] flex items-center justify-between transition-[padding] duration-500 ${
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
        <Link href="/pico" aria-label="Pico home" className="no-underline">
          <PicoWordmark size={scrolled ? 26 : 30} />
        </Link>

        <div className="flex items-center gap-6">
          <ByNixe />
          <a
            href={BETA_HREF}
            className="mono-label whitespace-nowrap px-4 py-2.5 no-underline transition-opacity duration-200 hover:opacity-85"
            style={{ background: "var(--tone-fg)", color: "var(--tone-bg)" }}
          >
            {BETA_LABEL}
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
          <PicoWordmark size={30} />
          <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
            A NIXE product
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/pico/privacy"
              className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
              style={{ color: "var(--tone-fg-3)" }}
            >
              Privacy
            </Link>
            <Link
              href="/"
              className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
              style={{ color: "var(--tone-fg-3)" }}
            >
              ← Back to NIXE
            </Link>
          </div>
        </div>
      </PlateInner>
    </div>
  );
}

/* ─── Phone ─── */

function Phone({
  src,
  alt,
  width = 250,
  sizes,
  onClick,
  priority = false,
  lift = true,
}: {
  src: string;
  alt: string;
  /** Number for a fixed px width, or any CSS length ("100%") to fill the parent. */
  width?: number | string;
  sizes?: string;
  /** Opens the lightbox. A phone with one is a real button. */
  onClick?: () => void;
  priority?: boolean;
  /** Hover lift. Off under the hero lens, whose drawing would not follow it. */
  lift?: boolean;
}) {
  const style: CSSProperties = {
    width,
    aspectRatio: "1206 / 2622",
    background: "#ECECEC",
    boxShadow:
      "0 30px 70px rgba(10,10,10,0.17), 0 6px 18px rgba(10,10,10,0.08), 0 0 0 1px rgba(10,10,10,0.07)",
  };
  const image = (
    <Image
      src={src}
      alt={alt}
      fill
      priority={priority}
      className="object-cover object-top"
      sizes={sizes ?? (typeof width === "number" ? `${width}px` : "250px")}
    />
  );

  if (!onClick) {
    return (
      <div className="relative shrink-0 overflow-hidden rounded-[13%/6.2%]" style={style}>
        {image}
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      className="relative block shrink-0 cursor-pointer overflow-hidden rounded-[13%/6.2%]"
      style={style}
      aria-label={`${alt}, full size`}
      data-cursor="Expand"
      whileHover={lift ? { y: -10, scale: 1.015 } : undefined}
      transition={{ duration: 0.5, ease: EASE }}
      onClick={onClick}
    >
      {image}
    </motion.button>
  );
}

/* ─── Sections ─── */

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

function PicoHero({ onOpen }: { onOpen: OpenShots }) {
  const stageRef = useRef<HTMLElement>(null);
  const phonesRef = useRef<HTMLDivElement>(null);
  const [lensOn, setLensOn] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setLensOn(true), LENS_DELAY);
    return () => window.clearTimeout(t);
  }, []);

  // The idle lens wanders the phones, not the copy.
  const fit = useLensFit(stageRef, phonesRef, lensOn, { inset: 0.18 });

  return (
    <section
      ref={stageRef}
      data-tone="paper"
      className="plate plate-paper relative flex min-h-[92vh] flex-col justify-center overflow-hidden"
      style={PICO_HERO_PAD}
    >
      <div className="blueprint-dot pointer-events-none absolute inset-0" />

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
              className="mb-8 uppercase"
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
              <Button href={BETA_HREF}>{BETA_LABEL}</Button>
              <Button href="#holds" variant="outline">
                What it holds
              </Button>
            </motion.div>
          </div>

          <motion.div
            ref={phonesRef}
            className={PICO_HERO.phones}
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.4, ease: EASE }}
          >
            <div className={PICO_HERO.phoneA}>
              <Dimension axis="h" label="9 : 19.5" delay={0.9} style={{ left: 0, right: 0, top: -30 }} />
              <Dimension
                axis="v"
                label="iPhone · iOS 26"
                delay={1.05}
                className="hidden md:block"
                style={{ top: 0, bottom: 0, left: -26 }}
              />
              <Phone
                src="/apps/pico/screen-1.png"
                alt="Pico home screen"
                width="100%"
                sizes="(max-width: 640px) 68vw, 244px"
                priority
                lift={false}
                onClick={() => onOpen("screens", 0)}
              />
            </div>
            <div className={PICO_HERO.phoneB} style={{ marginTop: PICO_HERO.drop }}>
              <Phone
                src="/apps/pico/screen-2.png"
                alt="Pico wallet screen"
                width="100%"
                sizes="(max-width: 640px) 46vw, 244px"
                lift={false}
                onClick={() => onOpen("screens", 1)}
              />
              <InspectHint on={lensOn} />
            </div>
          </motion.div>
        </div>
      </PlateInner>

      <Lens active={lensOn} radius={fit.radius} wander={fit.wander} label="Cutaway · where it lives">
        <PicoHeroSchematic ctas={[BETA_LABEL, "What it holds"]} />
      </Lens>
    </section>
  );
}

function PicoModules() {
  return (
    <Plate id="holds" tone="bone" index="01">
      <PlateInner>
        <SectionHead
          index="01"
          label="What it holds"
          headline={["What you own,", "what you owe."]}
          kicker="Seven things Pico does, covering the whole of a month: what you have, what you spend, what you plan, and what it all adds up to."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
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
              <div
                className="mono-label mb-5"
                style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}
              >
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
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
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
      </PlateInner>
    </Plate>
  );
}

const CAPTURE_WAYS = [
  {
    head: "Say it",
    body: "“Hey Siri, log an expense in Pico.” Then talk the way you would to a friend: “I spent $20 at Tim Hortons on a bagel.” Pico files the shop, the category and the note, and asks how you paid only until it has learned how you pay there.",
    tag: "Siri · Action Button",
  },
  {
    head: "Tap to pay",
    body: "An Apple Pay payment becomes an entry the moment you tap. It takes a one-minute automation in the Shortcuts app, which Pico walks you through and then tells you when it is working.",
    tag: "Apple Pay",
  },
  {
    head: "Let the bank tell it",
    body: "In India every debit sends a text, UPI included. Pico reads HDFC, SBI, ICICI, Axis, Kotak and most other banks' messages, ignores credits and one-time passwords, and turns a cash withdrawal into a move to your cash account rather than a spend.",
    tag: "Bank SMS",
  },
  {
    head: "Scan the receipt",
    body: "Point the camera at a receipt and the keypad fills in the total, the shop and the date. It reads the line that says total, not the subtotal or the tax, and the photo is not kept.",
    tag: "Receipts",
  },
] as const;

const CAPTURE_NOTES = [
  [
    "Asks only what is missing",
    "A shop it has never seen gets “What was it for?”. A dinner “with Priya” gets “Split it evenly?”. Two trips at once gets “Which trip?”. Anything you already said is never asked again.",
  ],
  [
    "Nothing slips through",
    "Each source can save straight away or wait for a one-tap check, from the app or the notification. Apple Pay and the bank reporting the same purchase become one entry, and a capture that cannot be saved waits with the reason instead of vanishing.",
  ],
  [
    "Ask it back",
    "“How much did I spend this week?” “How much is left for food?” “What do I owe on my Visa?” Ask Pico answers from the same arithmetic as the screens, and a recap arrives on Sunday evening.",
  ],
] as const;

function PicoCapture({ onOpen }: { onOpen: OpenShots }) {
  return (
    <Plate id="capture" tone="ink" index="02">
      <div className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative z-10">
        <SectionHead
          index="02"
          label="Quick Capture"
          headline={["Say it. Tap it.", "It is logged."]}
          kicker="A budget only works if the entries go in, and typing every one is where most people stop. So Pico takes them however they happen."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 items-start gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
          <div className="flex flex-col">
            {CAPTURE_WAYS.map((w, i) => (
              <motion.div
                key={w.head}
                className="grid grid-cols-1 gap-3 py-7 md:grid-cols-[0.7fr_1.3fr] md:gap-10"
                style={{ borderTop: "1px solid var(--tone-line)" }}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.6, delay: i * 0.07, ease: EASE }}
              >
                <div>
                  <h3
                    style={{
                      fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                      fontSize: "1.2rem",
                      fontWeight: 800,
                      letterSpacing: "-0.015em",
                      lineHeight: 1.15,
                      color: "var(--tone-fg)",
                    }}
                  >
                    {w.head}
                  </h3>
                  <div className="mono-label mt-2" style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}>
                    {w.tag}
                  </div>
                </div>
                <p className="leading-relaxed" style={{ fontSize: "0.97rem", color: "var(--tone-fg-2)" }}>
                  {w.body}
                </p>
              </motion.div>
            ))}
            <div style={{ borderTop: "1px solid var(--tone-line)" }} />
          </div>

          <motion.div
            className="flex items-start justify-center gap-4 sm:gap-5 lg:justify-end"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.85, ease: EASE }}
          >
            <div className="w-[46%] max-w-[230px]">
              <Phone
                src={CAPTURE_SHOTS[0].src}
                alt={CAPTURE_SHOTS[0].alt}
                width="100%"
                sizes="(max-width: 640px) 46vw, 230px"
                onClick={() => onOpen("capture", 0)}
              />
            </div>
            <div className="w-[46%] max-w-[230px]" style={{ marginTop: 56 }}>
              <Phone
                src={CAPTURE_SHOTS[1].src}
                alt={CAPTURE_SHOTS[1].alt}
                width="100%"
                sizes="(max-width: 640px) 46vw, 230px"
                onClick={() => onOpen("capture", 1)}
              />
            </div>
          </motion.div>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-px md:mt-20 md:grid-cols-3" style={{ background: "var(--tone-line)" }}>
          {CAPTURE_NOTES.map(([head, body], i) => (
            <motion.div
              key={head}
              className="p-7 md:p-8"
              style={{ background: "var(--tone-bg)" }}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.6, delay: i * 0.08, ease: EASE }}
            >
              <div className="mono-label mb-3" style={{ color: "var(--tone-fg)", fontSize: "0.6rem" }}>
                {head}
              </div>
              <p className="leading-relaxed" style={{ fontSize: "0.93rem", color: "var(--tone-fg-2)" }}>
                {body}
              </p>
            </motion.div>
          ))}
        </div>

        <motion.div
          className="mt-16 grid grid-cols-1 items-center gap-12 pt-14 md:mt-20 lg:grid-cols-[1.1fr_0.9fr]"
          style={{ borderTop: "1px solid var(--tone-line)" }}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <div>
            <div className="mono-label mb-5" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
              Read on your iPhone
            </div>
            <h3
              className="mb-5"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "clamp(1.5rem, 2.6vw, 2.2rem)",
                fontWeight: 800,
                letterSpacing: "-0.025em",
                lineHeight: 1.05,
                color: "var(--tone-fg)",
              }}
            >
              Only the spend is kept
            </h3>
            <p className="max-w-[48ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              A bank message carries your balance and a reference number as well as the spend.
              Pico reads it on the phone, keeps the amount, the payee, the date and the
              account&rsquo;s last digits, and lets the rest go. It cannot open your messages
              or your Wallet by itself: it only ever sees what an automation you built hands
              it, and you can try any message in the app first to see exactly what it reads.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button href="/pico/privacy#capture" variant="outline">
                How capture handles your data
              </Button>
            </div>
          </div>
          <div className="flex items-start justify-center gap-4 sm:gap-5 lg:justify-end">
            <div className="w-[45%] max-w-[210px]">
              <Phone
                src={CAPTURE_SHOTS[2].src}
                alt={CAPTURE_SHOTS[2].alt}
                width="100%"
                sizes="(max-width: 640px) 45vw, 210px"
                onClick={() => onOpen("capture", 2)}
              />
            </div>
            <div className="w-[45%] max-w-[210px]" style={{ marginTop: 48 }}>
              <Phone
                src={CAPTURE_SHOTS[3].src}
                alt={CAPTURE_SHOTS[3].alt}
                width="100%"
                sizes="(max-width: 640px) 45vw, 210px"
                onClick={() => onOpen("capture", 3)}
              />
            </div>
          </div>
        </motion.div>
      </PlateInner>
    </Plate>
  );
}

function PicoScreens({ onOpen }: { onOpen: OpenShots }) {
  const railRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({
    target: railRef,
    offset: ["start end", "end start"],
  });
  // A staggered collage, not a row that should align — the one place per-item
  // drift is wanted (same exception the Shipped phones are kept for). Kept
  // modest so the captions below stay on a readable band.
  const drift = [
    useTransform(scrollYProgress, [0, 1], [18, -18]),
    useTransform(scrollYProgress, [0, 1], [34, -4]),
    useTransform(scrollYProgress, [0, 1], [8, -26]),
    useTransform(scrollYProgress, [0, 1], [30, -8]),
    useTransform(scrollYProgress, [0, 1], [14, -22]),
    useTransform(scrollYProgress, [0, 1], [26, -12]),
  ];

  return (
    <Plate id="screens" tone="paper" index="03" className="overflow-hidden">
      <PlateInner>
        <SectionHead
          index="03"
          label="Screens"
          headline={["Light by day.", "Black by night."]}
          kicker="Real screenshots from the build, not renders. Tap any one to see the set full size."
          className="mb-14 md:mb-20"
        />

        {/* Wraps rather than scrolls. An `overflow-x-auto` rail this wide swallows
            the wheel: with lenis driving the page, a visitor scrolling with the
            cursor over the phones stops dead. Percentage widths give 2 / 3 / 5
            phones per row instead. */}
        <div
          ref={railRef}
          className="flex flex-wrap items-start justify-center gap-x-5 gap-y-12 pb-14 md:gap-x-7"
        >
          {SCREENS.map((s, i) => (
            <motion.div
              key={s.src}
              style={{ y: reduced ? 0 : drift[i] }}
              className="w-[43%] max-w-[218px] sm:w-[29%] lg:w-[14.6%]"
            >
              <Phone
                src={s.src}
                alt={`Pico ${s.label}`}
                width="100%"
                sizes="(max-width: 640px) 43vw, (max-width: 1024px) 29vw, 190px"
                onClick={() => onOpen("screens", i)}
              />
              <div className="mt-5">
                <div className="mono-label" style={{ color: "var(--tone-fg-2)", fontSize: "0.58rem" }}>
                  {s.label}
                </div>
                <p className="mt-1.5 leading-snug" style={{ fontSize: "0.82rem", color: "var(--tone-fg-4)" }}>
                  {s.note}
                </p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Dark mode is a first-class citizen, not a filter over the light one. */}
        <motion.div
          className="mt-20 grid grid-cols-1 items-center gap-12 pt-14 md:mt-24 lg:grid-cols-[0.9fr_1.1fr]"
          style={{ borderTop: "1px solid var(--tone-line)" }}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <div>
            <div className="mono-label mb-5" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
              Dark mode
            </div>
            <h3
              className="mb-5"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "clamp(1.5rem, 2.6vw, 2.2rem)",
                fontWeight: 800,
                letterSpacing: "-0.025em",
                lineHeight: 1.05,
                color: "var(--tone-fg)",
              }}
            >
              True black, warm ink
            </h3>
            <p className="max-w-[46ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              Dark mode is drawn, not inverted. The canvas goes to true black so an OLED
              screen actually switches those pixels off, while surfaces lift in a navy that
              is mixed from the same ink as the light palette. The money colours hold their
              meaning in both: sage for in, clay for out.
            </p>
          </div>

          <div className="flex items-start justify-center gap-4 sm:gap-5 lg:justify-end">
            <div className="w-[45%] max-w-[210px]">
              <Phone
                src={DARK_SHOTS[0].src}
                alt={DARK_SHOTS[0].alt}
                width="100%"
                sizes="(max-width: 640px) 45vw, 210px"
                onClick={() => onOpen("dark", 0)}
              />
            </div>
            <div className="w-[45%] max-w-[210px]" style={{ marginTop: 48 }}>
              <Phone
                src={DARK_SHOTS[1].src}
                alt={DARK_SHOTS[1].alt}
                width="100%"
                sizes="(max-width: 640px) 45vw, 210px"
                onClick={() => onOpen("dark", 1)}
              />
            </div>
          </div>
        </motion.div>
      </PlateInner>
    </Plate>
  );
}

function PicoTrips({ onOpen }: { onOpen: OpenShots }) {
  return (
    <Plate id="trips" tone="ink" index="04">
      <div className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative z-10">
        <SectionHead
          index="04"
          label="Trips"
          headline={["A holiday is", "not a folder."]}
          kicker="Group a run of spending into one figure, and see it on the planet it happened on."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[1fr_0.85fr] lg:gap-20">
          <div className="flex flex-col gap-7">
            <p
              className="leading-relaxed"
              style={{ fontSize: "clamp(1.15rem, 1.7vw, 1.5rem)", color: "var(--tone-fg)" }}
            >
              Tag a trip and Pico draws it: a pin where you went, and a path in the style you
              travelled. Flights arc over the earth. Cars, trains and ships run along the
              ground, each in its own line. The globe turns by itself from country to country,
              or you can take it in your hand and spin it.
            </p>

            <p className="max-w-[54ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              It is a <strong style={{ color: "var(--tone-fg)" }}>grouping, not a bucket</strong>.
              An entry keeps its account, its category and its place, and simply also belongs
              to a trip. So the Kyoto total is a sum of the same rows already counting toward
              Food &amp; Drink and toward the travel card. Nothing is moved and nothing is
              counted twice, and taking an entry back out changes nothing else about it.
            </p>

            <p className="max-w-[54ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              Give it dates and it does the filing for you: everything logged while the trip is
              running joins it by itself, and anything already logged inside those days can be
              swept up in one tap. A trip can carry its own budget in its own currency, because
              a Europe budget is set in euros. And it does not have to be travel at all. A
              wedding, a renovation and a course all behave the same way.
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button href="/pico/privacy" variant="outline">
                How the map data works
              </Button>
            </div>
          </div>

          <motion.div
            className="flex justify-center lg:justify-end"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.85, ease: EASE }}
          >
            <div className="w-[72%] max-w-[300px] sm:w-[58%]">
              <Phone
                src={TRIP_SHOTS[0].src}
                alt={TRIP_SHOTS[0].alt}
                width="100%"
                sizes="(max-width: 640px) 72vw, 300px"
                onClick={() => onOpen("trips", 0)}
              />
            </div>
          </motion.div>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-px md:mt-20 md:grid-cols-3" style={{ background: "var(--tone-line)" }}>
          {[
            [
              "The earth is a photograph",
              "NASA's Blue Marble, which is public domain, wrapped on a sphere you can spin, tilt and pinch. It is the one photographic object in an otherwise typeset app.",
            ],
            [
              "3,274 cities, built in",
              "Countries and cities ship inside the app, from the public-domain Natural Earth data, so picking a destination works with no signal at all. Apple Maps is there for the ski town the list does not have, and only when you ask for it.",
            ],
            [
              "It never asks where you are",
              "A destination is one you chose from a list or typed into a search. Pico requests no location permission and cannot read your position, so the only places on your globe are the ones you put there.",
            ],
          ].map(([head, body], i) => (
            <motion.div
              key={head}
              className="p-7 md:p-8"
              style={{ background: "var(--tone-bg)" }}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.6, delay: i * 0.08, ease: EASE }}
            >
              <div className="mono-label mb-3" style={{ color: "var(--tone-fg)", fontSize: "0.6rem" }}>
                {head}
              </div>
              <p className="leading-relaxed" style={{ fontSize: "0.93rem", color: "var(--tone-fg-2)" }}>
                {body}
              </p>
            </motion.div>
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

function PicoPrecision() {
  return (
    <Plate id="precision" tone="bone" index="05">
      <div className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative z-10">
        <SectionHead
          index="05"
          label="How it counts"
          headline={["Nothing it", "cannot prove."]}
          kicker="Most finance apps are judged on what they show you. Pico is built around what it refuses to show you."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 items-start gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-24">
          <div className="flex flex-col">
            {PRECISION.map((p, i) => (
              <motion.div
                key={p.head}
                className="grid grid-cols-1 gap-3 py-8 md:grid-cols-[0.8fr_1.2fr] md:gap-10"
                style={{ borderTop: "1px solid var(--tone-line)" }}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.6, delay: i * 0.07, ease: EASE }}
              >
                <h3
                  style={{
                    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                    fontSize: "1.15rem",
                    fontWeight: 800,
                    letterSpacing: "-0.015em",
                    lineHeight: 1.15,
                    color: "var(--tone-fg)",
                  }}
                >
                  {p.head}
                </h3>
                <p className="leading-relaxed" style={{ fontSize: "0.97rem", color: "var(--tone-fg-2)" }}>
                  {p.body}
                </p>
              </motion.div>
            ))}
            <div style={{ borderTop: "1px solid var(--tone-line)" }} />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <div className="p-8" style={{ border: "1px solid var(--tone-line)" }}>
              <div className="mono-label mb-7" style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}>
                Datasheet
              </div>
              <dl className="grid grid-cols-1 gap-y-6">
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

            <div className="mt-8 flex items-start gap-5">
              <Image
                src="/apps/pico/mascot-coin.png"
                alt=""
                aria-hidden
                width={72}
                height={102}
                className="shrink-0"
                style={{ height: "auto" }}
              />
              <p className="leading-relaxed" style={{ fontSize: "0.9rem", color: "var(--tone-fg-3)" }}>
                The ghost is the one place Pico speaks up. It only ever says something a rule
                detected and a sum can prove, which is why it is allowed to be charming.
              </p>
            </div>
          </motion.div>
        </div>
      </PlateInner>
    </Plate>
  );
}

function PicoPrivate() {
  return (
    <Plate id="private" tone="paper" index="06">
      <PlateInner>
        <SectionHead
          index="06"
          label="Private by architecture"
          headline={["We never receive", "any of it."]}
          kicker="Not a policy promise you are asked to take on trust. There is no NIXE Labs server for Pico to reach, and nothing in the app that would send a ledger anywhere."
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 items-start gap-14 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div className="flex flex-col gap-7">
            <p
              className="leading-relaxed"
              style={{ fontSize: "clamp(1.15rem, 1.7vw, 1.5rem)", color: "var(--tone-fg)" }}
            >
              No analytics SDK, no crash reporter, no advertising identifier, no third-party
              code of any kind. Nothing to opt out of, because none of it was ever switched
              on. Every request the app makes only reads: it downloads, and it uploads
              nothing.
            </p>
            <p className="max-w-[54ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              There is no Pico account, so there is nothing to sign up for and nothing for us
              to hold. Your books live on your device. If you are signed into iCloud they also
              mirror to your <strong style={{ color: "var(--tone-fg)" }}>own private CloudKit
              database</strong>. That is Apple&rsquo;s infrastructure, sitting under your Apple
              Account, and we cannot read it. We run no servers for this app.
            </p>
            <p className="max-w-[54ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              The app asks for three permissions, each only when you reach for the feature
              behind it: Face ID, if you turn the lock on; notifications, for a daily nudge, a
              captured spend to check, or a Sunday recap; and the camera, if you scan a
              receipt. Notifications are scheduled by your own phone. A captured spend or the
              recap can show an amount on the Lock Screen, and with App Lock on none of them do.
            </p>
            <p className="max-w-[54ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              Quick Capture keeps the same line. A bank message, an Apple Pay payment or a
              receipt is read on your iPhone, and only the spend is kept: amount, payee, date
              and an account&rsquo;s last digits, never the message itself. Pico cannot read
              your messages or your Wallet on its own; it sees only what an automation you set
              up hands it.
            </p>
            <p className="max-w-[54ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              Pico is not a sealed box, and the privacy policy says exactly where it is not.
              It reads a published exchange-rate table, it can ask Apple Maps to find a place
              you typed, and it hands its two links to Safari. All three are listed there in
              full, with what each one sends, which is nothing about you.
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Button href="/pico/privacy" variant="outline">
                Read the privacy policy
              </Button>
            </div>
          </div>

          <div className="flex flex-col">
            {[
              ["No account", "Nothing to create, nothing to recover, nothing to breach."],
              ["No tracking", "The privacy manifest declares zero tracking domains and zero collected data types."],
              ["No third-party SDKs", "SwiftUI, SwiftData and Apple frameworks. Nothing else is linked in."],
              ["Nothing is uploaded", "No request the app makes carries a body. Your entries are read from the device and written back to it."],
              ["Read on your iPhone", "Bank texts, Apple Pay details and receipts are understood on the device, with Apple's on-device model where it is available. Nothing is sent to read them."],
              ["Your iCloud, not ours", "Sync runs through your private CloudKit database. We have no access to it."],
              ["Your data, exportable", "One JSON file with everything in it, whenever you want it, without asking us."],
              ["Sync is not backup", "iCloud copies deletions too. Pico says so on the first run, and again in Settings."],
            ].map(([head, body], i) => (
              <motion.div
                key={head}
                className="flex gap-6 py-6"
                style={{ borderTop: "1px solid var(--tone-line)" }}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: i * 0.06, ease: EASE }}
              >
                <span
                  aria-hidden
                  className="mt-[0.45em] block h-px w-6 shrink-0"
                  style={{ background: "var(--tone-fg-4)" }}
                />
                <div>
                  <div
                    className="mono-label mb-2"
                    style={{ color: "var(--tone-fg)", fontSize: "0.6rem" }}
                  >
                    {head}
                  </div>
                  <p className="leading-relaxed" style={{ fontSize: "0.93rem", color: "var(--tone-fg-2)" }}>
                    {body}
                  </p>
                </div>
              </motion.div>
            ))}
            <div style={{ borderTop: "1px solid var(--tone-line)" }} />
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}

function PicoNext() {
  return (
    <Plate id="next" tone="bone" index="07">
      <PlateInner>
        <SectionHead
          index="07"
          label="What's next"
          headline={["Planned.", "Not shipped."]}
          kicker="None of this is in the beta. It is listed here so you can see where Pico is going, not what it already does."
          className="mb-14 md:mb-20"
        />

        <div className="flex flex-col">
          {NEXT_UP.map((n, i) => (
            <motion.div
              key={n.num}
              className="grid grid-cols-1 items-baseline gap-6 py-9 md:grid-cols-[auto_1fr_1.4fr] md:gap-12"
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
                  fontSize: "clamp(1.2rem, 2vw, 1.7rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.025em",
                  lineHeight: 1.08,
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

function PicoCTA({ onOpen }: { onOpen: OpenShots }) {
  return (
    <Plate id="beta" tone="ink" index="08">
      <div className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative z-10">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
          <div className="max-w-[46ch]">
            <div className="mono-label mb-8" style={{ color: "var(--tone-fg-3)" }}>
              08 / {BETA_LABEL}
            </div>
            <DraftHeadline
              as="h2"
              lines={["Try it on", "your own month."]}
              lh={0.95}
              className="mb-8 uppercase"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "clamp(2rem, 4.6vw, 4.4rem)",
                fontWeight: 800,
                letterSpacing: "-0.035em",
                color: "var(--tone-fg)",
              }}
            />
            <p className="mb-11 leading-relaxed" style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}>
              Pico is in a private TestFlight beta on iOS 26. Tell us how you keep track of
              your money today and we will send you a build. It is free to use, Pico Plus is
              optional, and nothing you enter reaches us.
            </p>
            <Button href={BETA_HREF}>{BETA_LABEL}</Button>
          </div>

          <motion.div
            className="flex justify-center lg:justify-end"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            <div className="w-[70%] max-w-[252px] sm:w-[60%] lg:w-full">
              <Phone
                src={SHOT_SETS.keypad.shots[0].src}
                alt={SHOT_SETS.keypad.shots[0].alt}
                width="100%"
                sizes="(max-width: 640px) 70vw, 252px"
                onClick={() => onOpen("keypad", 0)}
              />
            </div>
          </motion.div>
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── Lightbox ─── */

function Lightbox({ set, startAt, onClose }: { set: SetKey; startAt: number; onClose: () => void }) {
  const { title, shots } = SHOT_SETS[set];
  const ordered = [...shots.slice(startAt), ...shots.slice(0, startAt)];
  const n = ordered.length;
  const closeRef = useRef<HTMLButtonElement>(null);

  // A modal the page cannot scroll behind, that Escape closes, and that hands
  // focus to its close control and back to the phone that opened it. The
  // close control is its only focusable element, so Tab stays on it.
  useEffect(() => {
    lockScroll(true);
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        e.preventDefault();
        closeRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lockScroll(false);
      previous?.focus?.();
    };
  }, [onClose]);

  // Columns follow the set: a pair sits side by side, a single shot alone.
  const cols = { "--c1": Math.min(n, 2), "--c2": Math.min(n, 3), "--c3": Math.min(n, 5) } as CSSProperties;

  // Two layers: a shell that does not scroll, holding the close control, and
  // a scroll area inside it. The shell's backdrop-filter makes it the
  // containing block for anything `fixed` inside it, so a close button inside
  // the scroll area would scroll away, and the tiles (later, and positioned)
  // would paint over it, which on a phone hid it completely. `my-auto` centres
  // the grid when it fits and top-aligns it when it does not, where
  // `items-center` would push its first row out of reach.
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="plate-paper fixed inset-0 z-[10000]"
      style={{
        background: "color-mix(in srgb, var(--tone-bg) 97%, transparent)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="absolute inset-0 flex items-start justify-center overflow-y-auto overscroll-contain p-6 md:p-10"
      >
        <div
          className="my-auto w-full"
          style={{ maxWidth: `min(64rem, ${n * 340 + (n - 1) * 20}px)` }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="grid grid-cols-[repeat(var(--c1),minmax(0,1fr))] gap-5 pt-14 md:grid-cols-[repeat(var(--c2),minmax(0,1fr))] md:pt-8 lg:grid-cols-[repeat(var(--c3),minmax(0,1fr))]"
            style={cols}
          >
            {ordered.map((s, i) => (
              <motion.div
                key={s.src}
                className="relative overflow-hidden rounded-[20px]"
                style={{ aspectRatio: "1206 / 2622", boxShadow: "0 8px 32px rgba(10,10,10,0.1)" }}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }}
              >
                <Image
                  src={s.src}
                  alt={s.alt}
                  fill
                  className="object-cover object-top"
                  sizes="(max-width: 768px) 45vw, 340px"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute right-6 top-6 z-10 flex h-12 w-12 items-center justify-center text-nixe-ink/40 transition-colors duration-200 hover:text-nixe-ink md:right-10 md:top-10"
        style={{ background: "var(--tone-bg)", border: "1px solid var(--tone-line)" }}
        aria-label="Close screenshots"
      >
        ✕
      </button>
    </motion.div>
  );
}

export default function PicoPage() {
  const [lightbox, setLightbox] = useState<{ set: SetKey; at: number } | null>(null);
  const open = useCallback<OpenShots>((set, at) => setLightbox({ set, at }), []);
  const close = useCallback(() => setLightbox(null), []);

  // Portal only after mount, so the server render and the first client
  // render agree.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll />
      <PicoNav />
      <main className="relative">
        <PicoHero onOpen={open} />
        <PicoModules />
        <PicoCapture onOpen={open} />
        <PicoScreens onOpen={open} />
        <PicoTrips onOpen={open} />
        <PicoPrecision />
        <PicoPrivate />
        <PicoNext />
        <PicoCTA onOpen={open} />
      </main>
      <ProductRow />
      <Footer sheet="09 / 09" />

      {/* Portal: the lightbox is position:fixed and must not be trapped by the
          transformed ancestors the parallax phones create. */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {lightbox !== null && (
              <Lightbox set={lightbox.set} startAt={lightbox.at} onClose={close} />
            )}
          </AnimatePresence>,
          document.body,
        )}
    </MotionConfig>
  );
}
