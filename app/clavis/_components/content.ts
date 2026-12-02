/**
 * The reading copy on /clavis (Clavis Hotel carries its own captions in
 * marina/, and the demos theirs in Try.tsx and AskClavis.tsx). Clavis is
 * pre-launch, so the status lines ("Pre-launch", "before launch") are
 * deliberate.
 *
 * Clavis competes with the modern PMS a hotel already runs (the owner's
 * call, 2026-10-19: hotels run modern software and key cards; nobody writes
 * in a book). So the page shows Clavis running a modern hotel, and "Why
 * switch" makes the case against the usual modern setup: a PMS with other
 * tools glued round it, and people moving data in between. Three rules hold
 * everywhere:
 *   - No competitor is named. The left column is "the usual setup".
 *   - Claims are what the app does today (~/Developer/nixe/external/clavis/
 *     clavis), plus the two promises the owner stands behind: hosted for the
 *     hotel, and live in days with the team trained. Never claim data
 *     migration or a lower price.
 *   - What isn't built is labelled; a QR code in the room is "next". The
 *     WhatsApp concierge is on production but, the owner's call on 2026-11-19,
 *     not on /clavis for now: requests and room service go through the desk.
 *     The room-QR demo is drawn and says so. Clavis Assistant (Ask Clavis, Show me,
 *     Do it for me) is on develop, not production: the owner's call
 *     (2026-11-13) is that it "comes with the pilot", and the page says so
 *     wherever it appears. No AI writes an owner brief.
 *   - Nothing reaches another screen "instantly" or "in real time": the front
 *     desk sees housekeeping's change when its board loads, and the kitchen
 *     screen looks for orders every 5 s, the KDS every 10 ("in seconds").
 *
 * The four screens below are real captures of Clavis Test Hotel (develop,
 * 2026-11-13), with every person's name swapped for a fictional one and, at
 * the owner's call, the "night never closed" banner and the overdue-filings
 * chip hidden in the page before the shot.
 */

/* ─── 01 · What it runs ───
   The owner's storyline (2026-11-15), the same voice as the night's captions
   above it, checked against the app's production branch the same day. Kept
   true where the brief ran ahead of the app: the key card is the hotel's own
   (Clavis has no lock integration), so the room "already shows as occupied";
   housekeeping's update is on "the same shared board", not "in real time";
   the kitchen has an order "in seconds", not "instantly"; and the QR code in
   the room sits in `next`. (Since 2026-11-19 room service is ordered at the desk: no WhatsApp on /clavis for now.)
   Clavis Assistant leads (the owner's call, 2026-11-15: "that AI feature
   should be the first one"), labelled "comes with the pilot" as everywhere;
   its row took the place of the Ask Clavis plate, and its ticks are that
   plate's promises. */

export const MODULES_KICKER =
  "Clavis Assistant in the search bar, and front desk, housekeeping, room service and accounts on one record. Nothing is typed twice, and nothing waits for a phone call. Each screen below is the app's own: press what glows.";

export type Module = {
  key: string;
  area: string;
  title: string;
  body: string;
  points: readonly string[];
  /** Built, not in production yet: "comes with the pilot". */
  pilot?: boolean;
  /** Not shipped yet: shown, and labelled "next". */
  next?: string;
  shot: { src: string; alt: string };
};

export const MODULES: readonly Module[] = [
  {
    key: "assistant",
    area: "Clavis Assistant",
    pilot: true,
    title: "Ask it. It shows you, or does it.",
    body: "The search bar on every page is its front door. Ask in plain words, and Clavis answers from your hotel's own records, lights each button for you to press, or fills the form in on your screen.",
    points: ["Acts only as you, at your hotel", "Money, check-in and check-out: it shows you, you press", "Nothing is saved until you say yes"],
    shot: {
      src: "/apps/clavis/screens/dashboard.png",
      alt: "The Clavis front-desk dashboard, with Clavis Assistant in its search bar: Search, or ask Clavis.",
    },
  },
  {
    key: "front-desk",
    area: "Front desk & PMS",
    title: "Scan the passport, hand over the key. Clavis does the typing.",
    body: "One scan of the guest's ID fills in the check-in form and the passport details Form C needs. Hand over the key card, and the room already shows as occupied, for housekeeping and for the bill.",
    points: ["ID scan into check-in and Form C", "Walk-ins, several rooms at once", "Returning guests found as you type"],
    shot: {
      src: "/apps/clavis/screens/dashboard.png",
      alt: "The Clavis front-desk dashboard: the hotel drawn floor by floor with every room coloured by status, today's arrivals and departures, and revenue charts.",
    },
  },
  {
    key: "housekeeping",
    area: "Housekeeping",
    title: "Every room accounted for. Every update on one board.",
    body: "Housekeeping staff update room statuses from their phones. Once a room is cleaned and ready, the front desk sees it on the same shared board. No phone calls, no follow-ups, no trips to the front desk.",
    points: ["An app for the floor staff", "Cleaning and inspection checklists", "Rooms for today's arrivals first"],
    shot: {
      src: "/apps/clavis/screens/housekeeping.png",
      alt: "The Clavis housekeeping board: every room as a tile coloured by its state (dirty, cleaning, clean, occupied), with today's arrivals and departures beside it.",
    },
  },
  {
    key: "fnb",
    area: "Room service & F&B",
    title: "One call, and the kitchen has the order in seconds.",
    body: "A guest calls down and the desk puts the order in from the Rooms panel. It reaches the kitchen screen with the room number attached, the kitchen hears it arrive, and the charge goes on the guest's folio by itself, with the GST already split.",
    points: ["Room service ordered at the desk", "Kitchen screen with room numbers", "Restaurant, mini-bar and banquets too"],
    next: "Scan, tap, done: a QR code in the room opens the same menu.",
    shot: {
      src: "/apps/clavis/screens/fnb-orders.png",
      alt: "Clavis's kitchen screen: room-service and restaurant orders on the line, each with its room or table, its items and a Fire button.",
    },
  },
  {
    key: "accounts",
    area: "Accounts",
    title: "From the first charge to the final ledger, your hotel's books keep themselves.",
    body: "Every room, F&B and laundry charge flows into one set of accounts as it happens. GST invoices, payments and the day's collections are tracked automatically, and reports, GSTR-1 and the Tally export are ready whenever you need them. Nothing is re-entered, and nothing waits for month end.",
    points: ["GSTR-1 ready for the GST portal", "Tally export and daily sales report", "Night audit runs itself at 2 am"],
    shot: {
      src: "/apps/clavis/screens/accounts.png",
      alt: "Clavis's Accountant: the month's books (profit and loss, sales register, bank collections, outstanding receivables), outlet sales and stock reports, with tabs for ledgers, the day book, the Tally feed and statutory returns.",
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
    before: "The PMS at the desk, a group chat for housekeeping, a spreadsheet in accounts",
    after: "One record that every team reads and writes",
  },
] as const;

/* ─── 06 · The pilot ─── */

export const EARLY_ACCESS_BODY =
  "We're onboarding a handful of hotels before launch. We host Clavis, set it up and train your team, so you're live in days. No setup fee, no lock-in.";

/** The owner's call (2026-11-13): Clavis Assistant is on develop, not production, and comes with the pilot. */
export const EARLY_ACCESS_ASSISTANT =
  "Clavis Assistant comes with the pilot: ask it in the search bar, and it shows you the way or does the job on your screen.";

export const CONTACT_EMAIL = "nixe.cxt@gmail.com";

/* ─── The close ─── */

/** AHG's logo for the sign-off (SignOff.tsx): redrawn as a vector from the owner's picture (2026-11-19), the shell in
    AHG's turquoise (#00BFC5), the lettering white for the ink plate. Swap in AHG's own file when it comes. */
export const AHG_LOGO = "/apps/clavis/brand/ahg-logo.png";
