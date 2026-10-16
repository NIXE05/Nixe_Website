/**
 * THE COURT. One drawing, five beats, scrubbed by the scroll:
 *
 *   01 BADMINTON  plotted in plan, line by line, to BWF Law 1, and dimensioned;
 *                 then the sheet tilts up into space and the net rises.
 *   02 TENNIS     the ITF court plotted round it AT THE SAME SCALE, so the
 *                 badminton court is left inside it as a ghost.
 *   03 SQUASH     the World Squash floor, then its walls rise with their lines.
 *   04 GAME ON    back to the badminton court, closer: a rally is played out
 *                 (serve from the right court at 20-15, as Law 10 has it, and
 *                 a smash for the game), then the score goes in the app's way,
 *                 one circle per team: 21 : 15. Done.
 *   05 SETTLED    the court fee, CAD 128.00, splits equally between the two
 *                 players, 64.00 each, settles, and the court is inked.
 *
 * Sources: spec.ts (every number) and geometry.ts (every line).
 * Illustrative: the rally, and which side served; labelled so in the figure.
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
  dim,
  figure,
  floorGrid,
  floorRing,
  notes,
  plot,
  plotAll,
  S,
  squashWalls,
  tenNet,
  TIP,
  type Ink,
} from "./draw";
import {
  BAD_DIMS,
  BAD_LINES,
  BAD_NOTES,
  BAD_SINGLES_KEEP,
  BAD3_PTS,
  FRAME_PTS,
  MATCH_PTS,
  PLAN_PTS,
  SQ_DIMS,
  SQ_FLOOR,
  SQ_HEIGHTS,
  SQ_NOTES,
  SQ_WALL_LABELS,
  SQ_WALL_LINES,
  TEN_DIMS,
  TEN_LINES,
  TEN_NOTES,
  type Dim,
  type Line,
} from "./geometry";
import type { Painter } from "./painter";
import { AREA, BAD, FEE, SCORE, SPLITS, SQ } from "./spec";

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

const EXT = restExtents([YAW0 - ORBIT, YAW0, YAW0 + ORBIT], PITCH0, DIST0, FRAME_PTS);
/** The opening sheet: the badminton plan, framed close. The tilt pulls back
 *  from it to the one scale all three courts are drawn at. */
const EXT_P = restExtents([0], PLAN, DIST0, PLAN_PTS);
/** The first court on its own, before the pull back. */
const EXT_B = restExtents([YAW0 - ORBIT, YAW0, YAW0 + ORBIT], PITCH0, DIST0, BAD3_PTS);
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
const FIT_B: Fit = { k: 1, x: 0, y: 0 };
const Q = new Float32Array(3);
const R = new Float32Array(3);

/* ─── The rally (illustrative; see the header) ─── */

type V3 = [number, number, number];
type Shot = { a: V3; b: V3; arch: number; drag: number };
const SERVE_AT: V3 = [3.0, 1.05, -1.1];
const LAND: V3 = [-4.6, 0, -2.0];
const RALLY: Shot[] = [
  // High serve from the right service court (20 is even) to the diagonally
  // opposite one; struck below 1.15 m (Law 9.1.6).
  { a: SERVE_AT, b: [-5.9, 2.7, 1.6], arch: 2.2, drag: 1.7 },
  { a: [-5.9, 2.7, 1.6], b: [5.6, 2.6, -1.9], arch: 1.9, drag: 1.7 },
  // A drop, just over the net.
  { a: [5.6, 2.6, -1.9], b: [-2.4, 0.5, -1.5], arch: 0.55, drag: 1.5 },
  { a: [-2.4, 0.5, -1.5], b: [3.4, 3.05, 1.6], arch: 1.8, drag: 1.6 },
  // The smash: in, for 21-15.
  { a: [3.4, 3.05, 1.6], b: LAND, arch: 0, drag: 1.15 },
];
const SHOT_N = 26;
const SHOT_PTS = RALLY.map((s) => {
  const out = new Float32Array(SHOT_N * 3);
  for (let i = 0; i < SHOT_N; i++) {
    const t = i / (SHOT_N - 1);
    // A shuttle sheds its speed: the horizontal run front-loads, so the
    // flight climbs long and falls steep.
    const h = 1 - Math.pow(1 - t, s.drag);
    out[i * 3] = lerp(s.a[0], s.b[0], h);
    out[i * 3 + 1] = lerp(s.a[1], s.b[1], t) + s.arch * 4 * t * (1 - t);
    out[i * 3 + 2] = lerp(s.a[2], s.b[2], h);
  }
  return out;
});
const SHOT_LINES: Line[] = SHOT_PTS.map((pts) => ({ pts, n: SHOT_N, s: 0, e: 1, w: 1.3 }));
/** The shot's track on the floor, for the plan of the rally. */
const TRACK_LINES: Line[] = SHOT_PTS.map((src) => {
  const pts = new Float32Array(src.length);
  for (let i = 0; i < SHOT_N; i++) {
    pts[i * 3] = src[i * 3];
    pts[i * 3 + 2] = src[i * 3 + 2];
  }
  return { pts, n: SHOT_N, s: 0, e: 1, w: 1 };
});

/* ─── The split ───
   The fee is dimensioned across the court the way the court itself is: its
   whole, then a chain that the net divides into two equal halves, one per
   side. Both stand in the vertical plane over the far side line, where the
   far net post is the chain's dividing extension line. An equal split of a
   singles court's fee. */
const BH = BAD.L / 2;
const BW = BAD.W / 2;
const FEE_TOTAL: Dim = {
  a: [-BH, 0, -BW],
  b: [BH, 0, -BW],
  off: [0, 3.25, 0],
  label: `${FEE.label} · ${FEE.currency} ${FEE.total.toFixed(2)}`,
  s: 0,
  e: 1,
  main: true,
};
const FEE_HALF: Dim[] = [
  { a: [-BH, 0, -BW], b: [0, 0, -BW], off: [0, 2.05, 0], label: `${FEE.currency} ${FEE.each.toFixed(2)}`, s: 0, e: 1, main: true },
  { a: [0, 0, -BW], b: [BH, 0, -BW], off: [0, 2.05, 0], label: `${FEE.currency} ${FEE.each.toFixed(2)}`, s: 0, e: 1, main: true },
];

/** Back boundary between the singles side lines: the singles court's ends,
 *  lit for the match (in the plotted court they are part of the boundary run). */
const SINGLES_ENDS: Line[] = [-1, 1].map((sx) => {
  const x = sx * (BAD.L / 2 - BAD.line / 2);
  const z = BAD.singlesW / 2 - BAD.line / 2;
  const pts = new Float32Array([x, 0, -z, x, 0, z]);
  return { pts, n: 2, s: 0, e: 1, w: 1.5 };
});

const NAMES = [
  ["FIG. 01", "BADMINTON · BWF LAW 1"],
  ["FIG. 02", "TENNIS · ITF RULE 1"],
  ["FIG. 03", "SQUASH · WORLD SQUASH"],
  ["FIG. 04", "THE MATCH · ILLUSTRATIVE"],
  ["FIG. 05", "THE SPLIT · ILLUSTRATIVE"],
] as const;
const m2 = (v: number) => `AREA · ${v.toFixed(2)} M²`;
const EXTRA: string[][] = [
  [m2(AREA.bad), `DIAGONAL · ${BAD.diagonal.toFixed(3)} M`],
  [m2(AREA.ten), `${(AREA.ten / AREA.bad).toFixed(2)} × BADMINTON · ONE SCALE`],
  [m2(AREA.sq), `DIAGONAL · ${SQ.diagonal.toFixed(3)} M`],
  ["BADMINTON · SINGLES"],
  [`${SPLITS[0]} · ÷ 2`, `OF ${SPLITS.join(" · ")}`],
];

/** Court paint: the night's pale, its bloom kept low so the lines read as
 *  lines (Services keeps its hot ink for highlights; a whole court of it
 *  burns into a neon sign). */
const PAINT = 0.86;
const PAINT_GLOW = 0.55;
const HOT: Ink = { a: PAINT, hot: true, glow: PAINT_GLOW };

/** Draw the court for this frame: a function of the scroll, the builds and
 *  the pointer, with no motion of its own. */
export function drawCourt(f: CourtFrame): void {
  const { p, view, B, u } = f;
  const [b0, b1, b2, b3, b4] = B;

  /* ── Camera ── */
  fitBox(EXT, f.x0, f.x1, f.y0, f.y1, FIT);
  fitBox(EXT_M, f.x0, f.x1, f.y0, f.y1, FIT_M);
  // The plan sheet stays clear of the figure block in the top-right corner.
  fitBox(EXT_P, f.x0, f.x1, f.y0 + (f.compact ? 0 : 84), Math.min(f.y1, f.bottom), FIT_P);
  fitBox(EXT_B, f.x0, f.x1, f.y0 + (f.compact ? 0 : 40), f.y1, FIT_B);
  const tilt = easeInOut(seg(b0, 0.66, 0.9));
  // The pull back to the one scale all three courts share, as tennis begins.
  const pull = easeInOut(seg(b1, 0, 0.34));
  const dolly = easeInOut(seg(b3, 0, 0.24));
  const orbit = ORBIT * Math.max(-1, Math.min(1, (u - 1) / 1.4));
  let yaw = lerp(0, YAW0 + orbit, tilt);
  // Squash's walls want a lower eye.
  let pitch = lerp(PLAN, PITCH0, tilt) - 0.1 * smooth(seg(b2, 0.36, 0.7)) * (1 - smooth(seg(b3, 0, 0.2)));
  yaw = lerp(yaw, YAW_M + 0.07 * Math.max(-1, Math.min(1, u - 3.4)), dolly);
  pitch = lerp(pitch, PITCH_M, dolly);
  const dist = lerp(DIST0, DIST_M, dolly);
  const k0 = lerp(lerp(FIT_P.k, FIT_B.k, tilt), FIT.k, pull);
  const k = lerp(k0, FIT_M.k, dolly);
  const cx = lerp(lerp(lerp(FIT_P.x, FIT_B.x, tilt), FIT.x, pull), FIT_M.x, dolly);
  const cy = lerp(lerp(lerp(FIT_P.y, FIT_B.y, tilt), FIT.y, pull), FIT_M.y, dolly);
  yaw += f.px * 0.05 * tilt;
  pitch += f.py * 0.025 * tilt;
  view.set(yaw, pitch, dist, k * dist, cx, cy);
  view.radius = 14;

  /* ── Who is lit ── */
  const ghostBad = smooth(seg(b1, 0, 0.3));
  const back = smooth(seg(b3, 0.04, 0.24));
  const badHot = Math.max(1 - ghostBad, back);
  const tenGhost = smooth(seg(b2, 0, 0.3));
  const tenGone = smooth(seg(b3, 0, 0.2));
  const sqGone = smooth(seg(b3, 0, 0.2));
  const match = back;
  const settled = smooth(seg(b4, 0.84, 1));

  /* ── The floor ── */
  floorGrid(p, view, smooth(seg(b0, 0, 0.18)) * lerp(1, 0.55, dolly));

  /* ── Ghosts, behind everything ── */
  const ghost = (a: number): Ink => ({ a, hot: false, glow: 0.25, heads: false });
  if (b1 > 0 && tenGone < 1) {
    // Tennis, once squash takes the stage.
    const a = tenGhost * (1 - tenGone);
    if (a > 0.01) plotAll(p, view, TEN_LINES, b1, ghost(0.3 * a));
  }

  /* ── Squash walls, behind the lines that sit on them ── */
  const wallRise = seg(b2, 0.44, 0.64) * (1 - sqGone);
  squashWalls(p, view, wallRise, 1 - sqGone);

  /* ── Badminton ── */
  {
    // Lit while it is the court (beat 1, and again for the match), a ghost
    // inside the others. For the match only the singles court stays lit.
    const base = lerp(0.28, PAINT, badHot);
    const inkFor = (i: number): Ink => {
      const lit = match <= 0 || BAD_SINGLES_KEEP.has(i);
      const a = lit ? lerp(base, PAINT, match) : lerp(base, 0.3, match);
      const hot = lit ? badHot > 0.5 : badHot > 0.5 && match < 0.5;
      return { a, hot, glow: hot ? PAINT_GLOW : 0.25 };
    };
    plotAll(p, view, BAD_LINES, b0, HOT, inkFor);
    if (match > 0) for (const L of SINGLES_ENDS) plot(p, view, L, 1, { a: PAINT * match, hot: true, glow: PAINT_GLOW, heads: false });
    // The court inked: its surface lit from inside, once the fee is settled.
    if (settled > 0) {
      const hz = BAD.singlesW / 2;
      const hx = BAD.L / 2;
      p.open(true);
      for (const [x, z] of [
        [-hx, -hz],
        [hx, -hz],
        [hx, hz],
        [-hx, hz],
      ]) {
        at(view, x, 0, z, Q);
        if (x === -hx && z === -hz) p.mv(Q[0], Q[1]);
        else p.ln(Q[0], Q[1]);
      }
      p.close();
      p.fill(0.07 * settled, true, 0.35);
    }
  }

  /* ── Tennis, hot while it is the court ── */
  if (b1 > 0 && tenGhost < 1) {
    const a = 1 - tenGhost;
    plotAll(p, view, TEN_LINES, b1, { a: PAINT * a, hot: true, glow: PAINT_GLOW * a });
  }

  /* ── Squash floor and wall lines ── */
  if (b2 > 0 && sqGone < 1) {
    const a = 1 - sqGone;
    plotAll(p, view, SQ_FLOOR, b2, { a: PAINT * a, hot: true, glow: PAINT_GLOW * a });
    // The wall lines ride up with their walls as they sink away again.
    const sink = 1 - easeOut(1 - sqGone);
    if (sink < 1) {
      for (const L of SQ_WALL_LINES) {
        const lt = seg(b2, L.s, L.e);
        if (lt <= 0) continue;
        plot(p, view, L, lt, { a: PAINT * a, hot: true, glow: PAINT_GLOW * a }, 0);
      }
    }
  }

  /* ── Nets ── */
  const badRise = Math.max(seg(b0, 0.76, 0.96) * (1 - smooth(seg(b1, 0, 0.2))), smooth(seg(b3, 0.1, 0.3)));
  badNet(p, view, badRise, 1, b0 >= 0.97 && b1 <= 0 && !f.compact);
  const tenRise = seg(b1, 0.7, 0.92) * (1 - smooth(seg(b2, 0, 0.18)));
  tenNet(p, view, tenRise, 1, b1 >= 0.97 && b2 <= 0 && !f.compact);

  /* ── Dimensions ── */
  const badDimA = 1 - smooth(seg(b1, 0, 0.18));
  if (badDimA > 0) for (const d of BAD_DIMS) dim(p, view, d, seg(b0, d.s, d.e), badDimA);
  const tenDimA = 1 - smooth(seg(b2, 0, 0.18));
  if (b1 > 0 && tenDimA > 0) for (const d of TEN_DIMS) dim(p, view, d, seg(b1, d.s, d.e), tenDimA);
  const sqDimA = 1 - smooth(seg(b3, 0, 0.16));
  if (b2 > 0 && sqDimA > 0) {
    for (const d of SQ_DIMS) dim(p, view, d, seg(b2, d.s, d.e), sqDimA);
    for (const d of SQ_HEIGHTS) dim(p, view, d, seg(b2, d.s, d.e), sqDimA);
    for (const n of SQ_WALL_LABELS) {
      const q = smooth(seg(b2, n.s, n.e)) * sqDimA;
      if (q <= 0.01) continue;
      at(view, n.at[0], n.at[1], n.at[2], Q);
      p.line(Q[0] + 3, Q[1], Q[0] + 12, Q[1], 0.5 * q, 1, false, 0);
      p.label(n.text, Q[0] + 16, Q[1], q, { size: 10 });
    }
  }

  /* ── The rally ── */
  if (b3 > 0) rally(f, b3, b4);

  /* ── The split ── */
  if (b4 > 0) split(f, b4);

  /* ── Callouts, in the column under the figure block ── */
  if (!f.compact) {
    const col = { edge: f.edge, top: f.top + 128, gap: 18 };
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
  const clear = beat === 4 ? smooth(seg(b4, 0.86, 1)) : 0;
  figure(p, f.edge, f.top, num, name, B[beat], 1, extra, clear > 0 ? { text: "BALANCE · ALL CLEAR", a: clear } : undefined);

  /* ── X-ray: the drawing's own scaffolding ── */
  if (f.xray) xrayScaffold(f);
}

/** Score circle, the app's way: "—" until it is set, then the number. */
function scoreCircle(p: Painter, x: number, y: number, r: number, value: number | null, a: number, team: string, tap: number): void {
  p.circle(x, y, r, 0.85 * a, 1.2, value !== null, value !== null ? 0.8 : 0);
  if (value !== null) p.disc(x, y, r - 1, 0.1 * a);
  p.label(value === null ? "—" : String(value), x, y + 0.5, a, { align: "c", hot: value !== null, size: 17, weight: 600, knock: 0 });
  p.label(team, x, y + r + 13, 0.7 * a, { align: "c", size: 9 });
  if (tap > 0 && tap < 1) p.circle(x, y, r + 30 * easeOut(tap), (1 - tap) * 0.8 * a, 1.2, true, 1);
}

function rally(f: CourtFrame, b3: number, b4: number): void {
  const { p, view } = f;
  const fade = 1 - smooth(seg(b4, 0, 0.22)) * 0.8;
  // Players' marks: where each side stood to serve and receive.
  const marks = smooth(seg(b3, 0.2, 0.3)) * fade;
  if (marks > 0) {
    floorRing(p, view, SERVE_AT[0], SERVE_AT[2], 0.32, 0.6 * marks, true, 1.2);
    floorRing(p, view, -5.9, 1.6, 0.32, 0.45 * marks, false, 1);
    if (!f.compact) {
      at(view, SERVE_AT[0], 0, SERVE_AT[2], Q);
      p.label("TEAM 1 · SERVES AT 20-15", Q[0] + 14, Q[1] + 14, 0.85 * marks * (1 - smooth(seg(b3, 0.7, 0.78))));
      at(view, -5.9, 0, 1.6, R);
      p.label("TEAM 2", R[0] - 12, R[1] + 14, 0.7 * marks * (1 - smooth(seg(b3, 0.7, 0.78))), { align: "r" });
    }
  }
  // The flight: shot by shot, the newest hot, the older ones a fading trace.
  const rho = RALLY.length * easeInOut(seg(b3, 0.28, 0.74));
  const cur = Math.min(RALLY.length - 1, Math.floor(rho));
  for (let i = 0; i <= cur; i++) {
    const tt = i < cur ? 1 : rho - cur;
    if (tt <= 0) continue;
    const newest = i === cur;
    const age = cur - i;
    const a = (newest ? 0.95 : Math.max(0.26, 0.62 - age * 0.09)) * fade;
    // Its track on the floor, dashed: the plan of the shot.
    plot(p, view, TRACK_LINES[i], tt, { a: 0.22 * a, hot: false, glow: 0, dash: [3, 5], heads: false });
    const mid = plot(p, view, SHOT_LINES[i], tt, { a, hot: newest, glow: newest ? 1 : 0.4, heads: false });
    if (mid && newest) {
      p.bloom(TIP[0], TIP[1], 22, 0.7 * fade);
      p.dot(TIP[0], TIP[1], 2.6, fade, true);
    }
  }
  // Landing: in.
  const land = seg(b3, 0.74, 0.84);
  if (land > 0) {
    const a = fade * (1 - smooth(seg(b4, 0.2, 0.4)) * 0.6);
    floorRing(p, view, LAND[0], LAND[2], 0.12 + 0.9 * easeOut(land), (1 - land) * 0.9 * a, true, 1.3);
    floorRing(p, view, LAND[0], LAND[2], 0.12, 0.95 * a, true, 1.5);
    at(view, LAND[0], 0, LAND[2], Q);
    p.label("IN", Q[0] - 12, Q[1] + 2, smooth(land) * a, { align: "r", hot: true, size: 11 });
  }
  // The score goes in the app's way: one circle per team, a dash until it is
  // set, Team 1 then Team 2, then Done. A board over the net.
  const sa = smooth(seg(b3, 0.76, 0.82)) * (1 - smooth(seg(b4, 0, 0.16)));
  if (sa > 0) {
    const q1 = seg(b3, 0.8, 0.88);
    const q2 = seg(b3, 0.87, 0.94);
    const v1 = q1 > 0 ? Math.round(SCORE.team1 * easeOut(q1)) : null;
    const v2 = q2 > 0 ? Math.round(SCORE.team2 * easeOut(q2)) : null;
    at(view, 0, BAD.postH + 2.3, 0, Q);
    const r = 24;
    const gap = 58;
    scoreCircle(p, Q[0] - gap, Q[1], r, v1, sa, "TEAM 1", seg(b3, 0.88, 0.95));
    scoreCircle(p, Q[0] + gap, Q[1], r, v2, sa, "TEAM 2", seg(b3, 0.94, 0.995));
    p.label(":", Q[0], Q[1], sa * (v1 !== null ? 1 : 0.4), { align: "c", hot: v1 !== null, size: 17, weight: 600, knock: 0 });
    p.label("BADMINTON · SINGLES", Q[0], Q[1] - r - 16, 0.7 * sa, { align: "c", size: 9 });
    const done = smooth(seg(b3, 0.95, 1));
    if (done > 0) {
      const w = p.measure("DONE ✓", 10);
      p.rect(Q[0] - w / 2 - 9, Q[1] + r + 22, w + 18, 20, 0.7 * done * sa);
      p.label("DONE ✓", Q[0], Q[1] + r + 32, done * sa, { align: "c", hot: true, size: 10 });
    }
    // A leader from the board down to the net it floats over.
    at(view, 0, BAD.postH, 0, R);
    p.line(Q[0], Q[1] + r + (done > 0 ? 44 : 18), R[0], R[1], 0.3 * sa, 1, false, 0);
  }
}

function split(f: CourtFrame, b4: number): void {
  const { p, view } = f;
  // The whole fee, dimensioned along the far side like any other measure.
  const qt = seg(b4, 0.04, 0.3);
  dim(p, view, FEE_TOTAL, qt, 1, { size: 11 });
  // (Which split, of the four, and the balance after it are read out in the
  // figure block, clear of the dimension lines.)
  // The split: a chain the net divides into two equal halves, one per side.
  for (let i = 0; i < 2; i++) {
    const d = FEE_HALF[i];
    const q = seg(b4, 0.34 + i * 0.06, 0.62 + i * 0.06);
    dim(p, view, d, q, 1, { size: 11 });
    const lab = smooth(seg(q, 0.7, 1));
    if (lab <= 0) continue;
    const mx = (d.a[0] + d.b[0]) / 2;
    at(view, mx, d.off[1], d.a[2], Q);
    const st = smooth(seg(b4, 0.68 + i * 0.07, 0.8 + i * 0.07));
    const team = i === 0 ? "TEAM 2" : "TEAM 1";
    p.label(st > 0 ? `${team} · ✓ SETTLED` : team, Q[0], Q[1] + 15, lab * (0.65 + 0.35 * st), { align: "c", size: 9, hot: st > 0.5 });
  }
  // The net is what splits it: its post lit as the chain divides there.
  const post = smooth(seg(b4, 0.34, 0.5)) * (1 - smooth(seg(b4, 0.9, 1)) * 0.5);
  if (post > 0) {
    at(view, 0, 0, -BAD.W / 2, Q);
    at(view, 0, BAD.postH, -BAD.W / 2, R);
    p.line(Q[0], Q[1], R[0], R[1], 0.9 * post, 1.6, true, 1);
  }
}

function xrayScaffold(f: CourtFrame): void {
  const { p, view } = f;
  // Axes from the centre spot.
  const axes: [number, number, number, string][] = [
    [8, 0, 0, "X · LENGTH"],
    [0, 3, 0, "Y"],
    [0, 0, 6, "Z · WIDTH"],
  ];
  at(view, 0, 0, 0, Q);
  for (const [x, y, z, name] of axes) {
    at(view, x, y, z, R);
    p.line(Q[0], Q[1], R[0], R[1], 0.5, 1, false, 0);
    p.label(name, R[0] + 6, R[1], 0.8, { hot: true, size: 9 });
  }
  // Every court's outline at once: the whole sheet.
  p.dash([4, 4]);
  for (const L of [BAD_LINES[0], TEN_LINES[0], SQ_FLOOR[0]]) plot(p, view, L, 1, { a: 0.35, hot: false, glow: 0, heads: false });
  p.dash(null);
  void S;
}

export function fitOf(): { k: number } {
  return { k: FIT.k };
}
