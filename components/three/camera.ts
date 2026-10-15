/**
 * Where the camera is, as a function of the hero's state. Plain numbers, no
 * three.js: the WebGL scene drives its PerspectiveCamera from these poses, and
 * the luminous drawing that stands in for the scene projects the same model
 * through the same pose, so the two are registered to the pixel.
 *
 * A pose orbits a target: azimuth `theta` (from +z towards +x), elevation
 * `phi`, distance `dist`, vertical `fov` in degrees, and a principal point
 * (`ppx`, `ppy`, fractions of the viewport) where the target lands on screen.
 * Moving the principal point instead of the target is a lens shift: the
 * system can sit right of centre without being seen from the side.
 */

import { CORE_H, CORE_Y, DOME_H, SLAB, THICK, TOP, X_DEPTH, layerOffsets, type V3 } from "./model";

export type Pose = {
  t: V3;
  theta: number;
  phi: number;
  dist: number;
  fov: number;
  ppx: number;
  ppy: number;
};

const D = Math.PI / 180;

export type Frame = { pos: V3; f: V3; r: V3; u: V3 };

export function frame(p: Pose): Frame {
  const cp = Math.cos(p.phi);
  const pos: V3 = [
    p.t[0] + p.dist * cp * Math.sin(p.theta),
    p.t[1] + p.dist * Math.sin(p.phi),
    p.t[2] + p.dist * cp * Math.cos(p.theta),
  ];
  const f = norm([p.t[0] - pos[0], p.t[1] - pos[1], p.t[2] - pos[2]]);
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  return { pos, f, r, u };
}

/** Screen position (px from the top-left) and depth of a world point. */
export function project(p: Pose, w: number, h: number, pt: V3, fr: Frame = frame(p)): [number, number, number] {
  const d: V3 = [pt[0] - fr.pos[0], pt[1] - fr.pos[1], pt[2] - fr.pos[2]];
  const zc = dot(d, fr.f);
  const F = h / 2 / Math.tan((p.fov * D) / 2);
  return [p.ppx * w + (F * dot(d, fr.r)) / zc, p.ppy * h - (F * dot(d, fr.u)) / zc, zc];
}

/** The points that bound the stack at a given explode amount. */
function hull(explode: number): V3[] {
  const L = layerOffsets(explode);
  const pts: V3[] = [];
  const S = SLAB;
  for (const l of [0, 1, 2]) {
    const ht = l === 0 ? THICK * 0.7 : TOP;
    for (const [x, z] of [[-S, -S], [S, -S], [S, S], [-S, S]]) {
      pts.push([x, L[l] - ht, z], [x, L[l] + ht + (l === 2 ? 0.62 : 0), z]);
    }
  }
  pts.push([0, L[1] + TOP + DOME_H, 0]);
  return pts;
}

/**
 * Pull the camera back until the stack's projection fits a box of
 * `maxW` × `maxH` px (bisection; projected size falls monotonically with
 * distance).
 */
function fit(base: Omit<Pose, "dist">, w: number, h: number, explode: number, maxW: number, maxH: number) {
  const pts = hull(explode);
  let lo = 4;
  let hi = 200;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    const pose = { ...base, dist: mid };
    const fr = frame(pose);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of pts) {
      const [x, y] = project(pose, w, h, q, fr);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (x1 - x0 > maxW || y1 - y0 > maxH) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function isPortrait(w: number, h: number) {
  return w / h < 0.9;
}

/** The cold open's X node on screen, and its cap height: where the dive left off. */
export function coldOpenX(w: number, h: number, vw = w) {
  // Mirrors app/styles/cold-open.css: --cw: min(64vw, 900px), the mark is
  // centred, and the X's node sits at 207.5 / 345 of its width. (vw is the
  // window's width, scrollbar included, which is what 64vw measures.)
  const cw = Math.min(0.64 * vw, 900);
  const ch = (cw * 100) / 345;
  return { x: w / 2 - cw / 2 + (cw * 207.5) / 345, y: h / 2, ch };
}

export type Poses = {
  start: Pose;
  rest: Pose;
  open: Pose;
  dive: Pose;
};

/** All the key poses for a viewport. Cheap, but cache it per size. */
export function posesFor(w: number, h: number, vw = w): Poses {
  const portrait = isPortrait(w, h);
  const core: V3 = [0, CORE_Y, 0];

  // Upright, the system stands above the copy: a tablet has the height for
  // a bigger one than a phone.
  const tall = portrait && w >= 600;
  // A narrow landscape screen (a small laptop, a tablet on its side) keeps
  // the system a little smaller and further right, clear of the copy.
  const narrow = clamp01((1280 - w) / 320);
  const restBase = portrait
    ? { t: [0, 0.35, 0] as V3, theta: 38 * D, phi: 19 * D, fov: 34, ppx: 0.5, ppy: tall ? 0.29 : 0.27 }
    : { t: [0, 0.3, 0] as V3, theta: 38 * D, phi: 16.5 * D, fov: 30, ppx: 0.715 + 0.03 * narrow, ppy: 0.56 };
  const rest: Pose = {
    ...restBase,
    dist: portrait
      ? fit(restBase, w, h, 0, w * 0.86, h * (tall ? 0.42 : 0.33))
      : fit(restBase, w, h, 0, w * (0.54 - 0.05 * narrow), h * 0.68),
  };

  const openBase = portrait
    ? { t: [0, 0.3, 0] as V3, theta: 73 * D, phi: 17 * D, fov: 36, ppx: 0.56, ppy: 0.44 }
    : { t: [0, 0.2, 0] as V3, theta: 73 * D, phi: 15 * D, fov: 32, ppx: 0.64, ppy: 0.5 };
  const open: Pose = {
    ...openBase,
    dist: portrait ? fit(openBase, w, h, 1, w * 0.78, h * 0.72) : fit(openBase, w, h, 1, w * 0.5, h * 0.82),
  };

  // The dive ends square on to the X, centred and filling most of the
  // frame: the mark the cold open started from, now at the system's core.
  // The X takes under half the frame's height: its construction is drafted
  // round it, guides to dimensions, so it needs the room. Upright, the
  // width decides: the drawing spans about twice the X's cap height.
  const diveFov = 38;
  const capFrac = portrait ? Math.min(0.3, (w * 0.46) / h) : 0.44;
  const dive: Pose = {
    t: core,
    theta: open.theta + 28 * D,
    phi: 3 * D,
    dist: CORE_H / (capFrac * 2 * Math.tan((diveFov * D) / 2)) + X_DEPTH / 2,
    fov: diveFov,
    ppx: 0.5,
    ppy: 0.5,
  };

  // The entrance starts square on to the X, where the cold open's X was,
  // at the same size: the system is what was behind the mark all along.
  const co = coldOpenX(w, h, vw);
  const startFov = restBase.fov;
  const F = h / 2 / Math.tan((startFov * D) / 2);
  const start: Pose = {
    t: core,
    theta: 0,
    phi: 0,
    dist: (F * CORE_H) / co.ch + X_DEPTH / 2,
    fov: startFov,
    ppx: co.x / w,
    ppy: co.y / h,
  };

  return { start, rest, open, dive };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Blend two poses. Distance blends in log space, so a dolly feels even. */
export function mix(a: Pose, b: Pose, t: number): Pose {
  return {
    t: [lerp(a.t[0], b.t[0], t), lerp(a.t[1], b.t[1], t), lerp(a.t[2], b.t[2], t)],
    theta: lerp(a.theta, b.theta, t),
    phi: lerp(a.phi, b.phi, t),
    dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)),
    fov: lerp(a.fov, b.fov, t),
    ppx: lerp(a.ppx, b.ppx, t),
    ppy: lerp(a.ppy, b.ppy, t),
  };
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeOutExpo = (x: number) => {
  const t = clamp01(x);
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
};

/** Scroll choreography. `p` is the pinned progress, 0 → 1. */
export const PHASE = {
  fill: [0, 0.2] as const,
  open: [0.2, 0.6] as const,
  dive: [0.6, 1] as const,
};

export const span = (p: number, [a, b]: readonly [number, number]) => clamp01((p - a) / (b - a));

/** The pose for pinned progress `p` (before the entrance and pointer are applied). */
export function scrollPose(P: Poses, p: number): Pose {
  const o = smooth(span(p, PHASE.open));
  const d = span(p, PHASE.dive);
  let pose = mix(P.rest, P.open, o);
  if (d > 0) {
    const from = pose;
    pose = mix(from, P.dive, easeInOut(d));
    // Widen the lens only once the camera is inside: widening it early
    // shrinks the system before the dolly has closed in, a reverse zoom.
    pose.fov = from.fov + (P.dive.fov - from.fov) * smooth((d - 0.45) / 0.55);
  }
  return pose;
}

function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a: V3, b: V3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
