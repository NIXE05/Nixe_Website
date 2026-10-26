/**
 * The reading copy on /clavis (the corridor carries its own captions in
 * corridor/story.ts, and the demos theirs in Try.tsx). Clavis is pre-launch,
 * so the status lines ("Pre-launch", "before launch") are deliberate.
 *
 * Clavis competes with the modern PMS a hotel already runs (the owner's
 * call, 2026-10-19: hotels run modern software and key cards; nobody writes
 * in a book). So the corridor shows Clavis running a modern hotel, and "Why
 * switch" makes the case against the usual modern setup: a PMS with other
 * tools glued round it, and people moving data in between. Three rules hold
 * everywhere:
 *   - No competitor is named. The left column is "the usual setup".
 *   - Claims are what the app does today (~/Developer/nixe/external/clavis/
 *     clavis), plus the two promises the owner stands behind: hosted for the
 *     hotel, and live in days with the team trained. Never claim data
 *     migration or a lower price.
 *   - What isn't built is labelled: WhatsApp guest messaging is "next", AI is
 *     "next", and the WhatsApp and room-QR demos are drawn and say so.
 */

/* ─── 01 · What it runs ───
   The owner's own pitch for each desk (2026-10-25), checked against the app
   on the same day. Two lines were reworded to stay true: Clavis has no lock
   integration, so the key card is the hotel's own and Clavis only "already has
   the room as occupied"; and guests ordering for themselves (a QR code in the
   room, or WhatsApp) is not shipped, so it sits in `next`. Nothing pushes an
   order to the kitchen screen: it checks every few seconds and chimes, so the
   copy never says "instantly". */

export const MODULES_KICKER =
  "Front desk, housekeeping, room service and accounts work on one record. Nothing is typed twice, and nothing waits for a phone call.";

export type Module = {
  key: string;
  area: string;
  title: string;
  body: string;
  points: readonly string[];
  /** Not shipped yet: shown, and labelled "next". */
  next?: string;
  shot: { src: string; alt: string };
};

export const MODULES: readonly Module[] = [
  {
    key: "front-desk",
    area: "Front desk & PMS",
    title: "Scan the passport, hand over the key. Clavis does the typing.",
    body: "One scan of the guest's ID fills the check-in form and the passport details on Form C. Hand over the key card, and Clavis already has the room as occupied, for housekeeping and for the bill.",
    points: ["ID scan into check-in and Form C", "Walk-ins, several rooms at once", "Returning guests found as you type"],
    shot: {
      src: "/apps/clavis/screens/dashboard.png",
      alt: "The Clavis front-desk dashboard: the hotel drawn floor by floor with every room coloured by status, today's arrivals and departures, and revenue charts.",
    },
  },
  {
    key: "housekeeping",
    area: "Housekeeping",
    title: "Every room, one board, zero phone calls.",
    body: "Housekeeping marks rooms ready from their phones, on the same record the front desk reads. No relaying updates, no walking to the desk.",
    points: ["An app for the floor staff", "Cleaning and inspection checklists", "Rooms for today's arrivals first"],
    shot: {
      src: "/apps/clavis/screens/housekeeping.png",
      alt: "The Clavis housekeeping board: every room as a tile coloured by its state (dirty, cleaning, clean, occupied), with today's arrivals and departures beside it.",
    },
  },
  {
    key: "fnb",
    area: "Room service & F&B",
    title: "The kitchen gets the order. The folio gets the charge.",
    body: "Room service lands on the kitchen screen with the room number on it, and the kitchen hears it arrive. Charge it to the room and it goes on the guest's folio, with the GST already split.",
    points: ["Kitchen screen with room numbers", "Charges to the room, GST split", "Restaurant, mini-bar and banquets too"],
    next: "Scan, tap, done: guests order from a QR code in the room, or on WhatsApp, without calling or waiting for someone to pick up.",
    shot: {
      src: "/apps/clavis/screens/fnb-orders.png",
      alt: "Clavis's F&B orders: a room-service order from Room 1002, its items, its total and its status.",
    },
  },
  {
    key: "accounts",
    area: "Accounts",
    title: "From the first charge to the Tally export, the books keep themselves.",
    body: "Room, F&B and laundry charges post to the folio as they happen. GST invoices, payments and the day's collections are tracked, and reports, GSTR-1 and the Tally export are ready when you need them. Nothing re-keyed, nothing waiting for month end.",
    points: ["GSTR-1 ready for the GST portal", "Tally export and daily sales report", "Night audit runs itself at 2 am"],
    shot: {
      src: "/apps/clavis/screens/compliance.png",
      alt: "Clavis's compliance screen: GSTR-1, GSTR-3B and the hotel's other statutory filings, each with how often it is due, its next due date and its status.",
    },
  },
];

/* ─── 03 · Why switch ─── */

export const VERSUS_KICKER =
  "A modern hotel runs on a PMS with half a dozen tools around it, and on people moving the data from one to the next. Clavis was built as one system, to take that work off your team.";

export const VERSUS = [
  {
    topic: "Systems",
    usual: "A PMS, plus a POS and a spreadsheet for the rest",
    clavis: "One system: front desk, rooms, F&B, stores and GST",
  },
  {
    topic: "Learning",
    usual: "A login, and a training plan, for every tool",
    clavis: "Built to need no manual. We train your team anyway.",
  },
  {
    topic: "On the floor",
    usual: "Updates relayed back to the desk",
    clavis: "Housekeeping and owners work from their phones",
  },
  {
    topic: "Accounts",
    usual: "Re-keyed into the accounts by hand",
    clavis: "GST invoices, with GSTR-1 and Tally exports built in",
  },
  {
    topic: "The night",
    usual: "A night auditor to run the end of day",
    clavis: "The night audit runs itself at 2 am",
  },
  {
    topic: "Going live",
    usual: "Months of setup and integrations",
    clavis: "Hosted for you. Live in days, your team trained.",
  },
] as const;

/* ─── 04 · Fewer mistakes ─── */

export const MISTAKES_KICKER =
  "Many hotel errors are copying errors: a name typed twice, a charge keyed in by hand, two systems that disagree. Clavis takes the copying away.";

export const MISTAKES = [
  {
    before: "Typing every guest's ID into the PMS, then again for Form C",
    after: "One scan fills the check-in form and the passport details on Form C",
  },
  {
    before: "Restaurant and laundry charges keyed into the PMS by hand",
    after: "Room, F&B and laundry post to the folio on their own",
  },
  {
    before: "A request remembered by whoever took the call",
    after: "Every request becomes a ticket, routed to the right team",
  },
  {
    before: "The PMS at the desk, a WhatsApp group for housekeeping, a spreadsheet in accounts",
    after: "One record that every team reads and writes",
  },
] as const;

/* ─── 05 · The pilot ─── */

export const EARLY_ACCESS_BODY =
  "We're onboarding a handful of hotels before launch. We host Clavis, set it up and train your team, so you're live in days. No setup fee, no lock-in.";

export const CONTACT_EMAIL = "nixe.cxt@gmail.com";
