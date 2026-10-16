import { seg } from "@/components/services/scene/engine";

import { ADVANCES, BILL_ITEMS, DEPOSIT, EXPENSES, NET, RENT } from "./booking";
import type { Beats } from "./scene";

/**
 * The booking's books at a moment in the story: what the ledger strip under
 * the plan shows. The thresholds are the scene's own (scene.ts), so a figure
 * posts in the strip the moment its line lands in the drawing.
 *
 * The strip's sums are the app's (calculations.ts): total bill = rent + bill
 * items, total paid = advances + deposits, pending = total bill − total paid,
 * net profit = total bill − expenses.
 */
export type Books = {
  held: boolean;
  completed: boolean;
  advances: number;
  /** Bill items posted after the rent. */
  items: number;
  deposit: boolean;
  expenses: number;
  reconciled: boolean;
  total: number;
  paid: number;
  pending: number;
  spent: number;
  net: number;
  /** Changes whenever anything shown changes. */
  key: string;
};

export function booksAt(b: Beats): Books {
  const held = b.held >= 0.55;
  const completed = b.event >= 0.9;
  let advances = 0;
  for (let i = 0; i < 3; i++) if (seg(b.adv, i * 0.31, i * 0.31 + 0.38) >= 1) advances++;
  const step = b.bill * 6;
  let items = 0;
  for (let j = 1; j <= 4; j++) if (step >= j + 0.8) items++;
  const deposit = seg(b.books, 0.02, 0.3) >= 0.9;
  let expenses = 0;
  for (let j = 0; j < 3; j++) if (seg(b.books, 0.28 + j * 0.13, 0.42 + j * 0.13) >= 0.85) expenses++;
  const reconciled = seg(b.books, 0.72, 1) >= 0.4;

  let total = held ? RENT : 0;
  for (let j = 0; j < items; j++) total += BILL_ITEMS[j].amount;
  let paid = 0;
  for (let i = 0; i < advances; i++) paid += ADVANCES[i].amount;
  if (deposit) paid += DEPOSIT;
  let spent = 0;
  for (let j = 0; j < expenses; j++) spent += EXPENSES[j].amount;

  return {
    held,
    completed,
    advances,
    items,
    deposit,
    expenses,
    reconciled,
    total,
    paid,
    pending: Math.max(0, total - paid),
    spent,
    net: reconciled ? NET : total - spent,
    key: `${+held}${+completed}${advances}${items}${+deposit}${expenses}${+reconciled}`,
  };
}

/** The books once a chapter has finished: for the stacked layout. */
export function beatsAfter(chapter: number): Beats {
  return {
    plot: 1,
    held: 1,
    adv: chapter >= 1 ? 1 : 0,
    event: chapter >= 2 ? 1 : 0,
    bill: chapter >= 3 ? 1 : 0,
    books: chapter >= 4 ? 1 : 0,
  };
}
