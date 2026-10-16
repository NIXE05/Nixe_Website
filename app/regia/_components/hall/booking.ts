/**
 * THE HALL: one booking, end to end. The figures and the words the scene and
 * its ledger strip share, kept in one place so the drawing and the system can
 * never disagree.
 *
 * Sources:
 *   app/regia/page content (this route): bookings held in one calendar with
 *     customer, hall rent, notes and status (upcoming / completed /
 *     cancelled); up to three advance payments per booking in cash, cheque
 *     or online; itemised bills from your own categories (GST, cleaning, EB,
 *     water, gas, AC, room rent, generator) with per-unit rates where they
 *     apply, exported as a PDF; expenses against your own expense heads; bank
 *     deposits against the account they landed in; "the margin on a booking
 *     stops being a guess"; an afternoon slot alongside the evening one.
 *   components/RegiaScreens.tsx: the booking itself, already on the page:
 *     Booking · 14 Nov 2026, Reception · Main hall, hall rent 85,000, AC
 *     12,000, generator 6,500, cleaning 4,000, EB and water 3,200, advances
 *     63,000, balance 47,700. Everything below is consistent with it.
 *   The app (smb-hall-management, read only):
 *     src/lib/utils/calculations.ts: Total bill = rent + bill items; Total
 *       paid = advances + deposits; Pending = total bill − total paid; Net
 *       profit = total bill − expenses. The strip's notes are those formulae.
 *     supabase/migrations/015: AC is billed per hour (rate × quantity);
 *       021/022: generator per unit. The rates here are invented, not the
 *       client's.
 *     supabase/migrations/001: the default expense heads include "Staff
 *       payments", "Cleaning materials" and "Tea & food".
 *     src/types/enums.ts: day slots morning / afternoon / evening.
 *   1 November 2026 is a Sunday, so the 14th is a Saturday.
 *
 * Illustrative throughout: the amounts are invented, the hall is generic,
 * and the client is never named.
 */

export const RENT = 85_000;
export const ADVANCES = [
  { n: 1, method: "Cash", amount: 25_000 },
  { n: 2, method: "Cheque", amount: 20_000 },
  { n: 3, method: "Online", amount: 18_000 },
] as const;
/** Bill items: the four the ledger already itemises after the rent. */
export const BILL_ITEMS = [
  { key: "ac", label: "Air conditioning", unit: "6 h × ₹2,000", amount: 12_000 },
  { key: "gen", label: "Generator", unit: "5 × ₹1,300", amount: 6_500 },
  { key: "clean", label: "Cleaning", unit: "", amount: 4_000 },
  { key: "ebw", label: "EB and water", unit: "", amount: 3_200 },
] as const;
export const EXPENSES = [
  { key: "staff", label: "Staff payments", amount: 12_000 },
  { key: "mat", label: "Cleaning materials", amount: 3_500 },
  { key: "tea", label: "Tea & food", amount: 2_400 },
] as const;

const sum = (xs: readonly { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);
export const ITEMS_TOTAL = sum(BILL_ITEMS); // 25,700
export const TOTAL_BILL = RENT + ITEMS_TOTAL; // 1,10,700
export const ADV_TOTAL = sum(ADVANCES); // 63,000
export const DEPOSIT = TOTAL_BILL - ADV_TOTAL; // 47,700
export const EXP_TOTAL = sum(EXPENSES); // 17,900
export const NET = TOTAL_BILL - EXP_TOTAL; // 92,800

const INR = new Intl.NumberFormat("en-IN");
/** ₹1,10,700: Indian grouping, as the app prints it. */
export const rupees = (n: number) => `₹${INR.format(n)}`;

export const DATE = "Sat 14 Nov 2026";
export const EVENT = "Reception · Main hall";
export const SLOT = "Evening";

/** The five chapters. `name` labels the timeline; `title` is the lede set
 *  as the chapter's drafted headline, line by line; the copy is HTML. */
export const CHAPTERS = [
  {
    key: "held",
    name: "Held",
    title: ["The date", "is held."],
    body: "Every date sits in one calendar. The booking goes on the record with the customer, the hall rent, notes and its status: upcoming, completed or cancelled.",
  },
  {
    key: "advances",
    name: "Advances",
    title: ["Advances", "land."],
    body: "Up to three advance payments per booking, each in cash, by cheque or online, netted off what is still owed the moment they arrive.",
  },
  {
    key: "event",
    name: "The event",
    title: ["The hall", "fills."],
    body: "The function happens. The booking moves from upcoming to completed, and what the evening used is ready to be billed.",
  },
  {
    key: "bill",
    name: "The bill",
    title: ["The bill,", "line by line."],
    body: "Itemised from your own categories, with per-unit rates where they apply, and exported as a PDF when it is done.",
  },
  {
    key: "books",
    name: "The books",
    title: ["And the", "books close."],
    body: "Expenses go against your own heads, the balance is deposited against the account it landed in, and the margin on the booking is a number, not a guess.",
  },
] as const;

export const COUNT = CHAPTERS.length;
