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

/* ─── 02 · Why switch ─── */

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

/* ─── 03 · Fewer mistakes ─── */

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

/* ─── 04 · Early access ─── */

export const EARLY_ACCESS_BODY =
  "We're onboarding a handful of hotels before launch. We host Clavis, set it up and train your team, so you're live in days. No setup fee, no lock-in.";

export const CONTACT_EMAIL = "nixe.cxt@gmail.com";
