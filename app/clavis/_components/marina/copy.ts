/**
 * Clavis Hotel's words. Each chapter's caption opens with a line from the
 * night's log (time · place · what), in the mono the app's own logs use, then
 * the title and one line. Facts as the spec (§2, §8) keeps them: the key card
 * is the hotel's own, the night closes at 2 am, Clavis Assistant comes with
 * the pilot, and no AI writes the owner's brief: it is what they see when
 * they look. The night's rooms are those of the floor it happens on
 * (hotel.ts `storyOf`): 304 and 307 on floor 3, where it is told unless the
 * visitor chooses another.
 */
import { storyOf, type Story } from "./hotel.ts";
import type { ChapterId } from "./tour.ts";

/** `note`: a label the moment's screen carries that screen readers need too (they get the night as a list). */
export type Caption = { log: string; title: string; sub: string; note?: string };

export const captions = (s: Story = storyOf()): Record<Exclude<ChapterId, "hub">, Caption> => ({
  desk: {
    log: "00:40 · Front desk · Arrival",
    title: "Checked in from a scan.",
    sub: "The guest's ID fills the check-in, and the passport details on Form C.",
  },
  room: {
    log: `00:42 · Room ${s.arrival} · The key card`,
    title: "The room is theirs.",
    sub: `Their key card opens ${s.arrival}. Clavis already has the room as occupied, for housekeeping and for the bill.`,
  },
  request: {
    log: `00:57 · Room ${s.request} · A request`,
    title: "Ask once. Clavis does it on your screen.",
    sub: "Clavis Assistant fills in the request while you watch, and saves it only when you say yes.",
    note: "Clavis Assistant comes with the pilot.",
  },
  close: {
    log: "02:00 · The whole hotel · Night audit",
    title: "The night closes itself.",
    sub: "Room charges posted, the day closed, the morning's numbers ready before anyone asks.",
  },
  morning: {
    log: "06:30 · The owner · Morning",
    title: "Your hotel, briefed.",
    sub: "What closed overnight, what needs you, and who's arriving, the moment you look.",
  },
});
/** The night as it is told on floor 3: what the page says before a floor is chosen, and without motion. */
export const CAPTIONS = captions();

/** A floor entered from the tower: its board, and the night that will now happen there. */
export function floorCaption(n: number): Caption {
  const s = storyOf(n);
  return {
    log: `00:40 · Floor ${n} · Tonight`,
    title: "The night happens here.",
    sub: `Its rooms, as the front desk sees them. Tonight's arrival gets ${s.arrival}; a request will come from ${s.request}.`,
  };
}

export const HERO = {
  chip: "Hotel operating system · Pre-launch",
  tagline: "The key to running it all, intelligently.",
  hint: "Scroll for the night, or choose its floor",
} as const;

export const NOTE = {
  long: "Illustrative hotel, drawn as a model · Clavis screens drawn from the app",
  short: "Illustrative hotel",
} as const;
