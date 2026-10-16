/**
 * The courts as plottable line sets: every line of each court as a world-space
 * polyline (stride 3, metres) with the window of its court's build in which it
 * is plotted, in the order a line-marking crew would run them; the
 * construction each court is set out with before a line is painted; and the
 * dimensions and callouts. All numbers come from spec.ts (sources there).
 *
 * Sources: spec.ts (BWF Laws of Badminton Law 1 and Diagram A; ITF Rules of
 * Tennis Rule 1 and Appendix X; World Squash, Specifications for Squash
 * Courts, 4.01 and 5.00).
 */

import { BAD, SQ, SQ_BACK, SQ_FRONT, TEN } from "./spec";

export type Line = {
  pts: Float32Array;
  n: number;
  /** Plot window within the court's build, 0..1. */
  s: number;
  e: number;
  /** Stroke width, CSS px. */
  w: number;
};

export type Dim = {
  /** The measured span, world. */
  a: [number, number, number];
  b: [number, number, number];
  /** Where the dimension line sits: a + off .. b + off. */
  off: [number, number, number];
  label: string;
  s: number;
  e: number;
  /** The headline dimension of its court, lettered hot. */
  main?: boolean;
};

export type Note = {
  /** World anchor of the leader. */
  at: [number, number, number];
  text: string;
  s: number;
  e: number;
};

/** A lettered point of a construction (the ITF's own letters). */
export type Mark = {
  at: [number, number, number];
  text: string;
  s: number;
  /** Where the letter sits from the point, in px. */
  dx: number;
  dy: number;
};

const P = (pts: number[][]): Float32Array => {
  const out = new Float32Array(pts.length * 3);
  pts.forEach((p, i) => {
    out[i * 3] = p[0];
    out[i * 3 + 1] = p[1];
    out[i * 3 + 2] = p[2];
  });
  return out;
};

/** A straight run on the floor, subdivided so it can be plotted (and
 *  perspective-projected) smoothly. */
function run(x0: number, z0: number, x1: number, z1: number, s: number, e: number, w = 1.35, y = 0): Line {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.ceil(len / 0.5) + 1);
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    pts[i * 3] = x0 + (x1 - x0) * t;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = z0 + (z1 - z0) * t;
  }
  return { pts, n, s, e, w };
}

/** A closed rectangle plotted as one continuous run, from a corner. */
function loop(hx: number, hz: number, s: number, e: number, w = 1.45): Line {
  const c = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
    [-hx, -hz],
  ];
  const out: number[] = [];
  for (let k = 0; k < 4; k++) {
    const [x0, z0] = c[k];
    const [x1, z1] = c[k + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = Math.max(1, Math.ceil(len / 0.5));
    for (let i = k === 0 ? 0 : 1; i <= m; i++) {
      const t = i / m;
      out.push(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t);
    }
  }
  const pts = new Float32Array(out);
  return { pts, n: pts.length / 3, s, e, w };
}

/** A compass arc on the floor about (cx, cz), radius r, from angle a0 to a1
 *  (radians, measured from +x toward +z): how a tape swung from a peg is drawn. */
function arc(cx: number, cz: number, r: number, a0: number, a1: number, s: number, e: number, w = 1): Line {
  const n = 18;
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    pts[i * 3] = cx + Math.cos(a) * r;
    pts[i * 3 + 1] = 0;
    pts[i * 3 + 2] = cz + Math.sin(a) * r;
  }
  return { pts, n, s, e, w };
}

/* ─── Badminton ─────────────────────────────────────────────────── */

const bh = BAD.L / 2;
const bw = BAD.W / 2;
const bl = BAD.line / 2;
/** Line centres. Diagram A, from the back of each half: the back boundary
 *  line (40 mm), 720 mm, the doubles long service line (40 mm), 3.880 m, the
 *  short service line (40 mm), 1.980 m to the net. */
const B_BACK = bh - bl;
const B_SIDE = bw - bl;
const B_SING = BAD.singlesW / 2 - bl;
const B_SSL = BAD.ssl + bl;
const B_LSL = bh - BAD.lsl - bl;

/** Footprints (outer edges), for the floor's metre grid and the court fills. */
export const BAD_FOOT = { hx: bh, hz: bw } as const;

export const BAD_LINES: Line[] = [
  // Boundary first: back boundary lines and doubles side lines, one run.
  loop(B_BACK, B_SIDE, 0.16, 0.31, 1.5),
  // Side lines for singles.
  run(-B_BACK, -B_SING, B_BACK, -B_SING, 0.25, 0.34),
  run(B_BACK, B_SING, -B_BACK, B_SING, 0.27, 0.36),
  // Short service lines.
  run(B_SSL, -B_SIDE, B_SSL, B_SIDE, 0.32, 0.38),
  run(-B_SSL, B_SIDE, -B_SSL, -B_SIDE, 0.34, 0.4),
  // Long service lines for doubles.
  run(B_LSL, -B_SIDE, B_LSL, B_SIDE, 0.37, 0.42),
  run(-B_LSL, B_SIDE, -B_LSL, -B_SIDE, 0.39, 0.44),
  // Centre lines, short service line to back boundary line, each half.
  run(B_SSL, 0, B_BACK, 0, 0.42, 0.47),
  run(-B_SSL, 0, -B_BACK, 0, 0.44, 0.49),
];

/** The singles court lines (for the match): which of BAD_LINES stay lit. */
export const BAD_SINGLES_KEEP = new Set([1, 2, 3, 4, 7, 8]);

/** The singles court's ends: the back boundary line between the singles side
 *  lines (in the plotted court it is part of the boundary run), painted on
 *  its own for the match. */
export const BAD_SINGLES_ENDS: Line[] = [run(B_BACK, -B_SING, B_BACK, B_SING, 0, 1, 1.5), run(-B_BACK, B_SING, -B_BACK, -B_SING, 0, 1, 1.5)];

/** Setting out: the net's line across the court, then both diagonals, which
 *  must agree (BWF: 14.723 m) for the court to be square. */
export const BAD_CONS: Line[] = [
  run(0, -(bw + 1.3), 0, bw + 1.3, 0.02, 0.1, 1),
  run(-bh, -bw, bh, bw, 0.07, 0.17, 1),
  run(-bh, bw, bh, -bw, 0.1, 0.2, 1),
];

export const BAD_DIMS: Dim[] = [
  { a: [-bh, 0, bw], b: [bh, 0, bw], off: [0, 0, 1.25], label: "13.40", s: 0.4, e: 0.56, main: true },
  { a: [-bh, 0, -bw], b: [-bh, 0, bw], off: [-1.25, 0, 0], label: "6.10", s: 0.43, e: 0.59, main: true },
  { a: [bh, 0, -BAD.singlesW / 2], b: [bh, 0, BAD.singlesW / 2], off: [0.85, 0, 0], label: "5.18", s: 0.46, e: 0.62 },
  { a: [0, 0, -bw], b: [BAD.ssl, 0, -bw], off: [0, 0, -0.9], label: "1.98", s: 0.48, e: 0.64 },
  { a: [bh - BAD.lsl, 0, -bw], b: [bh, 0, -bw], off: [0, 0, -0.9], label: "0.76", s: 0.5, e: 0.66 },
];

export const BAD_NOTES: Note[] = [
  { at: [-B_SSL, 0, -1.4], text: "SHORT SERVICE LINE", s: 0.84, e: 0.94 },
  { at: [-B_LSL, 0, -1.9], text: "LONG SERVICE LINE · DOUBLES", s: 0.86, e: 0.96 },
  { at: [-B_BACK, 0, 1.6], text: "BACK BOUNDARY LINE", s: 0.88, e: 0.98 },
  { at: [-3.6, 0, B_SING], text: "SIDE LINE · SINGLES", s: 0.9, e: 1 },
];

/* ─── Tennis ────────────────────────────────────────────────────── */

const th = TEN.L / 2;
const tw = TEN.W / 2;
const ts = TEN.singlesW / 2;
const tl = TEN.line / 2;
const T_BASE = th - tl;
const T_SIDE = tw - tl;
const T_SING = ts - tl;
const T_SERV = TEN.service - tl;
/** Appendix X: the posts N are 6.40 m from the net's centre X. */
const T_POST = tw + TEN.postOut;

export const TEN_FOOT = { hx: th, hz: tw } as const;

export const TEN_LINES: Line[] = [
  // Baselines and doubles sidelines.
  loop(T_BASE, T_SIDE, 0.34, 0.5, 1.5),
  // Singles sidelines.
  run(-T_BASE, -T_SING, T_BASE, -T_SING, 0.42, 0.52),
  run(T_BASE, T_SING, -T_BASE, T_SING, 0.44, 0.54),
  // Servicelines, between the singles sidelines (F, H, G of Appendix X).
  run(T_SERV, -T_SING, T_SERV, T_SING, 0.5, 0.56),
  run(-T_SERV, T_SING, -T_SERV, -T_SING, 0.52, 0.58),
  // Centre serviceline, serviceline to the net, each side.
  run(T_SERV, 0, 0, 0, 0.55, 0.6),
  run(-T_SERV, 0, 0, 0, 0.56, 0.61),
  // Centre marks: 10 cm, inside each baseline.
  run(T_BASE, 0, th - TEN.line - TEN.centreMark, 0, 0.6, 0.63, 1.8),
  run(-T_BASE, 0, -(th - TEN.line - TEN.centreMark), 0, 0.61, 0.64, 1.8),
];

/**
 * Appendix X, acted out. The net's line first, post to post (N to N, 12.80
 * m), then the tapes: pegged at A and B (where the net crosses the outer
 * sidelines), one paid out to the half-court's diagonal and one to the
 * sideline, swung until they meet at a corner. The arcs are the swing, drawn
 * as a compass would; the straight runs are the tapes pulled taut.
 *
 * Corners: C and D beyond the net on one side, C' and D' on the other. The
 * arcs are drawn with the court's exact geometry, so they cross exactly on
 * the corner; the figures lettered on them are the ITF's.
 */
const A: [number, number] = [0, tw];
const B: [number, number] = [0, -tw];
const corner = (sx: number, sz: number): [number, number] => [sx * th, sz * tw];
const C = corner(1, -1);
const D = corner(1, 1);
const C2 = corner(-1, -1);
const D2 = corner(-1, 1);
const DIAG = Math.hypot(th, TEN.W);
const SWING = 0.13;
const angleTo = (from: [number, number], to: [number, number]) => Math.atan2(to[1] - from[1], to[0] - from[0]);
/** One corner's tapes: the diagonal from `dFrom`, the sideline from `sFrom`. */
function tapes(dFrom: [number, number], sFrom: [number, number], at: [number, number], s: number, e: number): Line[] {
  const ad = angleTo(dFrom, at);
  const as = angleTo(sFrom, at);
  const m = (s + e) / 2;
  return [
    run(dFrom[0], dFrom[1], at[0], at[1], s, m, 1),
    run(sFrom[0], sFrom[1], at[0], at[1], s + 0.02, m + 0.02, 1),
    arc(dFrom[0], dFrom[1], DIAG, ad - SWING / 1.6, ad + SWING / 1.6, m - 0.03, e, 1.1),
    arc(sFrom[0], sFrom[1], th, as - SWING, as + SWING, m - 0.01, e, 1.1),
  ];
}

export const TEN_CONS: Line[] = [
  // The net's line, N to N.
  run(0, -T_POST, 0, T_POST, 0.03, 0.12, 1),
  // C: diagonal from A, sideline from B. Then D, reversed. Then the other side.
  ...tapes(A, B, C, 0.12, 0.24),
  ...tapes(B, A, D, 0.19, 0.29),
  ...tapes(A, B, C2, 0.23, 0.32),
  ...tapes(B, A, D2, 0.26, 0.35),
];

/** The corners the tapes find, in the order they are found (registration
 *  marks), and the points lettered along the net. */
export const TEN_CORNERS: { at: [number, number]; s: number }[] = [
  { at: C, s: 0.24 },
  { at: D, s: 0.29 },
  { at: C2, s: 0.32 },
  { at: D2, s: 0.35 },
];

export const TEN_MARKS: Mark[] = [
  { at: [0, 0, 0], text: "X", s: 0.06, dx: -6, dy: -12 },
  { at: [0, 0, tw], text: "A", s: 0.08, dx: -6, dy: -12 },
  { at: [0, 0, -tw], text: "B", s: 0.08, dx: -6, dy: -12 },
  { at: [0, 0, T_POST], text: "N", s: 0.11, dx: -6, dy: -12 },
  { at: [0, 0, -T_POST], text: "N", s: 0.11, dx: -6, dy: -12 },
  { at: [C[0], 0, C[1]], text: "C", s: 0.24, dx: 10, dy: 10 },
  // Lettered above its corner: the near corner falls in the giant title's
  // band, where no lettering is drawn.
  { at: [D[0], 0, D[1]], text: "D", s: 0.29, dx: 12, dy: -14 },
];

/** Which construction runs carry the pen: the net's line, and each tape's
 *  swing (TEN_CONS is the net's line, then four runs per corner: the two
 *  tapes, then their two arcs). */
export const TEN_PEN = (i: number) => i === 0 || (i - 1) % 4 >= 2;

/** The tapes' figures, lettered along them, and the check on the baseline. */
export const TEN_TAPE_LABELS: Note[] = [
  { at: [(A[0] + C[0]) / 2, 0, (A[1] + C[1]) / 2], text: `${TEN.tapeDiag.toFixed(2)}`, s: 0.16, e: 0.26 },
  { at: [(B[0] + C[0]) / 2, 0, (B[1] + C[1]) / 2], text: `${TEN.tapeSide.toFixed(2)}`, s: 0.18, e: 0.28 },
];
export const TEN_CHECK: Dim = {
  a: [th, 0, -tw],
  b: [th, 0, tw],
  off: [1.0, 0, 0],
  label: "CD · 10.97 ✓",
  s: 0.3,
  e: 0.42,
};

export const TEN_DIMS: Dim[] = [
  { a: [-th, 0, tw], b: [th, 0, tw], off: [0, 0, 1.45], label: "23.77", s: 0.56, e: 0.72, main: true },
  { a: [-th, 0, -tw], b: [-th, 0, tw], off: [-1.45, 0, 0], label: "10.97", s: 0.59, e: 0.75, main: true },
  { a: [th, 0, -ts], b: [th, 0, ts], off: [1.0, 0, 0], label: "8.23", s: 0.62, e: 0.78 },
  { a: [0, 0, -ts], b: [TEN.service, 0, -ts], off: [0, 0, -2.4], label: "6.40", s: 0.64, e: 0.8 },
];

export const TEN_NOTES: Note[] = [
  { at: [-T_SERV, 0, -2.2], text: "SERVICELINE", s: 0.84, e: 0.94 },
  { at: [-T_BASE + 0.1, 0, 0], text: "CENTRE MARK · 10 CM", s: 0.86, e: 0.96 },
  { at: [-8.5, 0, -T_SING], text: "SINGLES SIDELINE", s: 0.88, e: 0.98 },
  { at: [-9.5, 0, -T_SIDE], text: "DOUBLES SIDELINE", s: 0.9, e: 1 },
];

/* ─── Squash ────────────────────────────────────────────────────── */

const sh = SQ.L / 2;
const sw = SQ.W / 2;
const sl = SQ.line / 2;
/** Short line: its nearest edge 4.26 m from the back wall. */
const SHORT_BACK_EDGE = SQ_BACK - SQ.short;
const S_SHORT = SHORT_BACK_EDGE - sl;
/** Service boxes: 1.60 m inside, behind the short line, against each side wall. */
const BOX_BACK = SHORT_BACK_EDGE + SQ.box + sl;
const BOX_SIDE = sw - SQ.box - sl;

export const SQ_FOOT = { hx: sh, hz: sw } as const;

/** Setting out: both diagonals of the floor, which must agree (11.665 m). */
export const SQ_CONS: Line[] = [run(-sh, -sw, sh, sw, 0.03, 0.13, 1), run(-sh, sw, sh, -sw, 0.06, 0.16, 1)];

export const SQ_FLOOR: Line[] = [
  // Where the walls meet the floor.
  loop(sh, sw, 0.14, 0.28, 1.3),
  // Short line, full width.
  run(S_SHORT, -sw, S_SHORT, sw, 0.3, 0.38),
  // Half court line, back wall to the short line.
  run(SQ_BACK, 0, S_SHORT, 0, 0.34, 0.41),
  // Service boxes: the inner side, then the back, meeting at line centres.
  run(S_SHORT, -BOX_SIDE, BOX_BACK, -BOX_SIDE, 0.38, 0.43),
  run(BOX_BACK, -BOX_SIDE, BOX_BACK, -sw, 0.4, 0.45),
  run(S_SHORT, BOX_SIDE, BOX_BACK, BOX_SIDE, 0.39, 0.44),
  run(BOX_BACK, BOX_SIDE, BOX_BACK, sw, 0.41, 0.46),
];

/** Wall markings, at the centre of each 50 mm line (heights to lower edges + 25 mm). */
const yFront = SQ.frontLine + sl;
const yServ = SQ.serviceLine + sl;
const yTin = SQ.tin - sl;
const yBack = SQ.backLine + sl;

export const SQ_WALL_LINES: Line[] = [
  // Tin, service line and front wall line, across the front wall.
  { pts: P([[SQ_FRONT, yTin, -sw], [SQ_FRONT, yTin, sw]]), n: 2, s: 0.5, e: 0.57, w: 1.4 },
  { pts: P([[SQ_FRONT, yServ, sw], [SQ_FRONT, yServ, -sw]]), n: 2, s: 0.53, e: 0.6, w: 1.4 },
  { pts: P([[SQ_FRONT, yFront, -sw], [SQ_FRONT, yFront, sw]]), n: 2, s: 0.56, e: 0.63, w: 1.5 },
  // Side wall lines, front wall line to back wall line.
  { pts: P([[SQ_FRONT, yFront, -sw], [SQ_BACK, yBack, -sw]]), n: 2, s: 0.61, e: 0.69, w: 1.4 },
  { pts: P([[SQ_FRONT, yFront, sw], [SQ_BACK, yBack, sw]]), n: 2, s: 0.63, e: 0.71, w: 1.4 },
  // Back wall line.
  { pts: P([[SQ_BACK, yBack, -sw], [SQ_BACK, yBack, sw]]), n: 2, s: 0.69, e: 0.76, w: 1.4 },
];

/** Which of SQ_WALL_LINES sit on the walls nearest the scene's camera (it
 *  looks from the +x, +z quadrant): the side wall line at +z and the back
 *  wall line. The scene draws these as a cutaway. Keep in step with the
 *  list above. */
export const SQ_WALL_NEAR: ReadonlySet<number> = new Set([4, 5]);

export const SQ_DIMS: Dim[] = [
  { a: [-sh, 0, sw], b: [sh, 0, sw], off: [0, 0, 1.15], label: "9.75", s: 0.5, e: 0.66, main: true },
  { a: [sh, 0, -sw], b: [sh, 0, sw], off: [1.15, 0, 0], label: "6.40", s: 0.53, e: 0.68, main: true },
  { a: [SHORT_BACK_EDGE, 0, -sw], b: [sh, 0, -sw], off: [0, 0, -0.95], label: "4.26", s: 0.56, e: 0.7 },
];

/** The front wall line's height, dimensioned up the near front corner. */
export const SQ_HEIGHTS: Dim[] = [
  { a: [SQ_FRONT, 0, sw], b: [SQ_FRONT, SQ.frontLine, sw], off: [0, 0, 1.55], label: "4.57", s: 0.68, e: 0.82, main: true },
];

/** The other wall heights, lettered at the ends of their lines. */
export const SQ_WALL_LABELS: Note[] = [
  { at: [SQ_FRONT, yServ, sw], text: "1.78", s: 0.62, e: 0.74 },
  { at: [SQ_FRONT, yTin, sw], text: "0.48", s: 0.58, e: 0.7 },
  { at: [SQ_BACK, yBack, sw], text: "2.13", s: 0.76, e: 0.88 },
];

export const SQ_NOTES: Note[] = [
  { at: [SQ_FRONT, yTin, -1.6], text: "TIN", s: 0.82, e: 0.92 },
  { at: [SQ_FRONT, yServ, -1.2], text: "SERVICE LINE", s: 0.84, e: 0.94 },
  { at: [SQ_FRONT, yFront, -0.8], text: "FRONT WALL LINE", s: 0.86, e: 0.96 },
  { at: [BOX_BACK - 0.8, 0, -BOX_SIDE - 0.8], text: "SERVICE BOX · 1.60", s: 0.87, e: 0.97 },
  { at: [S_SHORT, 0, 1.0], text: "SHORT LINE", s: 0.88, e: 0.98 },
];

/** Where each diagonal check is lettered: on the first diagonal, past the
 *  middle, so it never sits on the net or the centre spot. */
export const DIAG_AT = {
  bad: [bh * 0.42, 0, bw * 0.42] as [number, number, number],
  sq: [sh * 0.42, 0, sw * 0.42] as [number, number, number],
};

/* ─── Extents, for framing ─── */

/** Everything any of the three courts draws at the one scale they share:
 *  tennis and its dimensions on the floor, the squash front wall above it. */
export const FRAME_PTS: number[] = (() => {
  const out: number[] = [];
  const hx = th + 1.8;
  const hz = tw + 1.8;
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) out.push(x, 0, z);
  for (const z of [-sw, sw]) out.push(SQ_FRONT, yFront + 0.5, z);
  for (const z of [-T_POST, T_POST]) out.push(0, TEN.postH, z);
  return out;
})();

/** The badminton plan and its dimensions: the opening sheet, framed close. */
export const PLAN_PTS: number[] = (() => {
  const out: number[] = [];
  for (const x of [-bh - 1.7, bh + 1.3]) for (const z of [-bw - 1.5, bw + 1.7]) out.push(x, 0, z);
  return out;
})();

/** The badminton court and its net, for the closer framing of the match. */
export const MATCH_PTS: number[] = (() => {
  const out: number[] = [];
  for (const x of [-bh - 0.6, bh + 0.6]) for (const z of [-bw - 0.6, bw + 0.6]) out.push(x, 0, z);
  for (const z of [-bw, bw]) out.push(0, BAD.postH, z);
  // Room for the rally's arcs above the court, and for the fee's chain
  // dimension standing over the far side line.
  out.push(-4, 4.2, 0, 4, 4.2, 0);
  for (const x of [-bh, bh]) out.push(x, 3.7, -bw);
  return out;
})();
