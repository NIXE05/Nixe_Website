/**
 * The reading copy on /clavis (the set pieces carry their own captions:
 * hotel/HotelStage.tsx, Film.tsx, Try.tsx). Clavis is pre-launch, so the
 * status lines ("Pre-launch", "before launch") are deliberate.
 *
 * The page reads as an ad, Apple-style (the owner's brief, 2026-10-19): one
 * integrated system, the cost, the mistakes it removes, the product shown
 * and tried. Facts come from the brief and the Clavis app itself
 * (~/Developer/nixe/external/clavis/clavis). Two features are not in the
 * app yet, the WhatsApp chatbot and guest-side room-QR ordering, so they
 * are only ever shown as drawn, labelled demos.
 */

/* ─── 02 · Why now ─── */

export const WHY_NOW_LEDE =
  "Every year the same property costs more to run, and most of that bill is people doing work a system could do. Clavis automates where it's needed: the night audit, posting charges, routing requests, the morning numbers. A smaller team runs the whole hotel, and the hours it gets back go to the guests.";

/* ─── 03 · Fewer mistakes ─── */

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

/* ─── 04 · Early access ─── */

export const EARLY_ACCESS_BODY =
  "We're onboarding a handful of hotels before launch. No setup fee, no lock-in. Just your property, running on Clavis, with us beside you the whole way.";

export const CONTACT_EMAIL = "nixe.cxt@gmail.com";
