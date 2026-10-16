/**
 * THE COURT. One drawing, five beats, scrubbed by the scroll. Each court is
 * made the way a court is made: set out by construction, its lines run by the
 * plotter (the outline, in the drawing colour), then painted (the ink, the
 * night's white, following the head), and only then dimensioned.
 *
 *   01 BADMINTON  on the drawing board first, in plan and close: the net's
 *                 line and both diagonals (BWF: 14.723 m, the check that the
 *                 court is square), then every line of Law 1, painted and
 *                 dimensioned. Then the sheet tilts up into space, pulling
 *                 back to the one scale all three courts share, and the net
 *                 rises.
 *   02 TENNIS     set out round it as the ITF's Appendix X has it: the net's
 *                 line, N to N; tapes pegged at A and B, swung to 16.18 m and
 *                 11.89 m until they meet at each corner; the baseline checked
 *                 at 10.97 m. Then its lines, at the same scale, so the
 *                 badminton court is left inside it as a drawing.
 *   03 SQUASH     its diagonals (11.665 m), the floor, then its walls rise
 *                 with their lines. All three now stand in one drawing.
 *   04 GAME ON    back to the badminton court, closer: a rally, the shot that
 *                 lands in, and the score taken the app's way (match.ts).
 *   05 SETTLED    the court fee split Equal, settled, all clear (match.ts).
 *
 * The metre grid on the floor is lit under the court being drawn, so the
 * three floors can be compared square metre by square metre: the scale never
 * changes between them.
 *
 * Sources: spec.ts (every number) and geometry.ts (every line); match.ts for
 * the last two beats. Illustrative: the rally, and which side served,
 * labelled so in the figure.
 *
 * A pure function of its frame, so the scroll scrubs it both ways.
 */

import {
  easeInOut,
  easeOut,
  fitBox,
  lerp,
  restExtents,
  seg,
  smooth,
  type Fit,
  type View,
} from "@/components/services/scene/engine";

import {
  at,
  badNet,
  construct,
  DASH,
  dim,
  figure,
  floorFill,
  floorGrid,
  notes,
  plot,
  plotAll,
  plotAllInked,
  plotInked,
  regMark,
  squashWalls,
  tenNet,
  type Ink,
} from "./draw";
import {
  BAD_CONS,
  BAD_DIMS,
  BAD_FOOT,
  BAD_LINES,
  BAD_NOTES,
  BAD_SINGLES_ENDS,
  BAD_SINGLES_KEEP,
  DIAG_AT,
  FRAME_PTS,
  MATCH_PTS,
  PLAN_PTS,
  SQ_CONS,
  SQ_DIMS,
  SQ_FLOOR,
  SQ_FOOT,
  SQ_HEIGHTS,
  SQ_NOTES,
  SQ_WALL_LABELS,
  SQ_WALL_LINES,
  SQ_WALL_NEAR,
  TEN_CHECK,
  TEN_CONS,
  TEN_CORNERS,
  TEN_DIMS,
  TEN_FOOT,
  TEN_LINES,
  TEN_MARKS,
  TEN_NOTES,
  TEN_PEN,
  TEN_TAPE_LABELS,
} from "./geometry";
import { clearAt, rally, scoreBoard, split, type MatchFrame } from "./match";
import type { Painter } from "./painter";
import { AREA, BAD, SQ } from "./spec";

export const BEAT_COUNT = 5;

/* ─── Camera ─── */
const YAW0 = -0.6;
const PITCH0 = 0.54;
const DIST0 = 42;
const ORBIT = 0.09;
const PLAN = Math.PI / 2 - 1e-4;
const YAW_M = -0.64;
const PITCH_M = 0.5;
const DIST_M = 30;

/** The one scale: tennis and everything drawn round it, fitted once. */
const EXT = restExtents([YAW0 - ORBIT, YAW0, YAW0 + ORBIT], PITCH0, DIST0, FRAME_PTS);
/** The drawing board: the badminton plan and its dimensions, framed close. */
const EXT_P = restExtents([0], PLAN, DIST0, PLAN_PTS);
const EXT_M = restExtents([YAW_M - 0.07, YAW_M, YAW_M + 0.07], PITCH_M, DIST_M, MATCH_PTS);

export type CourtFrame = {
  p: Painter;
  view: View;
  t: number;
  /** Beat coordinate: 0..4 at each beat's centre. */
  u: number;
  /** Build of each beat, 0..1. */
  B: number[];
  /** Fit box for the drawing, in drawing px. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Top of the free region (the figure block), the lowest y legible
   *  lettering may reach, and the right edge labels align to. */
  top: number;
  bottom: number;
  edge: number;
  px: number;
  py: number;
  xray: boolean;
  /** Fewer labels: small stages and phones. */
  compact: boolean;
};

const FIT: Fit = { k: 1, x: 0, y: 0 };
const FIT_M: Fit = { k: 1, x: 0, y: 0 };
const FIT_P: Fit = { k: 1, x: 0, y: 0 };
const Q = new Float32Array(3);

/** How far the ink trails the plotter head, in build units. */
const LAG = 0.09;
/** Court paint: the night's white, its bloom kept low so the lines read as
 *  lines (a whole court of hot ink at full bloom burns into a neon sign). */
const PAINT = 0.86;
const PAINT_GLOW = 0.55;

const NAMES = [
  ["FIG. 01", "BADMINTON · BWF LAW 1"],
  ["FIG. 02", "TENNIS · ITF RULE 1"],
  ["FIG. 03", "SQUASH · WORLD SQUASH"],
  ["FIG. 04", "THE MATCH · ILLUSTRATIVE"],
  ["FIG. 05", "THE SPLIT · ILLUSTRATIVE"],
] as const;
const m2 = (v: number) => `AREA · ${v.toFixed(2)} M²`;
const EXTRA: string[][] = [
  [m2(AREA.bad), `DIAGONAL · ${BAD.diagonal.toFixed(3)} M`, "GRID · 1 M"],
  [m2(AREA.ten), `${(AREA.ten / AREA.bad).toFixed(2)} × BADMINTON · ONE SCALE`, "SET OUT · ITF APPENDIX X"],
  [m2(AREA.sq), `DIAGONAL · ${SQ.diagonal.toFixed(3)} M`, "THREE COURTS · ONE SCALE"],
  ["BADMINTON · SINGLES", "ONE SCORE PER TEAM"],
  ["EQUAL · ÷ 2", "COURT FEE · SETTLED"],
];

/** A court that is no longer the subject goes back to being a drawing: its
 *  lines in the drawing colour, faint, at the same scale. One scratch ink,
 *  filled per call and consumed at once, so a frame allocates nothing. */
const GHOST: Ink = { a: 0, hot: false, glow: 0.22, heads: false, dash: null };
const ghostInk = (a: number, dash: readonly number[] | null = null): Ink => {
  GHOST.a = a;
  GHOST.dash = dash;
  return GHOST;
};
/** The squash wall lines on the walls nearest the eye (geometry.ts
 *  SQ_WALL_NEAR), drawn as the drawing rather than painted: a cutaway. One
 *  scratch ink, filled per call. */
const CUT: Ink = { a: 0, hot: false, glow: 0.35, heads: true, dash: DASH.wall };
/** For the match: the doubles-only lines as the drawing (GHOST as last set),
 *  the singles court's own lines left to the paint. */
const doublesOnly = (i: number): Ink | null => (BAD_SINGLES_KEEP.has(i) ? null : GHOST);
/** How painted each badminton line is during the match (matchK, per frame). */
let matchK = 0;
const singlesPaint = (i: number) => (matchK <= 0 || BAD_SINGLES_KEEP.has(i) ? 1 : 1 - matchK);
const M: MatchFrame = { p: null as unknown as Painter, view: null as unknown as View, compact: false };

/** Lettered points of a construction (the ITF's letters). */
function letters(p: Painter, view: View, b: number, a: number): void {
  if (a <= 0.01) return;
  for (const m of TEN_MARKS) {
    const q = smooth(seg(b, m.s, m.s + 0.04)) * a;
    if (q <= 0.01) continue;
    at(view, m.at[0], m.at[1], m.at[2], Q);
    p.dot(Q[0], Q[1], 1.8, q, true, 2);
    p.label(m.text, Q[0] + m.dx, Q[1] + m.dy, q, { hot: true, size: 10, weight: 600, align: m.dx < 0 ? "r" : "l" });
  }
}

/** A diagonal's figure, checked, where the first diagonal passes. */
function diagCheck(p: Painter, view: View, where: [number, number, number], text: string, q: number, a: number): void {
  const k = smooth(q) * a;
  if (k <= 0.01) return;
  at(view, where[0], where[1], where[2], Q);
  p.label(text, Q[0] + 10, Q[1] - 12, k, { hot: true, size: 10 });
}

/** Draw the court for this frame: a function of the scroll, the builds and
 *  the pointer, with no motion of its own. */
export function drawCourt(f: CourtFrame): void {
  const { p, view, B, u } = f;
  const [b0, b1, b2, b3, b4] = B;

  /* ── Camera ── */
  fitBox(EXT, f.x0, f.x1, f.y0, f.y1, FIT);
  fitBox(EXT_M, f.x0, f.x1, f.y0, f.y1, FIT_M);
  // The drawing board stays clear of the figure block in the top-right corner.
  fitBox(EXT_P, f.x0, f.x1, f.y0 + (f.compact ? 0 : 84), Math.min(f.y1, f.bottom), FIT_P);
  // Tilt up into space and pull back to the shared scale, together.
  const tilt = easeInOut(seg(b0, 0.6, 0.86));
  const dolly = easeInOut(seg(b3, 0, 0.24));
  const orbit = ORBIT * Math.max(-1, Math.min(1, (u - 1) / 1.4));
  let yaw = lerp(0, YAW0 + orbit, tilt);
  // Squash's walls want a lower eye.
  let pitch = lerp(PLAN, PITCH0, tilt) - 0.1 * smooth(seg(b2, 0.2, 0.5)) * (1 - smooth(seg(b3, 0, 0.2)));
  yaw = lerp(yaw, YAW_M + 0.07 * Math.max(-1, Math.min(1, u - 3.4)), dolly);
  pitch = lerp(pitch, PITCH_M, dolly);
  const dist = lerp(DIST0, DIST_M, dolly);
  const k = lerp(lerp(FIT_P.k, FIT.k, tilt), FIT_M.k, dolly);
  const cx = lerp(lerp(FIT_P.x, FIT.x, tilt), FIT_M.x, dolly);
  const cy = lerp(lerp(FIT_P.y, FIT.y, tilt), FIT_M.y, dolly);
  yaw += f.px * 0.05 * tilt;
  pitch += f.py * 0.025 * tilt;
  view.set(yaw, pitch, dist, k * dist, cx, cy);
  view.radius = 14;

  /* ── Who is the subject ── */
  const ghostBad = smooth(seg(b1, 0, 0.16));
  const back = smooth(seg(b3, 0.04, 0.24));
  const badHot = Math.max(1 - ghostBad, back);
  const tenGhost = smooth(seg(b2, 0, 0.16));
  const tenGone = smooth(seg(b3, 0, 0.18));
  const sqGone = smooth(seg(b3, 0, 0.18));
  const match = back;

  /* ── The floor: the metre grid, lit under the court being drawn ── */
  {
    const grow = smooth(seg(b1, 0.36, 0.62));
    const shrink = smooth(seg(b2, 0.12, 0.3));
    let hx = lerp(lerp(BAD_FOOT.hx, TEN_FOOT.hx, grow), SQ_FOOT.hx, shrink);
    let hz = lerp(lerp(BAD_FOOT.hz, TEN_FOOT.hz, grow), SQ_FOOT.hz, shrink);
    hx = lerp(hx, BAD_FOOT.hx, back);
    hz = lerp(hz, BAD.singlesW / 2, back);
    const litA = smooth(seg(b0, 0.2, 0.42)) * (1 - 0.65 * dolly);
    floorGrid(p, view, smooth(seg(b0, 0, 0.12)) * lerp(1, 0.55, dolly), 13, 8, { hx, hz, a: litA });
  }

  /* ── Construction: each court set out before a line is painted ── */
  const badCons = 1 - smooth(seg(b0, 0.5, 0.66));
  if (b0 > 0 && badCons > 0) {
    construct(p, view, BAD_CONS, b0, badCons);
    diagCheck(p, view, DIAG_AT.bad, `DIAGONAL · ${BAD.diagonal.toFixed(3)} ✓`, seg(b0, 0.18, 0.24), badCons);
  }
  const tenCons = 1 - smooth(seg(b1, 0.6, 0.76));
  if (b1 > 0 && tenCons > 0) {
    construct(p, view, TEN_CONS, b1, tenCons, TEN_PEN);
    for (const c of TEN_CORNERS) {
      at(view, c.at[0], 0, c.at[1], Q);
      regMark(p, Q[0], Q[1], seg(b1, c.s - 0.01, c.s + 0.04), tenCons);
    }
    letters(p, view, b1, tenCons);
    if (!f.compact) {
      for (const n of TEN_TAPE_LABELS) {
        const q = smooth(seg(b1, n.s, n.e)) * tenCons;
        if (q <= 0.01) continue;
        at(view, n.at[0], n.at[1], n.at[2], Q);
        p.label(n.text, Q[0], Q[1] - 10, q, { align: "c", size: 10 });
      }
    }
    dim(p, view, TEN_CHECK, seg(b1, TEN_CHECK.s, TEN_CHECK.e), 1 - smooth(seg(b1, 0.5, 0.6)));
  }
  const sqCons = (1 - smooth(seg(b2, 0.46, 0.62))) * (1 - sqGone);
  if (b2 > 0 && sqCons > 0) {
    construct(p, view, SQ_CONS, b2, sqCons);
    diagCheck(p, view, DIAG_AT.sq, `DIAGONAL · ${SQ.diagonal.toFixed(3)} ✓`, seg(b2, 0.15, 0.21), sqCons);
  }

  /* ── Ghosts, behind everything ── */
  if (b1 > 0 && tenGone < 1 && tenGhost > 0) {
    // Tennis, once squash takes the stage: a dashed drawing round the rest.
    const a = tenGhost * (1 - tenGone);
    if (a > 0.01) plotAll(p, view, TEN_LINES, 1, ghostInk(0.26 * a, DASH.ghost));
  }

  /* ── Squash walls, behind the lines that sit on them ── */
  const wallRise = seg(b2, 0.24, 0.46) * (1 - sqGone);
  squashWalls(p, view, wallRise, 1 - sqGone);

  /* ── Badminton ── */
  {
    // Painted while it is the subject (beat 1, and again for the match); a
    // drawing inside the others. For the match only the singles court stays
    // painted; the doubles-only lines fall back to the drawing.
    if (badHot < 1) plotAll(p, view, BAD_LINES, b0, ghostInk(0.34 * (1 - badHot)));
    matchK = match;
    if (badHot > 0) plotAllInked(p, view, BAD_LINES, b0, LAG, PAINT * badHot, PAINT_GLOW * badHot, singlesPaint);
    if (match > 0) {
      // The doubles-only lines go back to being the drawing; the singles
      // court is closed by its own ends, painted.
      plotAll(p, view, BAD_LINES, 1, ghostInk(0.3 * match), doublesOnly);
      for (const L of BAD_SINGLES_ENDS) plotInked(p, view, L, match, match, PAINT, PAINT_GLOW);
    }
    // The court surface, lit once the paint is on.
    const fill = smooth(seg(b0, 0.5, 0.62)) * (1 - ghostBad) * (1 - match);
    if (fill > 0) floorFill(p, view, BAD_FOOT.hx, BAD_FOOT.hz, 0.045 * fill, 0.25);
  }

  /* ── Tennis, painted while it is the subject ── */
  if (b1 > 0 && tenGhost < 1) {
    const a = 1 - tenGhost;
    plotAllInked(p, view, TEN_LINES, b1, LAG, PAINT * a, PAINT_GLOW * a);
    const fill = smooth(seg(b1, 0.66, 0.78)) * a;
    if (fill > 0) floorFill(p, view, TEN_FOOT.hx, TEN_FOOT.hz, 0.035 * fill, 0.2);
  }

  /* ── Squash floor and wall lines ── */
  if (b2 > 0 && sqGone < 1) {
    const a = 1 - sqGone;
    plotAllInked(p, view, SQ_FLOOR, b2, LAG, PAINT * a, PAINT_GLOW * a);
    // The wall lines ride up with their walls as they sink away again. A
    // cutaway: the walls nearest the eye (the back wall, the side wall at
    // +z; the camera never leaves that quadrant) stay a drawing, so their
    // lines do not cross the floor's paint and the court reads as a room
    // rather than a roof. The front wall and the far side wall are painted.
    const sink = 1 - easeOut(1 - sqGone);
    if (sink < 1) {
      for (let i = 0; i < SQ_WALL_LINES.length; i++) {
        const L = SQ_WALL_LINES[i];
        const t = seg(b2, L.s, L.e);
        if (t <= 0) continue;
        if (SQ_WALL_NEAR.has(i)) {
          CUT.a = 0.5 * a;
          plot(p, view, L, t, CUT);
          continue;
        }
        const ti = seg(b2, L.s + LAG * 0.6, L.e + LAG * 0.6);
        plotInked(p, view, L, t, ti, PAINT * a, PAINT_GLOW * a);
      }
    }
    const fill = smooth(seg(b2, 0.5, 0.62)) * a;
    if (fill > 0) floorFill(p, view, SQ_FOOT.hx, SQ_FOOT.hz, 0.05 * fill, 0.25);
  }

  /* ── Nets ── */
  const badRise = Math.max(seg(b0, 0.76, 0.94) * (1 - smooth(seg(b1, 0, 0.2))), smooth(seg(b3, 0.1, 0.3)));
  badNet(p, view, badRise, 1, b0 >= 0.97 && b1 <= 0 && !f.compact);
  const tenRise = seg(b1, 0.7, 0.9) * (1 - smooth(seg(b2, 0, 0.18)));
  tenNet(p, view, tenRise, 1, b1 >= 0.97 && b2 <= 0 && !f.compact);

  /* ── Dimensions ── */
  const badDimA = 1 - smooth(seg(b1, 0, 0.14));
  if (badDimA > 0) for (const d of BAD_DIMS) dim(p, view, d, seg(b0, d.s, d.e), badDimA);
  const tenDimA = 1 - smooth(seg(b2, 0, 0.14));
  if (b1 > 0 && tenDimA > 0) for (const d of TEN_DIMS) dim(p, view, d, seg(b1, d.s, d.e), tenDimA);
  const sqDimA = 1 - smooth(seg(b3, 0, 0.16));
  if (b2 > 0 && sqDimA > 0) {
    for (const d of SQ_DIMS) dim(p, view, d, seg(b2, d.s, d.e), sqDimA);
    for (const d of SQ_HEIGHTS) dim(p, view, d, seg(b2, d.s, d.e), sqDimA);
    // The lesser wall heights only where there is room to letter them: on a
    // phone the walls are a few dozen px tall and the copy beside the
    // drawing states every one of them.
    if (!f.compact) for (const n of SQ_WALL_LABELS) {
      const q = smooth(seg(b2, n.s, n.e)) * sqDimA;
      if (q <= 0.01) continue;
      at(view, n.at[0], n.at[1], n.at[2], Q);
      p.line(Q[0] + 3, Q[1], Q[0] + 12, Q[1], 0.5 * q, 1, false, 0);
      p.label(n.text, Q[0] + 16, Q[1], q, { size: 10 });
    }
  }

  /* ── The match and the split ── */
  M.p = p;
  M.view = view;
  M.compact = f.compact;
  if (b3 > 0) {
    rally(M, b3, b4);
    scoreBoard(M, b3, b4);
  }
  if (b4 > 0) {
    split(M, b4);
    // The singles court painted from inside once the fee is settled.
    const settled = smooth(seg(b4, 0.84, 1));
    if (settled > 0) floorFill(p, view, BAD.L / 2, BAD.singlesW / 2, 0.06 * settled, 0.35);
  }

  /* ── Callouts, in the column under the figure block ── */
  if (!f.compact) {
    const col = { edge: f.edge, top: f.top + 142, gap: 18 };
    if (badDimA > 0 && b0 > 0.4) notes(p, view, BAD_NOTES, b0, badDimA, col);
    if (b1 > 0.4 && tenDimA > 0) notes(p, view, TEN_NOTES, b1, tenDimA, col);
    if (b2 > 0.4 && sqDimA > 0) notes(p, view, SQ_NOTES, b2, sqDimA, col);
  }

  /* ── The figure block ── */
  const beat = Math.max(0, Math.min(BEAT_COUNT - 1, Math.round(u)));
  const [num, name] = NAMES[beat];
  const base = f.compact ? EXTRA[beat].slice(0, 1) : EXTRA[beat];
  const extra = f.xray
    ? [...base, `CAM · YAW ${Math.round((yaw * 180) / Math.PI)}° · PITCH ${Math.round((pitch * 180) / Math.PI)}°`]
    : base;
  // The closing line: once the split has settled, the balance the home
  // screen shows after it.
  const clear = beat === 4 ? clearAt(b4) : 0;
  figure(p, f.edge, f.top, num, name, B[beat], 1, extra, clear > 0 ? { text: "BALANCE · ALL CLEAR", a: clear } : undefined);

  /* ── X-ray: the drawing's own scaffolding ── */
  if (f.xray) xrayScaffold(f, beat);
}

function xrayScaffold(f: CourtFrame, beat: number): void {
  const { p, view } = f;
  // Axes from the centre spot.
  const axes: [number, number, number, string][] = [
    [8, 0, 0, "X · LENGTH"],
    [0, 3, 0, "Y"],
    [0, 0, 6, "Z · WIDTH"],
  ];
  at(view, 0, 0, 0, Q);
  const ox = Q[0];
  const oy = Q[1];
  for (const [x, y, z, name] of axes) {
    at(view, x, y, z, Q);
    p.line(ox, oy, Q[0], Q[1], 0.5, 1, false, 0);
    p.label(name, Q[0] + 6, Q[1], 0.8, { hot: true, size: 9 });
  }
  // Every court's outline at once, and the setting-out of the one in view:
  // the whole sheet.
  p.dash(DASH.sheet);
  for (const L of [BAD_LINES[0], TEN_LINES[0], SQ_FLOOR[0]]) plot(p, view, L, 1, { a: 0.35, hot: false, glow: 0, heads: false });
  p.dash(null);
  const cons = beat === 0 ? BAD_CONS : beat === 1 ? TEN_CONS : beat === 2 ? SQ_CONS : null;
  if (cons) {
    p.dash(DASH.track);
    for (const L of cons) plot(p, view, L, 1, { a: 0.3, hot: false, glow: 0, heads: false });
    p.dash(null);
  }
}
