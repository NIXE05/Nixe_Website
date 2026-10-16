/**
 * Every word on /clavis, in one place. This is the copy of the pre-v2 page,
 * carried over intact: Clavis is pre-launch, so the status lines ("Pre-launch",
 * "Coming after launch", "before launch") are deliberate and stay exactly as
 * they are. Nothing here may claim more than this page or /clavis/privacy
 * already states.
 */

export const HERO_HEADLINE = ["The Key to", "running it all,", "Intelligently"];

export const HERO_LEDE =
  "Clavis is an AI-native hotel operating system. It runs reservations, billing, housekeeping and guest messaging across web, mobile and WhatsApp, and only interrupts you when a decision needs a human. The back office runs itself, so a lean team runs the whole property and labour costs stop climbing with it.";

export const HERO_STATUS = "Hospitality PMS · Pre-launch";
export const HERO_TAGS = ["AI-native", "Cloud-based"] as const;

export const META_ITEMS = [
  { label: "All-in-one", value: "PMS · Channels · Finance · CRM" },
  { label: "WhatsApp-first", value: "Guests · Staff · Briefings" },
  { label: "Built for India", value: "GST · Form C · UPI" },
] as const;

/* ─── 01 · Why now ─── */

export const WHY_NOW_LEDE =
  "Running the same property costs more every year, and people are the biggest line on that bill. Clavis takes over the repetitive back-office work that used to need headcount, so a lean team runs the whole hotel and your staff spend their hours where they actually earn revenue: with guests.";

export const WHY_NOW_POINTS = [
  {
    label: "Night audit",
    text: "Closes the day at 1am on its own. No night-shift data entry, no morning reconciliation.",
  },
  {
    label: "Front office",
    text: "Guest replies, confirmations and pre-arrival check-ins are drafted by AI and approved in one tap.",
  },
  {
    label: "Back office",
    text: "Folios, GST filings, rate updates and payroll build themselves from what happens on the floor.",
  },
] as const;

/* ─── 02 · The night shift ───
   The pinned set piece. Its chapters are the Why-now points, acted out, plus
   the morning briefing. Every line is lifted from the copy above and below,
   word for word; nothing here is new copy. `em` is each title's advance
   width in ems (Plus Jakarta Sans 800, -0.04em tracking, uppercase),
   measured in the browser, which is what lets GiantTitle fit it in CSS.
   Re-measure if a title changes. */

export type NightChapter = {
  title: string;
  em: number;
  /** The chapter's time, where the copy names one. */
  time?: string;
  lede: string;
  body: string;
  tags: readonly string[];
  /** A tag that is still a drawing (post-launch): dashed. */
  roadmapTag?: string;
};

/** The plate's name is a section label, not a claim; the rail's note is the page's own honest label. */
export const NIGHT_SHIFT_LABEL = "The night shift";
export const NIGHT_SHIFT_NOTE = "Illustrative · drawn in code";

export const NIGHT_CHAPTERS: NightChapter[] = [
  {
    title: "Back office",
    em: 6.291,
    lede: WHY_NOW_POINTS[2].text,
    body: "Guests scan, order food or service, and the charge posts itself to their room folio.",
    tags: ["Room · F&B · Laundry", "In-room QR"],
  },
  {
    title: "Night audit",
    em: 5.871,
    time: "01:00",
    lede: WHY_NOW_POINTS[0].text,
    body: "GST slabs, HSN codes and GSTR-1/3B exports are built in.",
    tags: ["Folios", "GSTR-1 / 3B"],
  },
  {
    title: "Front office",
    em: 6.826,
    lede: WHY_NOW_POINTS[1].text,
    body: "Switch on the agents: replies, pricing, night audit. Set the guardrails; approve what matters.",
    tags: ["WhatsApp", "Pricing", "Housekeeping"],
    roadmapTag: "Channels · Coming after launch",
  },
  {
    title: "The briefing",
    em: 6.226,
    time: "08:00",
    lede: "You approve with one tap, or let the agents run on their own.",
    body: "Every morning, Clavis reads the last 24 hours for you and writes it in plain English.",
    tags: ["Overnight", "Today", "The numbers", "Needs you"],
  },
];

/* ─── 03 · What it does ─── */

export type Feature = {
  num: string;
  title: string;
  desc: string;
  /** When set, the item is a post-launch roadmap item. */
  roadmap?: string;
};

export const FEATURES_LEDE =
  "One cloud platform replaces the whole stack: PMS, channel manager, revenue, reviews, accounting, payroll and WhatsApp, with every module wired to the next. Throw the rest away.";

export const FEATURES: Feature[] = [
  {
    num: "01",
    title: "An AI that runs the floor",
    desc: "Clavis drafts the replies, prices the rooms and closes the night audit. You approve with one tap, or let the agents run on their own.",
  },
  {
    num: "02",
    title: "One calendar. Every channel.",
    desc: "Booking.com, MakeMyTrip, Expedia, Agoda: rates and availability sync both ways, so there are no double bookings and no manual rate updates.",
    roadmap: "Coming after launch",
  },
  {
    num: "03",
    title: "Your front desk, on WhatsApp",
    desc: "Pre-arrival check-in, room service and express checkout. Guests just text. In-room QR codes let them order without an app, and every charge lands straight on the folio.",
  },
  {
    num: "04",
    title: "Books that close themselves",
    desc: "Folios auto-post room, F&B and laundry. GST slabs, HSN codes and GSTR-1/3B exports are built in. The night audit runs itself at 1am.",
  },
  {
    num: "05",
    title: "Every room, in real time",
    desc: "Housekeeping queues the moment a guest checks out, supervisors assign on mobile, and Clavis flags the rooms with imminent arrivals first.",
  },
  {
    num: "06",
    title: "Every format, one screen",
    desc: "Multi-property from day one, with layouts that adapt to each kind of property: boutique, business, resort or homestay. Occupancy, revenue and guest history, consolidated across the group.",
  },
];

/* ─── 04 · One system ─── */

export const PLATFORM_LEDE =
  "Most hotels run six disconnected tools that never quite agree. Clavis is a single cloud system where reservations, billing, housekeeping, payroll and guest messaging all read and write to the same core, live and in step with each other.";

export const MODULES = [
  "Reservations",
  "Front desk",
  "Housekeeping",
  "Finance",
  "Payroll",
  "Channels",
  "Guest CRM",
  "Reports",
] as const;

export const PLATFORM_POINTS = [
  {
    title: "Cloud-native",
    desc: "Nothing to install, nothing to back up. Open Clavis from the front desk, your phone or home. It's the same live property, always current.",
  },
  {
    title: "Always in sync",
    desc: "A booking, a checkout or a rate change writes once and every module moves with it. No re-keying between systems, no month-end reconciliations that don't match.",
  },
  {
    title: "One data core",
    desc: "Reservations, billing, housekeeping and guest history share a single source of truth, so the number on your dashboard is the number in your books.",
  },
] as const;

/* ─── 05 · Finance & payroll ─── */

export const FINANCE_LEDE =
  "No separate accountant's tool, no payroll spreadsheet. Because billing and staff live inside Clavis, the books and the payslips build themselves from what already happened on the floor.";

export const LEDGERS = [
  {
    label: "Finance",
    title: "Books that keep themselves.",
    lead: "Every charge and payment flows straight into a GST-compliant ledger, so closing the month is a review, not a rebuild.",
    points: [
      "Folios that auto-post room, F&B, laundry and mini-bar as the charges happen",
      "GST-ready: HSN codes, tax slabs and one-click GSTR-1 / 3B exports",
      "UPI and card payments, with split, advance and city-ledger billing",
      "Invoicing, day-book, P&L and outstanding reports on tap",
      "A night audit that closes the day by itself",
    ],
  },
  {
    label: "Payroll",
    title: "Payday without the paperwork.",
    lead: "Attendance from the floor becomes salaries, payslips and statutory filings, all in one place, all reconciled.",
    points: [
      "Staff attendance and shift rosters, from the same app",
      "Salary runs with digital payslips",
      "Statutory built in: PF, ESI and TDS",
      "Tips and service charge, pooled and distributed fairly",
    ],
  },
] as const;

/* ─── 06 · See it work ─── */

export const SHOWCASE_KICKER =
  "A hotel is already chaotic. The software should be the quietest thing in the room: facts where you need them, the AI's suggestions clearly marked.";

export const GUEST_BLOCK = {
  label: "Guest experience",
  title: "Guests text. Clavis replies.",
  body: "No app to download, no portal to log into. Pre-arrival check-in, room service, housekeeping requests and express checkout all happen in the one place every guest already lives: WhatsApp. Clavis answers in seconds and only pulls you in when a request needs a human call.",
  qrLabel: "In-room QR",
  qrBody:
    "A code on the desk. Guests scan, order food or service, and the charge posts itself to their room folio. No call, no paper chit, no front-desk relay.",
};

export const BRIEFING_BLOCK = {
  label: "The morning briefing",
  title: "Never walk in blind again.",
  body: "Every morning, Clavis reads the last 24 hours for you and writes it in plain English: what happened overnight, what's happening today, the numbers, and the handful of things that actually need your decision. No dashboards to dig through. Just the read, and a tap to act.",
};

/* ─── 07 · Built for your property ─── */

export const TEMPLATES_LEDE =
  "A city business hotel and a hillside homestay don't run the same way, so they shouldn't use the same screens. Clavis starts from a template built for your kind of property, then bends to how you actually work.";

export const PROPERTY_TYPES = [
  { name: "Boutique & heritage", note: "Character over count: rich guest profiles, curated rates and personal touches." },
  { name: "Business & city", note: "Fast check-in and checkout, corporate billing, GST invoices and city-ledger accounts." },
  { name: "Resorts & villas", note: "Packages, activities and multiple F&B outlets that all post back to one folio." },
  { name: "Homestays & B&Bs", note: "Lightweight and WhatsApp-first. Run the whole place from a phone." },
  { name: "Serviced apartments", note: "Long-stay rates, monthly billing and recurring housekeeping schedules." },
  { name: "Hostels & groups", note: "Bed-level inventory, shared spaces and group bookings handled cleanly." },
] as const;

/* ─── 08 · How it works ─── */

export const HOW_LEDE =
  "No migration project, no consultant. Most hotels are live the same day they sign up, and running on autopilot within the week.";

export const STEPS = [
  { num: "01", title: "ONBOARD", desc: "Add your rooms, rates and team. No manual, no two-week setup. You're live the same day." },
  { num: "02", title: "CONNECT", desc: "Plug in your OTAs, WhatsApp and payments. Clavis pulls your bookings in and starts syncing." },
  { num: "03", title: "AUTOMATE", desc: "Switch on the agents: replies, pricing, night audit. Set the guardrails; approve what matters." },
  { num: "04", title: "RUN", desc: "Read your morning briefing, clear the few decisions that need you, and run the hotel from your phone." },
] as const;

/* ─── 09 · Early access ─── */

export const EARLY_ACCESS_BODY =
  "We're onboarding a handful of hotels before launch. No setup fee, no lock-in. Just your property, running on Clavis, with us beside you the whole way.";

export const CONTACT_EMAIL = "nixe.cxt@gmail.com";
