/**
 * The Night Shift's timeline: one night at an illustrative hotel, as a
 * function of film progress `prog` (0 → 1), which the scroll scrubs.
 *
 * Every time named here comes from /clavis's own copy:
 *   01:00  "The night audit runs itself at 1am" (features 04, Why now)
 *   08:00  "MORNING BRIEFING · 8:00 AM" (the briefing card, Showcase)
 * The clock otherwise runs unlabelled: the ring's bead is an analog reading,
 * and no other moment of the night is claimed. (The app's own scheduler
 * closes nights at 02:00 IST; the page says 1am, and the page is the source
 * for this drawing. Reported, not changed.)
 */

/** Chapter boundaries in film progress. Four chapters: back office, night audit, front office, briefing. */
export const CUTS = [0.27, 0.53, 0.77] as const;
export const CHAPTER_COUNT = CUTS.length + 1;

export const chapterStart = (i: number) => (i <= 0 ? 0 : CUTS[i - 1]);
export const chapterEnd = (i: number) => (i >= CUTS.length ? 1 : CUTS[i]);
export function chapterAt(prog: number): number {
  let i = 0;
  while (i < CUTS.length && prog >= CUTS[i]) i++;
  return i;
}
/**
 * The last moment that still belongs to chapter i: where a resting visitor's
 * playhead stops, and the complete still drawn for it under reduced motion.
 * (Its end is the next chapter's start.)
 */
export const stillOf = (i: number) => (i >= CUTS.length ? 1 : CUTS[i] - 0.0005);

/**
 * The clock, in hours since the previous midnight (24+ is the next day).
 * It runs as a time-lapse through the quiet hours and slows to a crawl
 * through the audit, so the work gets the scroll and the waiting does not.
 */
const KNOTS: [number, number][] = [
  [0, 18],
  [0.24, 24.6],
  [0.3, 25],
  [0.5, 25.35],
  [0.56, 26],
  [0.76, 31.7],
  [0.81, 32],
  [1, 32.25],
];
export function hourAt(prog: number): number {
  if (prog <= 0) return KNOTS[0][1];
  for (let i = 1; i < KNOTS.length; i++) {
    const [p1, h1] = KNOTS[i];
    if (prog <= p1) {
      const [p0, h0] = KNOTS[i - 1];
      return h0 + ((h1 - h0) * (prog - p0)) / (p1 - p0);
    }
  }
  return KNOTS[KNOTS.length - 1][1];
}

const ramp = (h: number, a: number, b: number) => {
  const t = h <= a ? 0 : h >= b ? 1 : (h - a) / (b - a);
  return t * t * (3 - 2 * t);
};
/**
 * The light, 0..1: the last of the evening as the film opens at 18:00, and
 * the morning coming up from 05:36 to 08:00. Read by the scene (the glow on
 * the dial's horizon) and by the plate (its dusk and dawn washes), from the
 * same playhead, so the two never disagree.
 */
export const duskAt = (prog: number) => 1 - ramp(hourAt(prog), 18.3, 21.5);
export const dawnAt = (prog: number) => ramp(hourAt(prog), 29.6, 32);

/** Progress at which the bead reaches 01:00 and 08:00. */
export const AT_AUDIT = 0.3;
export const AT_BRIEFING = 0.81;

/* ─── Beats, in film progress ─── */

/** The hotel is drafted. */
export const BUILD = [0, 0.11] as const;
/** The audit's scan, floor 3 down to the ground floor. */
export const SCAN = [0.305, 0.44] as const;
/** The books are ruled off. */
export const RULE_OFF = [0.448, 0.47] as const;
/** Drafts are plotted: replies, the rate, the housekeeping order. */
export const DRAFT_REPLIES = [0.56, 0.625] as const;
export const DRAFT_RATE = [0.615, 0.675] as const;
export const DRAFT_ROOMS = [0.665, 0.72] as const;
/** The ledger is filed; the briefing prints. */
export const FILE_LEDGER = [0.775, 0.81] as const;
export const PRINT = [0.81, 0.905] as const;
/** The one tap, and the ink it sends through every draft. */
export const TAP = 0.915;
export const INK = [0.93, 0.985] as const;
