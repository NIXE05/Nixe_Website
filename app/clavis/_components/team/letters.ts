/**
 * The directors' initials, constructed the way NIXE's mark is (lib/mark.ts): each letter a centre-line stroked heavy
 * and clipped to the cap band (y 0 → 100), so it can be drawn stroke by stroke. Fitted to Plus Jakarta Sans 800 at
 * cap 100, row by row (its ink edges measured in the browser on 2026-12-01): stems 21, bars 17.6 to 19, the S 20.6.
 * Each stroke runs the way a hand writes it, which is the way it draws.
 */

export type Letter = "A" | "L" | "P" | "S" | "H";

type Stroke = { d: string; w: number };

export const LETTERS: Record<Letter, { w: number; strokes: Stroke[] }> = {
  A: {
    w: 95.3,
    strokes: [
      { d: "M7.98 110L47.76 -10", w: 21 },
      { d: "M47.5 -10L87.28 110", w: 21 },
      { d: "M21.2 70H74", w: 18 },
    ],
  },
  L: {
    w: 63.1,
    strokes: [
      { d: "M10.5 0V100", w: 21 },
      { d: "M10.5 90.5H63.1", w: 19 },
    ],
  },
  P: {
    w: 73.8,
    strokes: [
      { d: "M10.5 0V100", w: 21 },
      { d: "M10.5 9.5H40.55A22.8 22.8 0 0 1 40.55 55.1H10.5", w: 19.5 },
    ],
  },
  S: {
    w: 76.5,
    strokes: [
      {
        d: "M68.4 27.4C62.2 15.9 54.4 7.9 38.2 7.9C24.6 7.9 13.8 16.4 13.8 27.4C13.8 38.4 25.2 46.4 40 50.1C54.8 53.8 66.4 61 66.4 72C66.4 83.6 55.2 92.4 41.5 92.4C25.3 92.4 13.2 81.9 8.8 70.4",
        w: 20.6,
      },
    ],
  },
  H: {
    w: 80.5,
    strokes: [
      { d: "M10.5 0V100", w: 21 },
      { d: "M70.1 0V100", w: 21 },
      { d: "M10.5 52.3H70.1", w: 17.6 },
    ],
  },
};

/** Space between the two letters' ink, in cap units. */
const GAP = 13;

/** Two initials side by side: their strokes in one coordinate space (x 0 → w, y 0 → 100), in drawing order. */
export function monogram([a, b]: readonly [Letter, Letter]) {
  const dx = LETTERS[a].w + GAP;
  return {
    w: dx + LETTERS[b].w,
    strokes: [
      ...LETTERS[a].strokes.map((s) => ({ ...s, x: 0 })),
      ...LETTERS[b].strokes.map((s) => ({ ...s, x: dx })),
    ],
  };
}

/** The seal's ring radius, in cap units: clear of the widest monogram's corners (AP, 182 × 100) by about 34. */
export const SEAL_R = 138;
