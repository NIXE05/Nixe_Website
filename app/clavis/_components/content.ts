/**
 * Every word on /clavis, in one place. Clavis is pre-launch, so the status
 * lines ("Pre-launch", "before launch") are deliberate.
 *
 * The page reads as an ad (the owner's brief, 2026-10-19): one integrated
 * system, then costs, then fewer mistakes, then four features shown working.
 * Feature facts come from the owner's brief and the Clavis app itself
 * (~/Developer/nixe/external/clavis/clavis). Two of the four are not in the
 * app yet: the WhatsApp chatbot and guest-side room-QR ordering. Their
 * visuals are labelled "Illustrative"; the real screens beside them are
 * labelled "From the app".
 */

export const HERO_HEADLINE = ["The Key to", "running it all,", "Intelligently"];

export const HERO_LEDE =
  "Clavis runs the whole hotel as one system: the PMS, a mobile app for your staff, WhatsApp for your guests, inventory, and AI, all working from one live record. Fewer human errors, a smoother stay for every guest, and a lean team that runs the whole property.";

export const HERO_STATUS = "Hospitality PMS · Pre-launch";
export const HERO_TAGS = ["AI-native", "Cloud-based"] as const;

export const META_ITEMS = [
  { label: "All in one", value: "PMS · Mobile app · WhatsApp · Inventory · AI" },
  { label: "Fewer errors", value: "One live record, every team" },
  { label: "Built for India", value: "GST · Form C · UPI" },
] as const;

/* ─── 01 · Why now ─── */

export const WHY_NOW_LEDE =
  "Every year the same property costs more to run, and most of that bill is people doing work a system could do. Clavis automates where it's needed: the night audit, posting charges, routing requests, the morning numbers. A smaller team runs the whole hotel, and the hours it gets back go to the guests.";

/* ─── 02 · Fewer mistakes ─── */

export const MISTAKES_KICKER =
  "Most hotel errors are copying errors: a name typed twice, a charge carried by hand, two registers that disagree. Clavis takes the copying away.";

export const MISTAKES = [
  {
    before: "Typing every guest's ID into the register, then again into Form C",
    after: "One scan fills the check-in form, and Form C with it",
  },
  {
    before: "Restaurant and laundry chits carried to the front desk",
    after: "Room, F&B and laundry post to the folio on their own",
  },
  {
    before: "A request remembered by whoever took the call",
    after: "Every request becomes a ticket, routed to the right team",
  },
  {
    before: "A register at the desk, another in housekeeping, a spreadsheet in accounts",
    after: "One live record that every team reads and writes",
  },
] as const;

/* ─── 03 · WhatsApp ─── */

export const WHATSAPP = {
  kicker: "No app to download, no portal to log into.",
  body: "Guests message the hotel the way they message everyone else. Questions with a known answer, like check-out time, Wi-Fi or breakfast hours, are answered on the spot. Anything that needs a person becomes a ticket for the right team, and the guest hears back when it's done.",
  points: [
    { label: "Instant answers", text: "Check-out, Wi-Fi, breakfast, directions: answered day and night." },
    { label: "Requests become tickets", text: "Towels, cleaning, a repair: routed by type to the team that does it." },
    { label: "The bill on WhatsApp", text: "Checkout without the queue: the invoice arrives in the chat." },
  ],
} as const;

/* ─── 04 · Room QR ─── */

export const ROOM_QR = {
  kicker: "A code in every room. No call, no waiting on the line.",
  body: "A QR card sits in every room. Guests scan it to order food or ask for housekeeping. Each order becomes a ticket for the kitchen or housekeeping, the charge posts to the room, and your team can still pick up the phone to follow up.",
  steps: [
    { num: "01", title: "Scan", text: "The card in the room opens the hotel's own menu. Nothing to install." },
    { num: "02", title: "Order", text: "Food, towels, cleaning, laundry: one tap each." },
    { num: "03", title: "Ticket", text: "The kitchen or housekeeping gets it, with the room number on it." },
    { num: "04", title: "Folio", text: "The charge lands on the room's bill. A call is still one tap away." },
  ],
} as const;

/* ─── 05 · The dashboard ─── */

export const DASHBOARD = {
  kicker: "Fast, calm, and easy on the eyes.",
  body: "No grey grids, no slow loading, no lag at the desk. Clavis opens on the day at a glance: who's arriving, who's leaving, which rooms need cleaning, and how the week is selling, in colours that are as easy to read at 6 am as at midnight.",
  strip: [
    { src: "/apps/clavis/screens/housekeeping.png", label: "Housekeeping", alt: "Clavis housekeeping board: 24 room cards coloured by status, and a guest's cleaning request flagged at the top." },
    { src: "/apps/clavis/screens/inventory.png", label: "Inventory", alt: "Clavis inventory: linen, bath and electrical stock with levels, value and recent movements." },
    { src: "/apps/clavis/screens/statistics.png", label: "Statistics", alt: "Clavis statistics: length of stay, booking lead time, most-booked rooms and room types." },
  ],
} as const;

/* ─── 06 · ID scan ─── */

export const ID_SCAN = {
  kicker: "Form C included.",
  body: "Photograph the guest's ID and Clavis reads it, the QR on an Aadhaar card or the text on a passport. Name, date of birth, nationality, address and document number fill themselves into the check-in form, and for a foreign guest the same details carry straight into Form C. Minutes saved at every check-in, and no typos to fix later.",
  privacy: "Read on the front desk's own computer. The photo isn't sent anywhere to be read.",
} as const;

/** The Night Shift's chapter ledes: what the back office does on its own. */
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

/* ─── 07 · The night shift ───
   The pinned set piece. Its chapters act out the back office running itself, plus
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

/* ─── 08 · Early access ─── */

export const EARLY_ACCESS_BODY =
  "We're onboarding a handful of hotels before launch. No setup fee, no lock-in. Just your property, running on Clavis, with us beside you the whole way.";

export const CONTACT_EMAIL = "nixe.cxt@gmail.com";
