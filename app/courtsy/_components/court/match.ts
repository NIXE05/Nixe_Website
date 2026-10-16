/**
 * Beats 04 and 05 of the court: a match played and scored on the badminton
 * court, then its court fee split and settled.
 *
 * Sources:
 *   The score entry is the app's own (~/Developer/nixe/internal/courtly-ios,
 *     Courtly/Features/Matches/Views/AddMatchView.swift): one score per team,
 *     "Team 1" and "Team 2"; a ScoreCircleButton that reads "—" until it is
 *     set and then fills with the accent colour, its number in white; tapping
 *     it opens a ScoreWheelSheet, a wheel from 0 to 100 headed "Score" with a
 *     "Done" button.
 *   21-15: a badminton singles result in the app's own capture,
 *     public/apps/courtsy/screen-1.png (third row, "L 15-21 · Singles").
 *     A legal final score under BWF Law 7 (21 points, two clear).
 *   The serve: BWF Law 10.1.1 (in singles, a server whose score is even
 *     serves from the right service court) and Law 9.1.3 (to the diagonally
 *     opposite one); Law 9.1.6, the shuttle struck below 1.15 m.
 *   The split: Expense.SplitType and AddExpenseView.swift's segmented "Split
 *     type" picker, which starts on Equal; EqualSplitStrategy
 *     (CalculateSplitUseCase.swift) divides the total between the
 *     participants. "Court Fee · CAD 128.00 · Settled" is in the app's
 *     capture public/apps/courtsy/screen-3.png; "All clear · Settled up" is
 *     the home screen's balance card (screen-1). The four types are named as
 *     this page names them: Equal · Shares · % · Custom.
 * Illustrative: the rally itself, and which side served. The figure says so.
 */

import { easeInOut, easeOut, lerp, seg, smooth, type View } from "@/components/services/scene/engine";

import { at, DASH, dim, floorFill, floorRing, plot, TIP, type Ink } from "./draw";
import type { Dim, Line } from "./geometry";
import type { Painter } from "./painter";
import { BAD, FEE, SCORE, SPLITS } from "./spec";

const Q = new Float32Array(3);
const R = new Float32Array(3);

/* ─── The rally ─── */

type V3 = [number, number, number];
type Shot = { a: V3; b: V3; arch: number; drag: number };
/** Team 1 serves at 20-15 from its right service court (20 is even). The
 *  server faces -x, so its right hand is -z. */
const SERVE_AT: V3 = [3.0, 1.05, -1.1];
const RECEIVE_AT: V3 = [-5.6, 0, 1.5];
const LAND: V3 = [-4.6, 0, -2.0];
const RALLY: Shot[] = [
  // A high serve to the diagonally opposite service court.
  { a: SERVE_AT, b: [-5.6, 2.5, 1.5], arch: 1.9, drag: 1.7 },
  // A clear to the back.
  { a: [-5.6, 2.5, 1.5], b: [5.4, 2.4, -1.8], arch: 1.6, drag: 1.7 },
  // A drop, just over the net.
  { a: [5.4, 2.4, -1.8], b: [-2.4, 0.5, -1.4], arch: 0.5, drag: 1.5 },
  // A lift.
  { a: [-2.4, 0.5, -1.4], b: [3.4, 2.9, 1.5], arch: 1.6, drag: 1.6 },
  // The smash, in, for 21-15.
  { a: [3.4, 2.9, 1.5], b: LAND, arch: 0, drag: 1.15 },
];
const SHOT_N = 28;
const SHOT_PTS = RALLY.map((s) => {
  const out = new Float32Array(SHOT_N * 3);
  for (let i = 0; i < SHOT_N; i++) {
    const t = i / (SHOT_N - 1);
    // A shuttle sheds its speed: the run along the floor front-loads, so the
    // flight climbs long and falls steep.
    const h = 1 - Math.pow(1 - t, s.drag);
    out[i * 3] = lerp(s.a[0], s.b[0], h);
    out[i * 3 + 1] = lerp(s.a[1], s.b[1], t) + s.arch * 4 * t * (1 - t);
    out[i * 3 + 2] = lerp(s.a[2], s.b[2], h);
  }
  return out;
});
const SHOT_LINES: Line[] = SHOT_PTS.map((pts) => ({ pts, n: SHOT_N, s: 0, e: 1, w: 1.4 }));
/** Each shot's track on the floor: the plan of the rally. */
const TRACK_LINES: Line[] = SHOT_PTS.map((src) => {
  const pts = new Float32Array(src.length);
  for (let i = 0; i < SHOT_N; i++) {
    pts[i * 3] = src[i * 3];
    pts[i * 3 + 2] = src[i * 3 + 2];
  }
  return { pts, n: SHOT_N, s: 0, e: 1, w: 1 };
});

/** Scratch inks, filled per call: a frame allocates nothing. */
const TRACK_INK: Ink = { a: 0, hot: false, glow: 0, dash: DASH.track, heads: false };
const TRACE_INK: Ink = { a: 0, hot: false, glow: 0.3, dash: null, heads: false };

export type MatchFrame = {
  p: Painter;
  view: View;
  compact: boolean;
};

/** The rally, played out across b3 0.2..0.84, fading as the split takes over. */
export function rally(f: MatchFrame, b3: number, b4: number): void {
  const { p, view } = f;
  const fade = 1 - smooth(seg(b4, 0, 0.2)) * 0.85;
  // Where each side stood.
  const marks = smooth(seg(b3, 0.2, 0.3)) * fade;
  if (marks > 0) {
    floorRing(p, view, SERVE_AT[0], SERVE_AT[2], 0.34, 0.65 * marks, true, 1.2);
    floorRing(p, view, RECEIVE_AT[0], RECEIVE_AT[2], 0.34, 0.5 * marks, false, 1);
    const tag = marks * (1 - smooth(seg(b3, 0.8, 0.88)));
    if (tag > 0.01) {
      at(view, SERVE_AT[0], 0, SERVE_AT[2], Q);
      p.label("TEAM 1 · SERVES AT 20 : 15", Q[0] + 16, Q[1] + 14, 0.85 * tag, { size: 10 });
      at(view, RECEIVE_AT[0], 0, RECEIVE_AT[2], R);
      p.label("TEAM 2", R[0] - 14, R[1] + 14, 0.75 * tag, { align: "r", size: 10 });
    }
  }
  // The flight, shot by shot: the shuttle hot with its trail, the shots
  // behind it left as a fading trace with their tracks on the floor.
  const rho = RALLY.length * easeInOut(seg(b3, 0.28, 0.76));
  const cur = Math.min(RALLY.length - 1, Math.floor(rho));
  for (let i = 0; i <= cur; i++) {
    const tt = i < cur ? 1 : Math.min(1, rho - cur);
    if (tt <= 0) continue;
    const newest = i === cur && rho < RALLY.length;
    const age = cur - i;
    const a = (newest ? 0.95 : Math.max(0.24, 0.55 - age * 0.08)) * fade;
    TRACK_INK.a = 0.24 * a;
    plot(p, view, TRACK_LINES[i], tt, TRACK_INK);
    if (newest) {
      // Trace so far, faint; the trail behind the shuttle, hot.
      TRACE_INK.a = 0.3 * a;
      TRACE_INK.glow = 0.3;
      TRACE_INK.dash = null;
      plot(p, view, SHOT_LINES[i], tt, TRACE_INK);
      trail(p, view, SHOT_LINES[i], Math.max(0, tt - 0.28), tt, a);
    } else {
      TRACE_INK.a = 0.75 * a;
      TRACE_INK.glow = 0.25;
      TRACE_INK.dash = DASH.trace;
      plot(p, view, SHOT_LINES[i], tt, TRACE_INK);
    }
  }
  // The last shot lands in.
  const land = seg(b3, 0.76, 0.86);
  if (land > 0) {
    const a = fade * (1 - smooth(seg(b4, 0.2, 0.4)) * 0.6);
    floorRing(p, view, LAND[0], LAND[2], 0.12 + 1.1 * easeOut(land), (1 - land) * 0.9 * a, true, 1.3);
    floorRing(p, view, LAND[0], LAND[2], 0.13, 0.95 * a, true, 1.6);
    if (!f.compact) {
      at(view, LAND[0], 0, LAND[2], Q);
      p.label("IN", Q[0] - 14, Q[1] + 2, smooth(land) * a, { align: "r", hot: true, size: 12, weight: 600 });
    }
  }
}

const WQ = new Float32Array(SHOT_N * 3);
const WS = new Float32Array(SHOT_N * 3);
/** The hot trail: the stretch [t0, t1] of a shot, brightening to the
 *  shuttle, which rides its end (the last stretch leaves its point in TIP). */
function trail(p: Painter, view: View, L: Line, t0: number, t1: number, a: number): void {
  const n = SHOT_N;
  for (let i = 0; i < n * 3; i++) WQ[i] = L.pts[i];
  view.project(WQ, n, WS);
  const steps = 4;
  for (let k = 0; k < steps; k++) {
    const s0 = lerp(t0, t1, k / steps);
    const s1 = lerp(t0, t1, (k + 1) / steps);
    const w = (k + 1) / steps;
    p.polyRange(WS, n, s0, s1, a * (0.25 + 0.75 * w), 1 + w * 0.8, true, 0.4 + 0.6 * w, TIP);
  }
  if (t1 < 1) {
    p.bloom(TIP[0], TIP[1], 26, 0.75 * a);
    p.dot(TIP[0], TIP[1], 2.8, a, true);
  }
}

/* ─── Tap a score. Done. ─── */

/** One team's score circle, the app's way: "—" in a grey ring until it is
 *  set, then filled with the accent, its number in white. */
function scoreCircle(p: Painter, x: number, y: number, r: number, value: number | null, fill: number, a: number, team: string): void {
  p.circle(x, y, r, (0.55 + 0.35 * fill) * a, 1.2, fill > 0.5, fill > 0.5 ? 0.8 : 0.2);
  if (fill > 0) {
    p.disc(x, y, r - 1.5, 0.92 * fill * a, false);
    p.bloom(x, y, r * 2.4, 0.35 * fill * a);
  }
  p.label(value === null || fill <= 0 ? "—" : String(value), x, y + 0.5, a * (fill > 0 ? 1 : 0.55), {
    align: "c",
    hot: true,
    size: 17,
    weight: 600,
    knock: 0,
  });
  p.label(team, x, y + r + 14, 0.72 * a, { align: "c", size: 9 });
}

/** The score wheel: numbers rolling past a selection band to `value`, headed
 *  "SCORE" with "DONE" beneath, as the app's sheet has them. */
function wheel(p: Painter, x: number, y: number, v: number, open: number, done: number): void {
  if (open <= 0.01) return;
  const rowH = 17;
  const rows = 2;
  const w = 46;
  const h = rowH * (rows * 2 + 1) + 8;
  const top = y - h / 2;
  p.alpha *= open;
  // The sheet's frame and header.
  p.rect(x - w / 2, top - 18, w, h + 36, 0.55);
  p.label("SCORE", x, top - 9, 0.75, { align: "c", size: 8 });
  // The band the selection sits in.
  p.line(x - w / 2 + 4, y - rowH / 2, x + w / 2 - 4, y - rowH / 2, 0.55, 1, false, 0);
  p.line(x - w / 2 + 4, y + rowH / 2, x + w / 2 - 4, y + rowH / 2, 0.55, 1, false, 0);
  const base = Math.floor(v);
  const fr = v - base;
  for (let k = -rows - 1; k <= rows + 1; k++) {
    const n = base + k;
    if (n < 0 || n > 100) continue;
    const dy = (k - fr) * rowH;
    const dist = Math.abs(dy) / (rowH * (rows + 0.5));
    if (dist >= 1) continue;
    const centre = Math.abs(dy) < rowH / 2;
    p.label(String(n), x, y + dy, (1 - dist * dist) * (centre ? 1 : 0.55), { align: "c", hot: centre, size: centre ? 13 : 11, weight: centre ? 600 : 500 });
  }
  p.label("DONE", x, top + h + 9, 0.45 + 0.55 * done, { align: "c", size: 8, hot: done > 0.5 });
  p.alpha /= open;
}

/** Each team's moment on the board, in b3: tapped, the wheel rolling, Done. */
const TEAMS = [
  { side: -1, v: SCORE.team1, tap: 0.79, roll: [0.8, 0.865], done: 0.875, name: "TEAM 1" },
  { side: 1, v: SCORE.team2, tap: 0.885, roll: [0.89, 0.945], done: 0.955, name: "TEAM 2" },
] as const;

/** The scoreboard over the net: both circles, the wheel for whichever is
 *  being set, and the tap that opens it. b3 0.74..1, gone early in b4. */
export function scoreBoard(f: MatchFrame, b3: number, b4: number): void {
  const { p, view } = f;
  const sa = smooth(seg(b3, 0.74, 0.8)) * (1 - smooth(seg(b4, 0, 0.14)));
  if (sa <= 0.01) return;
  // Over the net; higher on a phone, where the court below is small and the
  // landing would letter itself under the circles.
  at(view, 0, BAD.postH + (f.compact ? 3.3 : 2.5), 0, Q);
  const r = 22;
  const gap = 62;
  const cx = Q[0];
  const cy = Q[1];
  p.label("BADMINTON · SINGLES", cx, cy - r - 18, 0.7 * sa, { align: "c", size: 9 });
  p.label(":", cx, cy, sa, { align: "c", hot: true, size: 17, weight: 600, knock: 0 });
  // Team 1: tapped, the wheel rolls to 21, Done, filled. Then Team 2.
  for (const t of TEAMS) {
    const x = cx + t.side * gap;
    const tap = seg(b3, t.tap, t.tap + 0.03);
    const roll = easeOut(seg(b3, t.roll[0], t.roll[1]));
    const doneK = seg(b3, t.done - 0.008, t.done);
    const fill = smooth(seg(b3, t.done, t.done + 0.02));
    const open = smooth(seg(b3, t.tap + 0.004, t.tap + 0.02)) * (1 - smooth(seg(b3, t.done + 0.004, t.done + 0.022)));
    scoreCircle(p, x, cy, r, t.v, fill, sa, t.name);
    if (tap > 0 && tap < 1) p.circle(x, cy, r + 26 * easeOut(tap), (1 - tap) * 0.8 * sa, 1.2, true, 1);
    if (open > 0.01) {
      // The wheel opens beside its circle, on the outside of the board.
      const wx = x + t.side * (r + 52);
      p.alpha *= sa;
      wheel(p, wx, cy, t.v * roll, open, doneK);
      p.alpha /= sa;
      p.line(x + t.side * (r + 4), cy, wx - t.side * 27, cy, 0.4 * open * sa, 1, false, 0);
    }
  }
  // A leader from the board down to the net it floats over.
  at(view, 0, BAD.postH, 0, R);
  p.line(cx, cy + r + 24, R[0], R[1], 0.3 * sa, 1, false, 0);
}

/* ─── Tabs settled ─── */

const BH = BAD.L / 2;
const BW = BAD.W / 2;
const SING = BAD.singlesW / 2;
/** The fee is dimensioned across the court the way the court itself is: its
 *  whole, then a chain the net divides into two equal halves, one per side.
 *  Both stand in the vertical plane over the far side line, where the far
 *  net post is the chain's dividing extension line. */
const FEE_TOTAL: Dim = {
  a: [-BH, 0, -BW],
  b: [BH, 0, -BW],
  off: [0, 3.25, 0],
  label: `${FEE.label} · ${FEE.currency} ${FEE.total.toFixed(2)}`,
  s: 0,
  e: 1,
  main: true,
};
/** On a phone the court is small, so the whole stands higher over the
 *  chain, or the two rows of figures run into each other. */
const FEE_TOTAL_HI: Dim = { ...FEE_TOTAL, off: [0, 3.7, 0] };
const FEE_HALF: Dim[] = [
  { a: [-BH, 0, -BW], b: [0, 0, -BW], off: [0, 2.05, 0], label: `${FEE.currency} ${FEE.each.toFixed(2)}`, s: 0, e: 1, main: true },
  { a: [0, 0, -BW], b: [BH, 0, -BW], off: [0, 2.05, 0], label: `${FEE.currency} ${FEE.each.toFixed(2)}`, s: 0, e: 1, main: true },
];

const PICK_W = new Float32Array(SPLITS.length);

/** The split picker, the app's segmented control, standing where the
 *  scoreboard stood; Equal is its default. */
function picker(p: Painter, cx: number, cy: number, a: number, sel: number): number {
  const labels = SPLITS;
  const pad = 12;
  const ws = PICK_W;
  let total = 0;
  for (let i = 0; i < labels.length; i++) total += ws[i] = p.measure(labels[i], 9) + pad * 2;
  const h = 22;
  let x = cx - total / 2;
  const y = cy - h / 2;
  p.label("SPLIT TYPE", cx, y - 12, 0.7 * a, { align: "c", size: 9 });
  p.rect(x, y, total, h, 0.6 * a);
  for (let i = 0; i < labels.length; i++) {
    const w = ws[i];
    if (i > 0) p.line(x, y + 4, x, y + h - 4, 0.35 * a, 1, false, 0);
    const on = i === 0 ? sel : 0;
    if (on > 0) {
      p.open(true);
      p.mv(x + 2, y + 2);
      p.ln(x + w - 2, y + 2);
      p.ln(x + w - 2, y + h - 2);
      p.ln(x + 2, y + h - 2);
      p.close();
      p.fill(0.85 * on * a, false, 0.5);
    }
    p.label(labels[i], x + w / 2, cy + 0.5, a * (on > 0.5 ? 1 : 0.62), { align: "c", size: 9, hot: on > 0.5, knock: on > 0 ? 0 : 0.92 });
    x += w;
  }
  return total;
}

/** The split: Equal chosen, the whole fee dimensioned, divided at the net,
 *  each half settled, all clear. b4 0..1. */
export function split(f: MatchFrame, b4: number): void {
  const { p, view } = f;
  // The picker, where the scoreboard was: Equal, the default, is taken,
  // and the picker gives way to the fee it divides.
  const pa = smooth(seg(b4, 0.04, 0.12)) * (1 - smooth(seg(b4, 0.24, 0.32)));
  if (pa > 0.01) {
    at(view, 0, BAD.postH + (f.compact ? 3.3 : 2.5), 0, Q);
    picker(p, Q[0], Q[1] - 6, pa, smooth(seg(b4, 0.12, 0.18)));
  }
  // The whole fee, dimensioned along the far side like any other measure.
  // Its figure is set above its line, clear of the chain's below it.
  dim(p, view, f.compact ? FEE_TOTAL_HI : FEE_TOTAL, seg(b4, 0.26, 0.46), 1, { size: 12, dy: -11 });
  // Divided at the net: a chain of two equal halves, one per side.
  for (let i = 0; i < 2; i++) {
    const d = FEE_HALF[i];
    const q = seg(b4, 0.44 + i * 0.05, 0.66 + i * 0.05);
    dim(p, view, d, q, 1, { size: 12 });
    const lab = smooth(seg(q, 0.7, 1));
    if (lab <= 0) continue;
    const mx = (d.a[0] + d.b[0]) / 2;
    at(view, mx, d.off[1], d.a[2], Q);
    const st = smooth(seg(b4, 0.68 + i * 0.08, 0.78 + i * 0.08));
    const team = i === 0 ? "TEAM 2" : "TEAM 1";
    p.label(st > 0.02 ? `${team} · ✓ SETTLED` : team, Q[0], Q[1] + 16, lab * (0.7 + 0.3 * st), { align: "c", size: 10, hot: st > 0.5 });
    // That side of the singles court lights as its share is settled.
    if (st > 0) floorFill(p, view, BH / 2, SING, 0.1 * st, 0.4, i === 0 ? -BH / 2 : BH / 2);
  }
  // The net divides it: its far post lit as the chain divides there.
  const post = smooth(seg(b4, 0.44, 0.58)) * (1 - smooth(seg(b4, 0.9, 1)) * 0.5);
  if (post > 0) {
    at(view, 0, 0, -BW, Q);
    at(view, 0, BAD.postH, -BW, R);
    p.line(Q[0], Q[1], R[0], R[1], 0.9 * post, 1.6, true, 1);
  }
}

/** How settled the split is, for the figure block's closing line. */
export function clearAt(b4: number): number {
  return smooth(seg(b4, 0.86, 1));
}
