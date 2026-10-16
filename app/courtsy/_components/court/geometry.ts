/**
 * The courts as plottable line sets: every line of each court as a world-space
 * polyline (stride 3, metres) with the window of its court's build in which it
 * is plotted, in the order a line-marking crew would run them. Dimensions and
 * callouts are data too. All numbers come from spec.ts (sources there).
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

/* ─── Badminton ─────────────────────────────────────────────────── */

const bh = BAD.L / 2;
const bw = BAD.W / 2;
const bl = BAD.line / 2;
/** Line centres. */
const B_BACK = bh - bl;
const B_SIDE = bw - bl;
const B_SING = BAD.singlesW / 2 - bl;
const B_SSL = BAD.ssl + bl;
const B_LSL = bh - BAD.lsl + bl;

export const BAD_LINES: Line[] = [
  // Boundary first: back boundary lines and doubles side lines, one run.
  loop(B_BACK, B_SIDE, 0.0, 0.16, 1.5),
  // Side lines for singles.
  run(-B_BACK, -B_SING, B_BACK, -B_SING, 0.11, 0.22),
  run(B_BACK, B_SING, -B_BACK, B_SING, 0.13, 0.24),
  // Short service lines.
  run(B_SSL, -B_SIDE, B_SSL, B_SIDE, 0.2, 0.27),
  run(-B_SSL, B_SIDE, -B_SSL, -B_SIDE, 0.22, 0.29),
  // Long service lines for doubles.
  run(B_LSL, -B_SIDE, B_LSL, B_SIDE, 0.26, 0.32),
  run(-B_LSL, B_SIDE, -B_LSL, -B_SIDE, 0.28, 0.34),
  // Centre lines, short service line to back boundary line, each half.
  run(B_SSL, 0, B_BACK, 0, 0.32, 0.38),
  run(-B_SSL, 0, -B_BACK, 0, 0.34, 0.4),
];

/** The singles court lines (for the match): which of BAD_LINES stay lit. */
export const BAD_SINGLES_KEEP = new Set([1, 2, 3, 4, 7, 8]);

export const BAD_DIMS: Dim[] = [
  { a: [-bh, 0, bw], b: [bh, 0, bw], off: [0, 0, 1.25], label: "13.40", s: 0.36, e: 0.56, main: true },
  { a: [-bh, 0, -bw], b: [-bh, 0, bw], off: [-1.25, 0, 0], label: "6.10", s: 0.39, e: 0.58, main: true },
  { a: [bh, 0, -BAD.singlesW / 2], b: [bh, 0, BAD.singlesW / 2], off: [0.85, 0, 0], label: "5.18", s: 0.42, e: 0.6 },
  { a: [0, 0, -bw], b: [BAD.ssl, 0, -bw], off: [0, 0, -0.9], label: "1.98", s: 0.44, e: 0.62 },
  { a: [bh - BAD.lsl, 0, -bw], b: [bh, 0, -bw], off: [0, 0, -0.9], label: "0.76", s: 0.46, e: 0.64 },
];

export const BAD_NOTES: Note[] = [
  { at: [-B_SSL, 0, -1.4], text: "SHORT SERVICE LINE", s: 0.86, e: 0.96 },
  { at: [-B_LSL, 0, -1.9], text: "LONG SERVICE LINE · DOUBLES", s: 0.88, e: 0.98 },
  { at: [-B_BACK, 0, 1.6], text: "BACK BOUNDARY LINE", s: 0.9, e: 1 },
  { at: [-3.6, 0, B_SING], text: "SIDE LINE · SINGLES", s: 0.92, e: 1 },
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

export const TEN_LINES: Line[] = [
  // Baselines and doubles sidelines.
  loop(T_BASE, T_SIDE, 0.0, 0.22, 1.5),
  // Singles sidelines.
  run(-T_BASE, -T_SING, T_BASE, -T_SING, 0.16, 0.32),
  run(T_BASE, T_SING, -T_BASE, T_SING, 0.19, 0.35),
  // Servicelines, between the singles sidelines.
  run(T_SERV, -T_SING, T_SERV, T_SING, 0.3, 0.38),
  run(-T_SERV, T_SING, -T_SERV, -T_SING, 0.33, 0.41),
  // Centre serviceline, serviceline to the net, each side.
  run(T_SERV, 0, 0, 0, 0.38, 0.46),
  run(-T_SERV, 0, 0, 0, 0.4, 0.48),
  // Centre marks: 10 cm, inside each baseline.
  run(T_BASE, 0, th - TEN.line - TEN.centreMark, 0, 0.46, 0.5, 1.8),
  run(-T_BASE, 0, -(th - TEN.line - TEN.centreMark), 0, 0.47, 0.51, 1.8),
];

export const TEN_DIMS: Dim[] = [
  { a: [-th, 0, tw], b: [th, 0, tw], off: [0, 0, 1.45], label: "23.77", s: 0.46, e: 0.66, main: true },
  { a: [-th, 0, -tw], b: [-th, 0, tw], off: [-1.45, 0, 0], label: "10.97", s: 0.5, e: 0.68, main: true },
  { a: [th, 0, -ts], b: [th, 0, ts], off: [1.0, 0, 0], label: "8.23", s: 0.54, e: 0.7 },
  { a: [0, 0, -ts], b: [TEN.service, 0, -ts], off: [0, 0, -2.4], label: "6.40", s: 0.56, e: 0.72 },
];

export const TEN_NOTES: Note[] = [
  { at: [-T_SERV, 0, -2.2], text: "SERVICELINE", s: 0.5, e: 0.7 },
  { at: [-T_BASE + 0.1, 0, 0], text: "CENTRE MARK · 10 CM", s: 0.52, e: 0.72 },
  { at: [-8.5, 0, -T_SING], text: "SINGLES SIDELINE", s: 0.54, e: 0.74 },
  { at: [-9.5, 0, -T_SIDE], text: "DOUBLES SIDELINE", s: 0.56, e: 0.76 },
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

export const SQ_FLOOR: Line[] = [
  // Where the walls meet the floor.
  loop(sh, sw, 0.0, 0.18, 1.3),
  // Short line, full width.
  run(S_SHORT, -sw, S_SHORT, sw, 0.18, 0.28),
  // Half court line, back wall to the short line.
  run(SQ_BACK, 0, S_SHORT, 0, 0.26, 0.34),
  // Service boxes: the inner side, then the back, meeting at line centres.
  run(S_SHORT, -BOX_SIDE, BOX_BACK, -BOX_SIDE, 0.32, 0.38),
  run(BOX_BACK, -BOX_SIDE, BOX_BACK, -sw, 0.35, 0.4),
  run(S_SHORT, BOX_SIDE, BOX_BACK, BOX_SIDE, 0.33, 0.39),
  run(BOX_BACK, BOX_SIDE, BOX_BACK, sw, 0.36, 0.41),
];

/** Wall markings, at the centre of each 50 mm line (heights to lower edges + 25 mm). */
const yFront = SQ.frontLine + sl;
const yServ = SQ.serviceLine + sl;
const yTin = SQ.tin - sl;
const yBack = SQ.backLine + sl;

export const SQ_WALL_LINES: Line[] = [
  // Tin, service line and front wall line, across the front wall.
  { pts: P([[SQ_FRONT, yTin, -sw], [SQ_FRONT, yTin, sw]]), n: 2, s: 0.56, e: 0.64, w: 1.4 },
  { pts: P([[SQ_FRONT, yServ, sw], [SQ_FRONT, yServ, -sw]]), n: 2, s: 0.6, e: 0.68, w: 1.4 },
  { pts: P([[SQ_FRONT, yFront, -sw], [SQ_FRONT, yFront, sw]]), n: 2, s: 0.64, e: 0.72, w: 1.5 },
  // Side wall lines, front wall line to back wall line.
  { pts: P([[SQ_FRONT, yFront, -sw], [SQ_BACK, yBack, -sw]]), n: 2, s: 0.7, e: 0.8, w: 1.4 },
  { pts: P([[SQ_FRONT, yFront, sw], [SQ_BACK, yBack, sw]]), n: 2, s: 0.72, e: 0.82, w: 1.4 },
  // Back wall line.
  { pts: P([[SQ_BACK, yBack, -sw], [SQ_BACK, yBack, sw]]), n: 2, s: 0.8, e: 0.88, w: 1.4 },
];

/** The walls' own edges (the rising corners), drawn as construction. */
export const SQ_CORNERS: [number, number, number][] = [
  [SQ_FRONT, -sw, yFront + 0.5],
  [SQ_FRONT, sw, yFront + 0.5],
  [SQ_BACK, -sw, yBack + 0.25],
  [SQ_BACK, sw, yBack + 0.25],
];

export const SQ_DIMS: Dim[] = [
  { a: [-sh, 0, sw], b: [sh, 0, sw], off: [0, 0, 1.15], label: "9.75", s: 0.42, e: 0.6, main: true },
  { a: [sh, 0, -sw], b: [sh, 0, sw], off: [1.15, 0, 0], label: "6.40", s: 0.46, e: 0.62, main: true },
  { a: [SHORT_BACK_EDGE, 0, -sw], b: [sh, 0, -sw], off: [0, 0, -0.95], label: "4.26", s: 0.5, e: 0.64 },
];

/** The front wall line's height, dimensioned up the near front corner. */
export const SQ_HEIGHTS: Dim[] = [
  { a: [SQ_FRONT, 0, sw], b: [SQ_FRONT, SQ.frontLine, sw], off: [0, 0, 1.55], label: "4.57", s: 0.74, e: 0.86, main: true },
];

/** The other wall heights, lettered at the ends of their lines. */
export const SQ_WALL_LABELS: Note[] = [
  { at: [SQ_FRONT, yServ, sw], text: "1.78", s: 0.66, e: 0.78 },
  { at: [SQ_FRONT, yTin, sw], text: "0.48", s: 0.62, e: 0.74 },
  { at: [SQ_BACK, yBack, sw], text: "2.13", s: 0.84, e: 0.94 },
];

export const SQ_NOTES: Note[] = [
  { at: [SQ_FRONT, yTin, -1.6], text: "TIN", s: 0.66, e: 0.8 },
  { at: [SQ_FRONT, yServ, -1.2], text: "SERVICE LINE", s: 0.68, e: 0.82 },
  { at: [SQ_FRONT, yFront, -0.8], text: "FRONT WALL LINE", s: 0.7, e: 0.84 },
  { at: [BOX_BACK - 0.8, 0, -BOX_SIDE - 0.8], text: "SERVICE BOX · 1.60", s: 0.6, e: 0.78 },
  { at: [S_SHORT, 0, 1.0], text: "SHORT LINE", s: 0.58, e: 0.76 },
];

/* ─── Extents, for framing ─── */

/** Everything any beat draws at the resting scale: tennis and its
 *  dimensions on the floor, the squash front wall above it. */
export const FRAME_PTS: number[] = (() => {
  const out: number[] = [];
  const hx = th + 1.8;
  const hz = tw + 1.8;
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) out.push(x, 0, z);
  for (const z of [-sw, sw]) out.push(SQ_FRONT, yFront + 0.5, z);
  for (const z of [-tw - TEN.postOut, tw + TEN.postOut]) out.push(0, TEN.postH, z);
  return out;
})();

/** The badminton plan and its dimensions: the opening sheet, framed close. */
export const PLAN_PTS: number[] = (() => {
  const out: number[] = [];
  for (const x of [-bh - 1.7, bh + 1.3]) for (const z of [-bw - 1.3, bw + 1.7]) out.push(x, 0, z);
  return out;
})();

/** The badminton court in three-quarter view, its dimensions and its net:
 *  the first court's own framing, before the pull back to the shared scale. */
export const BAD3_PTS: number[] = (() => {
  const out: number[] = [];
  for (const x of [-bh - 1.5, bh + 1.3]) for (const z of [-bw - 1.3, bw + 1.6]) out.push(x, 0, z);
  for (const z of [-bw, bw]) out.push(0, BAD.postH, z);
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
