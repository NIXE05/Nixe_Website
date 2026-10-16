/**
 * Drawing primitives for the courts: plotted polylines with a plotter head at
 * the tip, dimensions that draw themselves out from the centre, callouts led
 * out to a label column, the floor's metre grid, the nets and the squash
 * walls. Immediate mode and allocation-free per frame (scratch buffers below),
 * so a frame is a pure function of its inputs and the scroll can scrub it
 * both ways.
 */

import { clamp01, easeOut, lerp, seg, smooth, type View } from "@/components/services/scene/engine";

import type { Dim, Line, Note } from "./geometry";
import type { Painter } from "./painter";
import { BAD, SQ, SQ_BACK, SQ_FRONT, TEN } from "./spec";

/* Scratch. */
const MAXP = 320;
export const S = new Float32Array(MAXP * 3);
const W = new Float32Array(MAXP * 3);
export const TIP = new Float32Array(3);
const PA = new Float32Array(3);
const PB = new Float32Array(3);
const PC = new Float32Array(3);
const PD = new Float32Array(3);

/** How a line is drawn. */
export type Ink = {
  a: number;
  hot: boolean;
  glow: number;
  /** Width multiplier. */
  wk?: number;
  dash?: number[] | null;
  /** Draw a plotter head where a line is still being plotted. */
  heads?: boolean;
};

/** Plot `line` to `t` (0..1) with `ink`. Returns true if it is mid-plot. */
export function plot(p: Painter, view: View, line: Line, t: number, ink: Ink, lift = 0): boolean {
  if (t <= 0 || ink.a <= 0.003) return false;
  const n = Math.min(line.n, MAXP);
  for (let i = 0; i < n; i++) {
    W[i * 3] = line.pts[i * 3];
    W[i * 3 + 1] = line.pts[i * 3 + 1] + lift;
    W[i * 3 + 2] = line.pts[i * 3 + 2];
  }
  view.project(W, n, S);
  if (ink.dash) p.dash(ink.dash);
  const mid = p.poly(S, n, t, ink.a, line.w * (ink.wk ?? 1), ink.hot, ink.glow, TIP);
  if (ink.dash) p.dash(null);
  if (mid && ink.heads !== false) p.head(TIP[0], TIP[1], Math.min(1, ink.a * 1.1));
  return mid;
}

/** Plot a set of lines against a build `b`, each in its own window. */
export function plotAll(p: Painter, view: View, lines: Line[], b: number, ink: Ink, keep?: (i: number) => Ink | null): boolean {
  let busy = false;
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    const t = seg(b, L.s, L.e);
    if (t <= 0) continue;
    const k = keep ? keep(i) : ink;
    if (!k) continue;
    if (plot(p, view, L, t, k)) busy = true;
  }
  return busy;
}

/** A world-space segment, projected and stroked. */
export function seg3(
  p: Painter,
  view: View,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  a: number,
  w = 1,
  hot = false,
  glow = 0,
): void {
  view.pt(x0, y0, z0, PA);
  view.pt(x1, y1, z1, PB);
  p.line(PA[0], PA[1], PB[0], PB[1], a, w, hot, glow);
}

/**
 * A dimension: extension lines first, then the dimension line opening from
 * its centre to both ends, ticks, and the figure lettered in a gap at its
 * middle. `q` is its own progress, 0..1.
 */
export function dim(p: Painter, view: View, d: Dim, q: number, a = 1, opts: { size?: number } = {}): void {
  if (q <= 0 || a <= 0.01) return;
  const [ax, ay, az] = d.a;
  const [bx, by, bz] = d.b;
  const [ox, oy, oz] = d.off;
  const qe = easeOut(seg(q, 0, 0.45));
  const ql = easeOut(seg(q, 0.18, 0.8));
  const qt = seg(q, 0.62, 0.9);
  const qlab = smooth(seg(q, 0.55, 1));
  const ol = Math.hypot(ox, oy, oz) || 1;
  // Extension lines: from just off the object to just past the dimension line.
  const gap = 0.12 / ol;
  const over = 1 + 0.22 / ol;
  p.open(false);
  for (const [px, py, pz] of [
    [ax, ay, az],
    [bx, by, bz],
  ]) {
    view.pt(px + ox * gap, py + oy * gap, pz + oz * gap, PA);
    const e = lerp(gap, over, qe);
    view.pt(px + ox * e, py + oy * e, pz + oz * e, PB);
    p.mv(PA[0], PA[1]);
    p.ln(PB[0], PB[1]);
  }
  p.stroke(0.42 * a, 1, false, 0);
  // The dimension line, from its middle out.
  const mx = (ax + bx) / 2 + ox;
  const my = (ay + by) / 2 + oy;
  const mz = (az + bz) / 2 + oz;
  if (ql > 0) {
    const ex0 = lerp(mx, ax + ox, ql);
    const ey0 = lerp(my, ay + oy, ql);
    const ez0 = lerp(mz, az + oz, ql);
    const ex1 = lerp(mx, bx + ox, ql);
    const ey1 = lerp(my, by + oy, ql);
    const ez1 = lerp(mz, bz + oz, ql);
    view.pt(ex0, ey0, ez0, PA);
    view.pt(ex1, ey1, ez1, PB);
    p.line(PA[0], PA[1], PB[0], PB[1], (d.main ? 0.78 : 0.62) * a, 1, false, d.main ? 0.35 : 0);
    if (ql < 1) {
      p.head(PA[0], PA[1], 0.75 * a);
      p.head(PB[0], PB[1], 0.75 * a);
    }
  }
  // Ticks: short 45-degree strokes across each end, in the plane of the dimension.
  if (qt > 0) {
    const ul = Math.hypot(bx - ax, by - ay, bz - az) || 1;
    const ux = (bx - ax) / ul;
    const uy = (by - ay) / ul;
    const uz = (bz - az) / ul;
    const tl = 0.17 * qt;
    const tx = (ux + ox / ol) * tl;
    const ty = (uy + oy / ol) * tl;
    const tz = (uz + oz / ol) * tl;
    p.open(false);
    for (const [px, py, pz] of [
      [ax + ox, ay + oy, az + oz],
      [bx + ox, by + oy, bz + oz],
    ]) {
      view.pt(px - tx, py - ty, pz - tz, PA);
      view.pt(px + tx, py + ty, pz + tz, PB);
      p.mv(PA[0], PA[1]);
      p.ln(PB[0], PB[1]);
    }
    p.stroke(0.85 * a, 1.2, false, 0);
  }
  if (qlab > 0) {
    view.pt(mx, my, mz, PC);
    p.label(d.label, PC[0], PC[1], qlab * a, { align: "c", hot: !!d.main, size: opts.size ?? (d.main ? 11 : 10) });
  }
}

/** Callouts, led from their anchors to a column of labels at `edge`. */
export function notes(
  p: Painter,
  view: View,
  list: Note[],
  b: number,
  a: number,
  col: { edge: number; top: number; gap: number },
): void {
  if (a <= 0.01) return;
  for (let i = 0; i < list.length; i++) {
    const nt = list[i];
    const q = smooth(seg(b, nt.s, nt.e)) * a;
    if (q <= 0.01) continue;
    view.pt(nt.at[0], nt.at[1], nt.at[2], PA);
    const sy = col.top + i * col.gap;
    const tw = p.measure(nt.text);
    const lx = col.edge - tw;
    // The leader runs out to the slot as the callout arrives.
    const k = easeOut(clamp01(q * 1.3));
    const ex = lerp(PA[0], lx - 12, k);
    const ey = lerp(PA[1], sy, k);
    p.open(false);
    p.mv(PA[0], PA[1]);
    const kx = lerp(PA[0], lx - 34, k);
    p.ln(kx, ey);
    p.ln(ex, ey);
    p.stroke(0.32 * q, 1, false, 0);
    p.dot(PA[0], PA[1], 1.7, q, true);
    p.label(nt.text, lx, sy, q * 0.9);
  }
}

/**
 * The floor's metre grid: a cross at every metre, fading in rings from the
 * centre. One path per ring.
 */
export function floorGrid(p: Painter, view: View, a: number, hx = 13, hz = 8): void {
  if (a <= 0.01) return;
  const arm = 0.085;
  const rings = [7.5, 11.5, 99];
  const alphas = [0.3, 0.17, 0.08];
  for (let r = 0; r < rings.length; r++) {
    const r0 = r === 0 ? -1 : rings[r - 1];
    const r1 = rings[r];
    p.open(false);
    let any = false;
    for (let x = -hx; x <= hx; x++) {
      for (let z = -hz; z <= hz; z++) {
        const d = Math.hypot(x * 0.8, z * 1.15);
        if (d <= r0 || d > r1) continue;
        view.pt(x - arm, 0, z, PA);
        view.pt(x + arm, 0, z, PB);
        p.mv(PA[0], PA[1]);
        p.ln(PB[0], PB[1]);
        view.pt(x, 0, z - arm, PA);
        view.pt(x, 0, z + arm, PB);
        p.mv(PA[0], PA[1]);
        p.ln(PB[0], PB[1]);
        any = true;
      }
    }
    if (any) p.stroke(alphas[r] * a, 1, false, 0);
  }
}

/**
 * A net between posts at ±zp, its cord `top` at the posts and `mid` at the
 * centre, rising with `r` (0 flat, 1 up). `hang` is how far the net hangs
 * below the cord (badminton 0.76 m), or 0 for a net to the ground.
 */
export function net(
  p: Painter,
  view: View,
  zp: number,
  top: number,
  mid: number,
  hang: number,
  r: number,
  a: number,
  opts: { strap?: boolean; label?: [string, string] } = {},
): void {
  if (r <= 0 || a <= 0.01) return;
  const k = easeOut(r);
  const cord = (z: number) => {
    const u = Math.abs(z) / zp;
    // A cord drawn taut to the posts and held down at the centre: a shallow V
    // eased at the bottom.
    return lerp(mid, top, Math.pow(u, 1.35)) * k;
  };
  // Posts.
  p.open(true);
  for (const z of [-zp, zp]) {
    view.pt(0, 0, z, PA);
    view.pt(0, top * k, z, PB);
    p.mv(PA[0], PA[1]);
    p.ln(PB[0], PB[1]);
  }
  p.stroke(0.9 * a, 1.6, true, 0.8);
  // The body: a faint plane with threads, then its lower edge.
  const N = 24;
  p.open(false);
  for (let i = 0; i <= N; i++) {
    const z = lerp(-zp, zp, i / N);
    const y1 = cord(z);
    const y0 = hang > 0 ? Math.max(0, y1 - hang * k) : 0;
    view.pt(0, y0, z, PA);
    view.pt(0, y1, z, PB);
    p.mv(PA[0], PA[1]);
    p.ln(PB[0], PB[1]);
  }
  p.stroke(0.16 * a, 1, false, 0);
  if (hang > 0) {
    p.open(false);
    for (let i = 0; i <= N; i++) {
      const z = lerp(-zp, zp, i / N);
      view.pt(0, Math.max(0, cord(z) - hang * k), z, PA);
      if (i === 0) p.mv(PA[0], PA[1]);
      else p.ln(PA[0], PA[1]);
    }
    p.stroke(0.4 * a, 1, false, 0);
  }
  // The cord, or tape: hot.
  p.open(true);
  for (let i = 0; i <= N; i++) {
    const z = lerp(-zp, zp, i / N);
    view.pt(0, cord(z), z, PA);
    if (i === 0) p.mv(PA[0], PA[1]);
    else p.ln(PA[0], PA[1]);
  }
  p.stroke(0.95 * a, 1.4, true, 0.9);
  if (opts.strap) {
    view.pt(0, 0, 0, PA);
    view.pt(0, mid * k, 0, PB);
    p.line(PA[0], PA[1], PB[0], PB[1], 0.85 * a, 1.3, true, 0.5);
  }
  if (opts.label && r >= 0.98) {
    const [atPost, atMid] = opts.label;
    view.pt(0, top, zp, PA);
    p.label(atPost, PA[0] + 10, PA[1] - 10, a * 0.9);
    view.pt(0, mid, 0, PB);
    p.label(atMid, PB[0] + 8, PB[1] - 14, a * 0.8);
  }
}

export function badNet(p: Painter, view: View, r: number, a: number, labels: boolean): void {
  net(p, view, BAD.W / 2, BAD.postH, BAD.netCentre, BAD.netDepth, r, a, {
    label: labels ? ["1.55", "1.524"] : undefined,
  });
}

export function tenNet(p: Painter, view: View, r: number, a: number, labels: boolean): void {
  net(p, view, TEN.W / 2 + TEN.postOut, TEN.postH, TEN.netCentre, 0, r, a, {
    strap: true,
    label: labels ? ["1.07", "0.914"] : undefined,
  });
}

/**
 * The squash walls rising to `r`: faint planes, the corners as construction,
 * and the tin hatched. The wall LINES are plotted separately (geometry.ts).
 */
export function squashWalls(p: Painter, view: View, r: number, a: number): void {
  if (r <= 0 || a <= 0.01) return;
  const k = easeOut(r);
  const sw = SQ.W / 2;
  const front = (SQ.frontLine + 0.55) * k;
  const back = (SQ.backLine + 0.3) * k;
  // Planes: front wall, both side walls (a trapezoid each), the back wall.
  const quad = (pts: number[][], alpha: number) => {
    p.open(false);
    pts.forEach(([x, y, z], i) => {
      view.pt(x, y, z, PA);
      if (i === 0) p.mv(PA[0], PA[1]);
      else p.ln(PA[0], PA[1]);
    });
    p.close();
    p.fill(alpha * a);
  };
  quad([[SQ_FRONT, 0, -sw], [SQ_FRONT, 0, sw], [SQ_FRONT, front, sw], [SQ_FRONT, front, -sw]], 0.1);
  quad([[SQ_FRONT, 0, -sw], [SQ_BACK, 0, -sw], [SQ_BACK, back, -sw], [SQ_FRONT, front, -sw]], 0.07);
  quad([[SQ_FRONT, 0, sw], [SQ_BACK, 0, sw], [SQ_BACK, back, sw], [SQ_FRONT, front, sw]], 0.035);
  quad([[SQ_BACK, 0, -sw], [SQ_BACK, 0, sw], [SQ_BACK, back, sw], [SQ_BACK, back, -sw]], 0.03);
  // Corners, rising: dashed construction.
  p.dash([3, 4]);
  p.open(false);
  for (const [x, z, top] of [
    [SQ_FRONT, -sw, front],
    [SQ_FRONT, sw, front],
    [SQ_BACK, -sw, back],
    [SQ_BACK, sw, back],
  ]) {
    view.pt(x, 0, z, PA);
    view.pt(x, top, z, PB);
    p.mv(PA[0], PA[1]);
    p.ln(PB[0], PB[1]);
  }
  p.stroke(0.55 * a, 1, false, 0);
  p.dash(null);
  // The tin, hatched below its line.
  const tinTop = SQ.tin * k;
  if (tinTop > 0.05) {
    p.open(false);
    const n = 16;
    for (let i = 0; i < n; i++) {
      const z0 = lerp(-sw, sw, i / n);
      const z1 = Math.min(sw, z0 + 0.42);
      view.pt(SQ_FRONT, 0, z0, PC);
      view.pt(SQ_FRONT, tinTop, z1, PD);
      p.mv(PC[0], PC[1]);
      p.ln(PD[0], PD[1]);
    }
    p.stroke(0.22 * a, 1, false, 0);
  }
}

/** A ring on the floor, radius in metres. */
export function floorRing(p: Painter, view: View, x: number, z: number, r: number, a: number, hot = false, w = 1): void {
  if (r <= 0.01 || a <= 0.01) return;
  const N = 28;
  p.open(hot);
  for (let i = 0; i <= N; i++) {
    const ang = (i / N) * Math.PI * 2;
    view.pt(x + Math.cos(ang) * r, 0, z + Math.sin(ang) * r, PA);
    if (i === 0) p.mv(PA[0], PA[1]);
    else p.ln(PA[0], PA[1]);
  }
  p.stroke(a, w, hot, hot ? 0.7 : 0);
}

/** Corner title block with the plot readout, as the Services scenes carry. */
export function figure(
  p: Painter,
  edge: number,
  top: number,
  num: string,
  name: string,
  b: number,
  a: number,
  extra: string[] = [],
  hot?: { text: string; a: number },
): void {
  if (a <= 0.01) return;
  const y = top + 8;
  p.label(num, edge, y, a, { hot: true, align: "r" });
  p.label(name, edge, y + 16, a * 0.75, { align: "r" });
  const ry = y + 37;
  const x1 = edge;
  const x0 = x1 - 112;
  const fx = x0 + (x1 - x0) * b;
  p.open(false);
  p.mv(x0, ry);
  p.ln(x1, ry);
  for (let i = 0; i <= 4; i++) {
    const tx = x0 + ((x1 - x0) * i) / 4;
    const th = i % 4 === 0 ? 4 : 2;
    p.mv(tx, ry - th);
    p.ln(tx, ry + th);
  }
  p.stroke(0.3 * a, 1, false, 0);
  if (b > 0) {
    p.line(x0, ry, fx, ry, 0.9 * a, 1, true, 0.55);
    if (b < 1) p.dot(fx, ry, 1.7, a, true);
  }
  const done = b >= 0.999;
  p.label(done ? "PLOT · COMPLETE" : `PLOT · ${String(Math.floor(b * 100)).padStart(3, "0")}%`, x1, ry + 13, a * (done ? 0.9 : 0.7), {
    align: "r",
    size: 9,
    hot: done,
  });
  extra.forEach((t, i) => p.label(t, x1, ry + 30 + i * 14, a * 0.6, { align: "r", size: 9 }));
  if (hot) p.label(hot.text, x1, ry + 36 + extra.length * 14, a * hot.a, { align: "r", size: 10, hot: true });
}

/** Projected point helper for callers. */
export function at(view: View, x: number, y: number, z: number, out: Float32Array): Float32Array {
  return view.pt(x, y, z, out);
}
