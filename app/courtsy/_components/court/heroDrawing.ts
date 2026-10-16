/**
 * The hero's ground: a badminton court at night, made as the page opens the
 * way the court below is made (scene.ts) and the way a court is made: set out
 * by its net's line and its two diagonals, its lines run by the plotter in
 * the drawing colour with the paint following, and then the net rising. Then
 * still. The finished app stands over it; the court is the drawing it stands
 * on. Badminton because it is the app's default sport (AddMatchView starts
 * every new match on it).
 *
 * Sources: spec.ts and geometry.ts (every line and number), and
 *   ~/Developer/nixe/internal/courtly-ios/.../AddMatchView.swift
 *   (`@State private var sport: Match.SportType = .badminton`).
 *
 * Under X-ray it shows its construction: the court dimensioned, the eye's
 * horizon, and its axes.
 */

import { clamp01, easeInOut, easeOut, lerp, seg, smooth, type View } from "@/components/services/scene/engine";

import { badNet, construct, DASH, dim, floorFill, floorGrid, plotAllInked, TIP } from "./draw";
import { BAD_CONS, BAD_DIMS, BAD_FOOT, BAD_LINES } from "./geometry";
import type { Painter } from "./painter";
import { BAD } from "./spec";

export type HeroFrame = {
  p: Painter;
  view: View;
  /** Seconds since the plot began (Infinity: complete). */
  t: number;
  w: number;
  h: number;
  /** Screen position of the court's centre spot, and px per metre there. */
  cx: number;
  cy: number;
  k: number;
  yaw: number;
  pitch: number;
  px: number;
  py: number;
  xray: boolean;
};

/** How long the opening plot takes, s. */
export const HERO_PLOT_S = 3.1;
const DIST = 26;

const Q = new Float32Array(3);
const R = new Float32Array(3);

/** Draw the hero court. Returns true while it is still plotting. */
export function drawHeroCourt(f: HeroFrame): boolean {
  const { p, view } = f;
  const yaw = f.yaw + f.px * 0.035;
  const pitch = f.pitch + f.py * 0.02;
  view.set(yaw, pitch, DIST, f.k * DIST, f.cx, f.cy);
  view.radius = 9;

  // The plot's clock: 0 → 1 over HERO_PLOT_S, a little ease at both ends.
  const b = f.t === Infinity ? 1 : easeInOut(clamp01(f.t / HERO_PLOT_S));

  floorGrid(p, view, smooth(seg(b, 0, 0.3)) * 0.9, 12, 8, {
    hx: BAD_FOOT.hx,
    hz: BAD_FOOT.hz,
    a: smooth(seg(b, 0.45, 0.75)) * 0.75,
  });

  // The court's own build (geometry.ts windows), run on the hero's clock:
  // setting out in the first fifth, the lines and their paint by 0.72.
  const build = lerp(0, 0.6, seg(b, 0, 0.72));
  // The setting-out stays behind, faint, as construction does on a sheet.
  let busy = construct(p, view, BAD_CONS, build, lerp(1, 0.32, smooth(seg(b, 0.55, 0.8))));
  if (plotAllInked(p, view, BAD_LINES, build, 0.09, 0.82, 0.6)) busy = true;

  // The court lit from inside once its paint is down, as the court below is
  // (scene.ts): the drawing has become a place.
  const lit = smooth(seg(b, 0.72, 1));
  if (lit > 0) floorFill(p, view, BAD_FOOT.hx, BAD_FOOT.hz, 0.05 * lit, 0.3);

  // The net rises last.
  badNet(p, view, easeOut(seg(b, 0.7, 0.94)), 0.95, false);

  if (f.xray) {
    for (const d of BAD_DIMS) dim(p, view, d, 1, 0.9);
    // The court's axes: the drawing's construction.
    view.pt(-9, 0, 0, Q);
    view.pt(9, 0, 0, R);
    p.dash(DASH.axis);
    p.line(Q[0], Q[1], R[0], R[1], 0.45, 1, false, 0);
    view.pt(0, 0, -6, Q);
    view.pt(0, 0, 6, R);
    p.line(Q[0], Q[1], R[0], R[1], 0.45, 1, false, 0);
    p.dash(null);
    view.pt(9, 0, 0, Q);
    p.label("X · LENGTH 13.40", Q[0] + 8, Q[1], 0.85, { hot: true, size: 9 });
    view.pt(0, 0, 6, R);
    p.label("Z · WIDTH 6.10", R[0] + 8, R[1], 0.85, { hot: true, size: 9 });
    view.pt(0, BAD.postH, BAD.W / 2, Q);
    p.label("POST 1.55", Q[0] + 10, Q[1] - 10, 0.85, { size: 9 });
    view.pt(BAD.L / 2, 0, -BAD.W / 2, R);
    p.label("DEFAULT SPORT · BADMINTON", R[0] + 10, R[1] - 14, 0.8, { size: 9 });
  }

  if (busy) {
    // The newest head is drawn by the plot; a soft light rides with it.
    p.bloom(TIP[0], TIP[1], 30, 0.25);
  }
  return b < 1;
}

/** Where the hero court sits, from the stage's size and the phone's box. */
export function heroLayout(
  w: number,
  h: number,
  phone: { x: number; y: number; w: number; h: number } | null,
): { cx: number; cy: number; k: number; yaw: number; pitch: number } {
  // Development only: a camera to try, in fractions of the stage and the
  // phone, set from the console or a test (window.__heroCam).
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    const o = (window as unknown as { __heroCam?: { x: number; y: number; k: number; yaw: number; pitch: number } }).__heroCam;
    if (o) return { cx: w * o.x, cy: h * o.y, k: o.k, yaw: o.yaw, pitch: o.pitch };
  }
  const narrow = w < 1024;
  if (narrow || !phone) {
    // Stacked layouts: the court runs down the page, seen from its near end,
    // from under the claim to behind the device. A phone's first screen
    // therefore already stands on it: the far court lies under the claim's
    // last lines (the veil keeps them quiet there), the near court behind
    // the app.
    const k = Math.max(40, Math.min(w / 6, 72));
    const cx = phone ? phone.x + phone.w / 2 : w / 2;
    const cy = phone ? phone.y + phone.h * 0.04 : h * 0.6;
    return { cx, cy, k, yaw: -1.2, pitch: 0.85 };
  }
  // Side by side: one big court, turned and seen from high, behind both
  // columns. The claim stands on one end, the app on the other, the net
  // crossing between them; its corners run off the plate.
  const k = Math.min(lerp(66, 92, clamp01((w - 1280) / 640)), (h / 900) * 84);
  return { cx: w * 0.6, cy: h * 0.62, k, yaw: -0.42, pitch: 0.95 };
}
