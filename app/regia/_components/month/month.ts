import { easeInOut, easeOut, lerp, seg, smooth, type View } from "@/components/services/scene/engine";

import type { Painter } from "../hall/painter";

/**
 * THE MONTH. The /regia hero's drawing: November 2026 laid out as a floor
 * in the hall scene's own axonometric, under the booking ledger. The grid is
 * drafted, the dates tick in, the held dates are dashed in, the booked dates
 * rise as lit blocks, and the 14th, the booking the whole page follows,
 * sends a leader up to the ledger that is drafted above it. A month, a date,
 * a booking, its ledger.
 *
 * Sources:
 *   components/RegiaScreens.tsx, RegiaCalendar: November 2026, booked on the
 *     3rd, 9th, 14th, 15th, 21st and 27th, held on the 6th and 18th, weeks
 *     starting on Monday. 1 November 2026 is a Sunday (six blanks ahead).
 *   app/regia/_components/hall/booking.ts: the booking is Sat 14 Nov 2026,
 *     Reception · Main hall, evening.
 *   app/regia page copy: "Every date, held in one calendar."
 * Illustrative, like the calendar it is drawn from: the dates are invented.
 *
 * World units are calendar cells: x runs Monday to Sunday (0 to 7), z runs
 * week by week toward the viewer (0 to 6), y is up. Immediate mode, like the
 * hall: a frame is a pure function of the clock and the layout.
 */

/* ─── The month ─────────────────────────────────────────────────────── */

const LEAD = 6;
const DAYS = 30;
const COLS = 7;
const ROWS = Math.ceil((LEAD + DAYS) / COLS); // 6
const BOOKED = [3, 9, 14, 15, 21, 27];
const HELD = [6, 18];
/** The booking the page follows. */
export const THE_DAY = 14;

const cellOf = (d: number) => {
  const i = LEAD + d - 1;
  return { c: i % COLS, r: Math.floor(i / COLS) };
};

/** Block height of a booked date, in cells. */
const BLOCK_H = 0.34;
const INSET = 0.13;

/* ─── The clock ─────────────────────────────────────────────────────── */

/** When each beat of the entrance runs, in seconds from the first frame. */
export const T = {
  grid: [0.05, 0.95],
  heads: [0.2, 0.8],
  numbers: [0.55, 1.25],
  held: [0.95, 1.6],
  booked: [1.0, 1.95],
  flare: [1.7, 2.3],
  leader: [1.95, 2.55],
  end: 2.7,
} as const;

/* ─── Frame ─────────────────────────────────────────────────────────── */

/** `dist` is the camera's distance in cells: smaller is more perspective. */
export type MonthCam = { yaw: number; pitch: number; dist: number };

export type MonthFrame = {
  p: Painter;
  view: View;
  /** Seconds since the entrance began; Infinity draws the finished month. */
  t: number;
  /** Where the top of the 14th's block lands (canvas px), and the size of
   *  a cell there: the month is framed from the date the page follows. */
  ax: number;
  ay: number;
  cell: number;
  /** The month dissolves above `fadeT` and below `fadeB` (canvas px); NaN
   *  for no fade. */
  fadeT: number;
  fadeB: number;
  cam: MonthCam;
  /** Lines and labels only: the lens's and X-ray's month. */
  drawing: boolean;
  /** The ledger's box (canvas px), which the 14th's leader runs up to;
   *  `bl` NaN for no leader. */
  bl: number;
  bt: number;
  br: number;
  bb: number;
  /** Labels a size down, fewer of them: phones. */
  compact: boolean;
};

const P = new Float32Array(3);
const Q = new Float32Array(3);

const DOW = ["M", "T", "W", "T", "F", "S", "S"];
const NUM = Array.from({ length: DAYS }, (_, i) => String(i + 1));

function frame(view: View, cam: MonthCam, ax: number, ay: number, cell: number): number {
  const D = cam.dist;
  // focal = D·cell: a cell at the sheet's centre is `cell` px across.
  view.set(cam.yaw, cam.pitch, D, D * cell, 0, 0);
  const { c, r } = cellOf(THE_DAY);
  view.pt(c + 0.5 - COLS / 2, BLOCK_H, r + 0.5 - ROWS / 2, P);
  view.set(cam.yaw, cam.pitch, D, D * cell, ax - P[0], ay - P[1]);
  return cell;
}

/** World point (cell coordinates) to the canvas, into `out`. */
const at = (view: View, x: number, y: number, z: number, out: Float32Array = P) =>
  view.pt(x - COLS / 2, y, z - ROWS / 2, out);

/** A segment in cell coordinates, drafted to fraction `t` with a head at the tip. */
function rule(p: Painter, view: View, ax: number, az: number, bx: number, bz: number, t: number, a: number, head: boolean, glow = 0.5): void {
  if (t <= 0) return;
  at(view, ax, 0, az, P);
  at(view, lerp(ax, bx, t), 0, lerp(az, bz, t), Q);
  p.line(P[0], P[1], Q[0], Q[1], a, 1, false, glow);
  if (head && t < 1) p.head(Q[0], Q[1], 0.85);
}

function dashedRect(p: Painter, view: View, x0: number, z0: number, x1: number, z1: number, t: number, a: number, hot: boolean): void {
  if (t <= 0) return;
  // Perimeter, dashed, drawn to fraction t.
  const pts: [number, number][] = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
    [x0, z0],
  ];
  const per = 2 * (x1 - x0 + (z1 - z0));
  const stop = t * per;
  const dash = 0.09;
  const gap = 0.07;
  let acc = 0;
  p.open(true);
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const L = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < L; d += dash + gap) {
      const s = acc + d;
      if (s >= stop) break;
      const e = Math.min(d + dash, L, stop - acc);
      at(view, lerp(ax, bx, d / L), 0.004, lerp(az, bz, d / L), P);
      at(view, lerp(ax, bx, e / L), 0.004, lerp(az, bz, e / L), Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    acc += L;
    if (acc >= stop) break;
  }
  p.stroke(a, 1, hot, 0.5);
}

/** A booked date: a block risen to `h` of its height. */
function block(p: Painter, view: View, c: number, r: number, h: number, a: number, hot: boolean, fill: number, drawing: boolean): void {
  const x0 = c + INSET;
  const x1 = c + 1 - INSET;
  const z0 = r + INSET;
  const z1 = r + 1 - INSET;
  const y = BLOCK_H * h;
  // The top face, lit from inside.
  const corners: [number, number][] = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  if (!drawing && fill > 0) {
    p.open(true);
    corners.forEach(([x, z], i) => {
      at(view, x, y, z, P);
      if (i === 0) p.mv(P[0], P[1]);
      else p.ln(P[0], P[1]);
    });
    p.fillGlow(fill, hot);
  }
  // Footprint, faint.
  p.open(false);
  corners.forEach(([x, z], i) => {
    at(view, x, 0, z, P);
    if (i === 0) p.mv(P[0], P[1]);
    else p.ln(P[0], P[1]);
  });
  at(view, x0, 0, z0, P);
  p.ln(P[0], P[1]);
  p.stroke(a * 0.35, 1, false, 0);
  if (h <= 0.001) return;
  // Uprights.
  p.open(!drawing);
  for (const [x, z] of corners) {
    at(view, x, 0, z, P);
    at(view, x, y, z, Q);
    p.mv(P[0], P[1]);
    p.ln(Q[0], Q[1]);
  }
  p.stroke(a * 0.7, 1, hot, drawing ? 0 : 0.35);
  // Top edges.
  p.open(!drawing);
  corners.forEach(([x, z], i) => {
    at(view, x, y, z, P);
    if (i === 0) p.mv(P[0], P[1]);
    else p.ln(P[0], P[1]);
  });
  at(view, x0, y, z0, P);
  p.ln(P[0], P[1]);
  p.stroke(a, drawing ? 1 : 1.15, hot, drawing ? 0 : 0.8);
}

/**
 * Draw the month at time `t`. Returns true while the entrance is still
 * moving, so the host keeps asking for frames; false once it rests.
 */
export function drawMonth(f: MonthFrame): boolean {
  const { p, view, drawing } = f;
  const t = f.t;
  const k = frame(view, f.cam, f.ax, f.ay, f.cell);
  const size = f.compact ? 8 : 9;

  /* ── The sheet: rows, then columns, each with its plotter head ── */
  const gT = seg(t, T.grid[0], T.grid[1]);
  const lineA = drawing ? 0.62 : 0.34;
  for (let r = 0; r <= ROWS; r++) {
    const lt = easeInOut(seg(gT, r * 0.07, r * 0.07 + 0.5));
    rule(p, view, 0, r, COLS, r, lt, lineA, !drawing, drawing ? 0 : 0.45);
  }
  for (let c = 0; c <= COLS; c++) {
    const lt = easeInOut(seg(gT, 0.3 + c * 0.035, 0.3 + c * 0.035 + 0.45));
    rule(p, view, c, 0, c, ROWS, lt, lineA, !drawing, drawing ? 0 : 0.45);
  }
  // Construction: the outer rules run on past the sheet, dashed, and fade.
  const ext = smooth(seg(t, T.grid[0] + 0.5, T.grid[1] + 0.3));
  if (ext > 0) {
    p.open(false);
    for (const r of [0, ROWS]) {
      for (const [a0, a1] of [
        [-1.1, -0.2],
        [COLS + 0.2, COLS + 1.1],
      ]) {
        at(view, a0, 0, r, P);
        at(view, lerp(a0, a1, ext), 0, r, Q);
        p.mv(P[0], P[1]);
        p.ln(Q[0], Q[1]);
      }
    }
    for (const c of [0, COLS]) {
      for (const [a0, a1] of [
        [-1.3, -0.2],
        [ROWS + 0.2, ROWS + 1.0],
      ]) {
        at(view, c, 0, a0, P);
        at(view, c, 0, lerp(a0, a1, ext), Q);
        p.mv(P[0], P[1]);
        p.ln(Q[0], Q[1]);
      }
    }
    p.stroke((drawing ? 0.45 : 0.2) * ext, 1, false, 0);
  }

  /* ── Day heads along the far edge ── */
  const hT = smooth(seg(t, T.heads[0], T.heads[1]));
  if (hT > 0) {
    for (let c = 0; c < COLS; c++) {
      at(view, c + 0.5, 0, -0.45, P);
      p.label(DOW[c], P[0], P[1], hT * (drawing ? 0.9 : 0.6), { align: "c", size, knock: false });
    }
  }

  /* ── Dates, in date order ── */
  const nT = seg(t, T.numbers[0], T.numbers[1]);
  if (nT > 0) {
    for (let d = 1; d <= DAYS; d++) {
      const a = smooth(seg(nT, (d - 1) / DAYS * 0.7, (d - 1) / DAYS * 0.7 + 0.3));
      if (a <= 0) break;
      const { c, r } = cellOf(d);
      const booked = BOOKED.includes(d);
      // Booked dates read off the block's top; the rest off the floor.
      const y = booked ? BLOCK_H * smooth(seg(t, bookedAt(d), bookedAt(d) + 0.5)) : 0;
      at(view, c + 0.22, y, r + 0.3, P);
      const hot = !drawing && booked;
      p.label(NUM[d - 1], P[0], P[1], a * (booked ? 1 : drawing ? 0.85 : 0.55), { align: "c", size, hot, knock: false });
    }
  }

  /* ── Held dates: dashed, not yet booked ── */
  for (const d of HELD) {
    const ht = seg(t, T.held[0] + (d === 18 ? 0.15 : 0), T.held[1]);
    if (ht <= 0) continue;
    const { c, r } = cellOf(d);
    dashedRect(p, view, c + INSET, r + INSET, c + 1 - INSET, r + 1 - INSET, easeOut(ht), drawing ? 0.8 : 0.62, false);
  }

  /* ── Booked dates rise ── */
  let moving = false;
  for (const d of BOOKED) {
    const s = bookedAt(d);
    const bt = seg(t, s, s + 0.5);
    if (bt <= 0) continue;
    if (bt < 1) moving = true;
    const { c, r } = cellOf(d);
    const day = d === THE_DAY;
    const h = easeOut(bt);
    const fl = day ? smooth(seg(t, T.flare[0], T.flare[0] + 0.25)) * (1 - 0.55 * smooth(seg(t, T.flare[0] + 0.25, T.flare[1]))) : 0;
    block(p, view, c, r, h, day ? 1 : 0.82, day || bt < 1, (day ? 0.1 : 0.055) + 0.12 * fl, drawing);
    if (!drawing) {
      at(view, c + 0.5, BLOCK_H * h, r + 0.5, P);
      p.bloom(P[0], P[1], Math.max(18, (day ? 1.5 : 0.9) * k), (day ? 0.32 + 0.5 * fl : 0.16) * h);
    }
  }

  /* ── The sheet dissolves into the dark above, and before the rail ── */
  if (f.fadeT === f.fadeT) p.fade("t", f.fadeT, 70);
  if (f.fadeB === f.fadeB) p.fade("b", f.fadeB, 44);

  /* ── The 14th: its leader up to the ledger drafted above it ── */
  const lT = seg(t, T.leader[0], T.leader[1]);
  if (lT > 0 && f.bl === f.bl) {
    const { c, r } = cellOf(THE_DAY);
    at(view, c + 0.5, BLOCK_H, r + 0.5, P);
    const ax = P[0];
    const ay = P[1];
    // Straight up into the ledger's foot when the date is under it;
    // otherwise up to its middle and across to its nearer edge.
    const under = ax > f.bl + 12 && ax < f.br - 12;
    const ex = ax;
    const ey = under ? f.bb : lerp(f.bt, f.bb, 0.62);
    const lx = under ? ax : ax < f.bl ? f.bl : f.br;
    const L1 = Math.abs(ay - ey);
    const L2 = Math.abs(lx - ex);
    const d = easeInOut(lT) * (L1 + L2);
    p.open(!drawing);
    p.mv(ax, ay);
    let tx = ax;
    let ty = ay;
    if (d <= L1) {
      ty = ay + (ey - ay) * (d / (L1 || 1));
      p.ln(tx, ty);
    } else {
      p.ln(ex, ey);
      tx = ex + Math.sign(lx - ex) * Math.min(L2, d - L1);
      ty = ey;
      p.ln(tx, ty);
    }
    p.stroke(drawing ? 0.8 : 0.75, 1, !drawing, drawing ? 0 : 0.6);
    // Lit ends on the surface; in the drawing, plain registration circles.
    if (drawing) p.circle(ax, ay, 2.6, 0.9, 1, false, 0);
    else p.dot(ax, ay, 2.2, 1, true);
    if (lT < 1 && !drawing) p.head(tx, ty, 0.9);
    if (lT >= 1) {
      if (drawing) p.circle(tx, ty, 2.2, 0.9, 1, false, 0);
      else p.dot(tx, ty, 1.8, 0.9, true);
    }
    // The date, read off the leader.
    const la = smooth(seg(lT, 0.55, 1));
    // Low on the leader: under a phone's ledger the drawing's notes take the
    // upper part of it.
    if (la > 0) p.label("SAT 14 NOV", ax - 12, lerp(ay, ey, f.compact || L1 > 80 ? 0.2 : 0.5), la, { size, hot: !drawing, align: "r" });
  }
  if (lT > 0 && lT < 1) moving = true;

  /* ── Title, off the sheet's near-left corner ── */
  const tt = smooth(seg(t, T.numbers[0], T.numbers[1]));
  if (tt > 0 && !f.compact) {
    at(view, 0, 0, ROWS, P);
    const x = P[0] - 16;
    const y = f.fadeB === f.fadeB ? Math.min(P[1], f.fadeB - 34) : P[1];
    p.label("NOV 2026 · ONE CALENDAR", x, y, tt * (drawing ? 0.9 : 0.62), { size, align: "r", knock: false });
    if (drawing) p.label("BOOKED 6 · HELD 2 · ILLUSTRATIVE", x, y + 15, tt * 0.8, { size: 8, align: "r", knock: false });
  }

  return t < T.end || moving;
}

/** When a booked date starts to rise: in date order through the window. */
function bookedAt(d: number): number {
  const i = BOOKED.indexOf(d);
  const span = T.booked[1] - T.booked[0] - 0.5;
  return T.booked[0] + (span * i) / (BOOKED.length - 1);
}

/** Every label the month prints, cut ahead of the first frame. */
export function primeMonth(p: Painter, compact: boolean, drawing: boolean): void {
  const size = compact ? 8 : 9;
  for (const d of DOW) p.prime(d, size);
  for (let d = 1; d <= DAYS; d++) {
    p.prime(NUM[d - 1], size);
    if (BOOKED.includes(d) && !drawing) p.prime(NUM[d - 1], size, true);
  }
  p.prime("SAT 14 NOV", size, !drawing);
  p.prime("NOV 2026 · ONE CALENDAR", size);
  if (drawing) p.prime("BOOKED 6 · HELD 2 · ILLUSTRATIVE", 8);
}
