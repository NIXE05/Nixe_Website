/**
 * The reading copy on /clavis (the desk carries its own captions in
 * desk/story.ts, and the demos theirs in Try.tsx). Clavis is pre-launch, so
 * the status lines ("Pre-launch", "before launch") are deliberate.
 *
 * Clavis competes with the PMS a hotel already runs, not with paper (the
 * owner's call, 2026-10-19), so the page makes that case: the desk tells it,
 * "Why switch" argues it. Three rules hold everywhere:
 *   - No competitor is named. The left column is "the usual PMS".
 *   - Claims are what the app does today (~/Developer/nixe/external/clavis/
 *     clavis), plus the two promises the owner stands behind: hosted for the
 *     hotel, and live in days with the team trained. Never claim data
 *     migration or a lower price.
 *   - What isn't built is labelled: WhatsApp guest messaging is "next", AI is
 *     "next", and the WhatsApp and room-QR demos are drawn and say so.
 */

/* ─── 02 · Why switch ─── */

export const VERSUS_KICKER =
  "Most hotel software grew a module at a time, and every module still needs someone at the keyboard. Clavis was built new, as one system, to take the routine work off your team.";

export const VERSUS = [
  {
    topic: "Screens",
    usual: "A decade of menus, modules and status codes",
    clavis: "One screen, one job, in plain English",
  },
  {
    topic: "Learning",
    usual: "Weeks of training, and a binder for the rest",
    clavis: "Built to need no manual. We train your team anyway.",
  },
  {
    topic: "On the floor",
    usual: "Tied to a desktop at the front desk",
    clavis: "Housekeeping and owners work from their phones",
  },
  {
    topic: "Accounts",
    usual: "Finished in Tally or a spreadsheet",
    clavis: "GST invoices and the GSTR-1 export built in",
  },
  {
    topic: "The night",
    usual: "Someone stays up to run the night audit",
    clavis: "The night audit runs itself at 01:01",
  },
  {
    topic: "Going live",
    usual: "Servers, installs and a long rollout",
    clavis: "Hosted for you. Live in days, your team trained.",
  },
] as const;

/* ─── 03 · Fewer mistakes ─── */

export const MISTAKES_KICKER =
  "Most hotel errors are copying errors: a name typed twice, a charge keyed in by hand, two systems that disagree. Clavis takes the copying away.";

export const MISTAKES = [
  {
    before: "Typing every guest's ID into the PMS, then again for Form C",
    after: "One scan fills the check-in form, and Form C with it",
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
    before: "The PMS at the desk, a notebook in housekeeping, a spreadsheet in accounts",
    after: "One live record that every team reads and writes",
  },
] as const;

/* ─── 04 · Early access ─── */

export const EARLY_ACCESS_BODY =
  "We're onboarding a handful of hotels before launch. We host Clavis, set it up and train your team, so you're live in days. No setup fee, no lock-in.";

export const CONTACT_EMAIL = "nixe.cxt@gmail.com";
