/**
 * Drawing primitives for the courts: plotted polylines with a plotter head at
 * the tip and the ink following it, construction runs, dimensions that draw
 * themselves out from the centre, callouts led out to a label column, the
 * floor's metre grid, the nets and the squash walls. Immediate mode and
 * allocation-free per frame (scratch buffers below), so a frame is a pure
 * function of its inputs and the scroll can scrub it both ways.
 *
 * Sources: spec.ts and geometry.ts (every number drawn here).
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

/** Dash patterns, made once: a literal in a draw call is an allocation per
 *  frame. Construction, ghosts, the plan of a shot, walls rising. */
export const DASH = {
  cons: [5, 5],
  ghost: [6, 6],
  track: [3, 5],
  trace: [2, 5],
  wall: [3, 4],
  axis: [6, 5],
  sheet: [4, 4],
} as const satisfies Record<string, number[]>;

/** How a line is drawn. */
export type Ink = {
  a: number;
  hot: boolean;
  glow: number;
  /** Width multiplier. */
  wk?: number;
  dash?: readonly number[] | null;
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

/**
 * A line plotted and then painted, the site's draft in a court's terms: the
 * plotter head runs the line in the drawing colour (the outline, thin), and
 * the paint follows behind it in the night's white (the ink, at the line's
 * own weight, with its bloom). `t` is how far the outline has run and `ti`
 * how far the ink has followed (ti ≤ t). Returns true while the head is out.
 */
export function plotInked(p: Painter, view: View, line: Line, t: number, ti: number, a: number, glow: number, lift = 0): boolean {
  if (t <= 0 || a <= 0.003) return false;
  const n = Math.min(line.n, MAXP);
  for (let i = 0; i < n; i++) {
    W[i * 3] = line.pts[i * 3];
    W[i * 3 + 1] = line.pts[i * 3 + 1] + lift;
    W[i * 3 + 2] = line.pts[i * 3 + 2];
  }
  view.project(W, n, S);
  const inked = Math.min(ti, t);
  if (inked > 0) p.polyRange(S, n, 0, inked, a, line.w, true, glow);
  let mid = false;
  if (t > inked + 1e-4) {
    // The outline still ahead of the paint: luminous blue, a hairline.
    mid = p.polyRange(S, n, inked, t, Math.min(1, a * 1.05), 1, false, 0.7, TIP);
    if (mid) p.head(TIP[0], TIP[1], Math.min(1, a * 1.1));
  }
  return mid;
}

/** A court's lines against its build `b`: each line outlined in its own
 *  window and inked `lag` behind it. `fade` (per line, optional) scales a
 *  line's strength, for the singles court lit inside the doubles one. */
export function plotAllInked(
  p: Painter,
  view: View,
  lines: Line[],
  b: number,
  lag: number,
  a: number,
  glow: number,
  fade?: (i: number) => number,
): boolean {
  let busy = false;
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    const t = seg(b, L.s, L.e);
    if (t <= 0) continue;
    const ti = seg(b, L.s + lag, L.e + lag);
    const k = fade ? fade(i) : 1;
    if (k <= 0.003) continue;
    if (plotInked(p, view, L, t, ti, a * k, glow * k)) busy = true;
  }
  return busy;
}

/** Construction: setting-out runs, dashed and in the drawing colour, then
 *  left faint until `a` takes them away. `pen` says which runs carry the
 *  plotter head while they are drawn (a tape pulled taut simply appears; the
 *  swing of its end is what the pen follows). */
export function construct(p: Painter, view: View, lines: Line[], b: number, a: number, pen?: (i: number) => boolean): boolean {
  if (a <= 0.01) return false;
  let busy = false;
  p.dash(DASH.cons);
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    const t = seg(b, L.s, L.e);
    if (t <= 0) continue;
    if (plot(p, view, L, t, { a: 0.62 * a, hot: false, glow: 0.35, heads: false })) {
      busy = true;
      if (!pen || pen(i)) p.head(TIP[0], TIP[1], 0.8 * a);
    }
  }
  p.dash(null);
  return busy;
}

/** A registration mark where a construction finds a point: a ring and its
 *  crosshair, struck in once (q 0..1) and left at `a`. */
export function regMark(p: Painter, x: number, y: number, q: number, a: number): void {
  if (q <= 0 || a <= 0.01) return;
  const k = easeOut(clamp01(q * 1.4));
  const r = 5 + 9 * (1 - k);
  p.circle(x, y, r, (0.9 - 0.4 * k) * a, 1, true, 0.6);
  const arm = 9;
  p.open(false);
  p.mv(x - arm, y);
  p.ln(x - 3, y);
  p.mv(x + 3, y);
  p.ln(x + arm, y);
  p.mv(x, y - arm);
  p.ln(x, y - 3);
  p.mv(x, y + 3);
  p.ln(x, y + arm);
  p.stroke(0.85 * a, 1, true, 0);
}

/** A court's surface on the floor, lit from inside: the finished court. */
export function floorFill(p: Painter, view: View, hx: number, hz: number, a: number, glow = 0.3, x0 = 0): void {
  if (a <= 0.003) return;
  p.open(true);
  view.pt(x0 - hx, 0, -hz, PA);
  p.mv(PA[0], PA[1]);
  view.pt(x0 + hx, 0, -hz, PA);
  p.ln(PA[0], PA[1]);
  view.pt(x0 + hx, 0, hz, PA);
  p.ln(PA[0], PA[1]);
  view.pt(x0 - hx, 0, hz, PA);
  p.ln(PA[0], PA[1]);
  p.close();
  p.fill(a, false, glow);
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
export function dim(p: Painter, view: View, d: Dim, q: number, a = 1, opts: { size?: number; dy?: number } = {}): void {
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
    // Lettered in a gap in the line, or (dy) set above or below it.
    p.label(d.label, PC[0], PC[1] + (opts.dy ?? 0), qlab * a, { align: "c", hot: !!d.main, size: opts.size ?? (d.main ? 11 : 10) });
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
    p.stroke(0.26 * q, 1, false, 0);
    // An anchor, not a light: a small halo, or a row of them reads as glare.
    p.dot(PA[0], PA[1], 1.6, q * 0.9, true, 1.5);
    p.label(nt.text, lx, sy, q * 0.9);
  }
}

/**
 * The floor's metre grid: a cross at every metre, fading in rings from the
 * centre. One path per ring.
 *
 * `inside`, when given, is the footprint of the court being drawn (outer
 * edges, metres): the crosses it covers are lit, so its area can be read off
 * the floor in square metres, at the one scale every court shares. As the
 * footprint grows from badminton to tennis the lit field grows with it.
 */
export function floorGrid(
  p: Painter,
  view: View,
  a: number,
  hx = 13,
  hz = 8,
  inside?: { hx: number; hz: number; a: number },
): void {
  if (a <= 0.01) return;
  const arm = 0.085;
  const rings = [7.5, 11.5, 99];
  const alphas = [0.3, 0.17, 0.08];
  const lit = inside && inside.a > 0.01 ? inside : null;
  const isIn = (x: number, z: number) => !!lit && Math.abs(x) <= lit.hx + 1e-6 && Math.abs(z) <= lit.hz + 1e-6;
  const cross = (x: number, z: number, k: number) => {
    view.pt(x - arm * k, 0, z, PA);
    view.pt(x + arm * k, 0, z, PB);
    p.mv(PA[0], PA[1]);
    p.ln(PB[0], PB[1]);
    view.pt(x, 0, z - arm * k, PA);
    view.pt(x, 0, z + arm * k, PB);
    p.mv(PA[0], PA[1]);
    p.ln(PB[0], PB[1]);
  };
  for (let r = 0; r < rings.length; r++) {
    const r0 = r === 0 ? -1 : rings[r - 1];
    const r1 = rings[r];
    p.open(false);
    let any = false;
    for (let x = -hx; x <= hx; x++) {
      for (let z = -hz; z <= hz; z++) {
        const d = Math.hypot(x * 0.8, z * 1.15);
        if (d <= r0 || d > r1) continue;
        if (isIn(x, z)) continue;
        cross(x, z, 1);
        any = true;
      }
    }
    if (any) p.stroke(alphas[r] * a, 1, false, 0);
  }
  if (lit) {
    p.open(true);
    let any = false;
    const ix = Math.floor(lit.hx + 1e-6);
    const iz = Math.floor(lit.hz + 1e-6);
    for (let x = -ix; x <= ix; x++) {
      for (let z = -iz; z <= iz; z++) {
        cross(x, z, 1.2);
        any = true;
      }
    }
    if (any) p.stroke(0.46 * a * lit.a, 1, false, 0.3);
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
  p.dash(DASH.wall);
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
