/**
 * The NIXE logotype, constructed rather than typeset.
 *
 * Every letter is a centre-line stroked at a heavy weight and clipped to the
 * cap band (y 0 → 100), which is what squares off the N's apexes and the X's
 * terminals. Proportions follow Plus Jakarta Sans 800 at 0.12em tracking, the
 * face the old text wordmark used, measured in the browser: cap height is the
 * unit (100), stems are 21, letter ink widths N 82 · I 21 · X 89 · E 67.
 *
 * Because the mark IS strokes, it can be drawn the way the site draws
 * everything else: centre-lines traced first (the skeleton), then inked by
 * growing the stroke width. The cold open and the footer both do exactly that.
 */

export const MARK_W = 345;
export const MARK_H = 100;
export const STEM = 21;
export const BAR = 19;

/** Where the X's two strokes cross: the aperture the cold open opens from. */
export const X_NODE = { x: 207.5, y: 50 } as const;

export type MarkStroke = {
  d: string;
  /** Ink weight in mark units. */
  w: number;
  /** 0 N · 1 I · 2 X · 3 E — for staggering. */
  letter: 0 | 1 | 2 | 3;
};

/** Ink strokes. Rendered inside a clip to the cap band. */
export const INK: MarkStroke[] = [
  { d: "M10.5 100V0L71.5 100V0", w: STEM, letter: 0 },
  { d: "M126.5 0V100", w: STEM, letter: 1 },
  { d: "M169.1 -10L245.9 110", w: STEM, letter: 2 },
  { d: "M245.9 -10L169.1 110", w: STEM, letter: 2 },
  { d: "M288.5 0V100", w: STEM, letter: 3 },
  { d: "M278 9.5H345", w: BAR, letter: 3 },
  { d: "M278 50H339", w: BAR, letter: 3 },
  { d: "M278 90.5H345", w: BAR, letter: 3 },
];

/**
 * Construction centre-lines. Same geometry as the ink, but the stems overshoot
 * the cap band a little, the way a draughtsman's lines run past the corner.
 */
export const SKELETON: { d: string; letter: 0 | 1 | 2 | 3 }[] = [
  { d: "M10.5 108V0L71.5 100V-8", letter: 0 },
  { d: "M126.5 -8V108", letter: 1 },
  { d: "M169.1 -10L245.9 110", letter: 2 },
  { d: "M245.9 -10L169.1 110", letter: 2 },
  { d: "M288.5 -8V108", letter: 3 },
  { d: "M270 9.5H351", letter: 3 },
  { d: "M270 50H345", letter: 3 },
  { d: "M270 90.5H351", letter: 3 },
];

/** Stem centre-lines as a fraction of the mark's width, for vertical guides. */
export const STEM_GUIDES = [10.5, 71.5, 126.5, X_NODE.x, 288.5].map(
  (x) => x / MARK_W,
);
