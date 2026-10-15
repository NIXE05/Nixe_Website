import {
  clamp01,
  drawXrayBox,
  easeInOut,
  easeOut,
  figure,
  fitBox,
  hash,
  lerp,
  lerpAngle,
  mat3,
  mul3,
  pulse,
  rotX,
  rotY,
  roundRect,
  seg,
  smooth,
  tmp3,
  unitCircle,
  xform,
  type Extents,
  type Fit,
  type Frame,
  type Mat3,
  type View,
} from "./engine";

/**
 * 01 · Cybersecurity. A pin-tumbler cylinder drawn in section, inside a nest
 * of gimbal rings, inside a field that turns threat vectors away. The key is
 * the one thing let through: it comes in from outside the field, passes the
 * rings, and lifts every pin to the shear line.
 *
 * Build order (scrubbed by scroll, b 0 → 1):
 *   0.00  floor grid radiates out; the construction axis rises
 *   0.05  the cylinder's section is drafted: shell, plug, chambers, keyway
 *   0.12  the cut faces are hatched, shell and plug in opposite directions
 *   0.16  the pin stacks drop into their chambers: key pins, drivers, springs
 *   0.22  four gimbal rings, inner to outer, each drawn flat by a plotter
 *         head, then swung about its pivots (carrying the rings inside it)
 *   0.30  the key slides in through the rings; the pins ride its bitting
 *   0.80  every pin meets the shear line, and the line lights
 *   0.84  the plug turns 15° and a shockwave runs out to the envelope
 *   0.86  threat vectors arrive and are deflected off the envelope
 *
 * Leaving, it comes apart: the rings fly out along their own axes, the shell
 * lifts off the plug and the key draws back out.
 */

const R_SHIELD = 1.3;
const FLOOR = -1.26;

/* ─── The cylinder, in its own units, then scaled into the assembly ─── */

const RP = 0.2; // plug radius: in section, the plug's top edge is the shear line
const RS = 0.29; // shell body radius
const X_BACK = -0.56;
const X_PB = -0.5; // plug back
const X_FRONT = 0.5; // plug face, flush with the shell's
const T_TOP = 0.74; // top of the pin tower
const T_Z = 0.12; // tower half-depth
const YJ = Math.sqrt(RS * RS - T_Z * T_Z); // where the tower meets the body
const CH_TOP = 0.68; // chamber roof
const CW = 0.045; // chamber half-width
const PIN_HW = 0.034; // pin half-width
const PIN_X = [-0.4, -0.2, 0, 0.2, 0.4];
const KW_TOP = -0.03; // keyway roof, where the key pins enter it
const KW_BOT = -0.15;
const KW_END = -0.48;
const KEY_BOT = -0.14;
/** The bitting: the height of the key's top edge under each pin. */
const KEY_TOPS = [-0.05, -0.105, -0.035, -0.12, -0.075];
const KEY_PEAK = -0.008;
/** Where a key pin's tip rests with no key under it. */
const KP_REST = -0.13;
const DRIVER = 0.12;
const COILS = 6;
/** Cylinder → assembly. */
const CS = 0.95;
const COX = 0.03;
const COY = -0.225;
/** The plug's turn once every pin is at the shear line: 15°. */
const TURN = 0.2618;

/** The key's top edge as (x, y) pairs, key-local, tip first. */
const KEY_PROF: number[] = [-0.53, KEY_BOT + 0.016, -0.5, KEY_PEAK - 0.018];
for (let i = 0; i < PIN_X.length; i++) {
  const x = PIN_X[i];
  if (i > 0) KEY_PROF.push(x - 0.1, KEY_PEAK);
  KEY_PROF.push(x - 0.024, KEY_TOPS[i], x + 0.024, KEY_TOPS[i]);
}
KEY_PROF.push(X_FRONT, KEY_PEAK);

/** Height of the key's top edge at key-local x; NaN off the blade. */
function keyTopAt(x: number): number {
  const n = KEY_PROF.length;
  if (x < KEY_PROF[0] || x > KEY_PROF[n - 2]) return NaN;
  for (let i = 2; i < n; i += 2) {
    const x1 = KEY_PROF[i];
    if (x <= x1) {
      const x0 = KEY_PROF[i - 2];
      const y0 = KEY_PROF[i - 1];
      const u = x1 > x0 ? (x - x0) / (x1 - x0) : 0;
      return y0 + (KEY_PROF[i + 1] - y0) * u;
    }
  }
  return NaN;
}

const P2 = (pts: [number, number][]) => {
  const o = new Float32Array(pts.length * 3);
  pts.forEach(([x, y], i) => {
    o[i * 3] = x;
    o[i * 3 + 1] = y;
  });
  return o;
};

function shifted(src: Float32Array, dx: number, dy: number): Float32Array {
  const o = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    o[i] = src[i] + dx;
    o[i + 1] = src[i + 1] + dy;
    o[i + 2] = src[i + 2];
  }
  return o;
}

/* The key, key-local (z = 0). */
const KEY_BLADE = (() => {
  const pts: number[] = [X_FRONT, KEY_BOT, 0, -0.5, KEY_BOT, 0];
  for (let i = 0; i < KEY_PROF.length; i += 2) pts.push(KEY_PROF[i], KEY_PROF[i + 1], 0);
  return new Float32Array(pts);
})();
const KEY_GROOVE = P2([[-0.44, -0.097], [X_FRONT, -0.097]]);
const KEY_BOW = shifted(roundRect(0.36, 0.34, 0.09, 5), X_FRONT + 0.18, -0.07);
const KEY_HOLE = shifted(unitCircle(18).map((v) => v * 0.045), X_FRONT + 0.27, -0.07);

/* The section: what the cut plane (z = 0) shows. Shell parts stay put; plug
   parts turn with the plug. */
const SHELL_OUT = P2([[X_FRONT, -RP], [X_FRONT, -RS], [X_BACK, -RS], [X_BACK, T_TOP], [X_FRONT, T_TOP], [X_FRONT, RP]]);
const PLUG_OUT = P2([[X_PB, RP], [X_PB, -RP], [X_FRONT, -RP], [X_FRONT, RP]]);
const KEYWAY = P2([[X_FRONT, KW_TOP], [KW_END, KW_TOP], [KW_END, KW_BOT], [X_FRONT, KW_BOT]]);
const CH_SHELL = PIN_X.map((x) => P2([[x - CW, RP], [x - CW, CH_TOP], [x + CW, CH_TOP], [x + CW, RP]]));
const CH_PLUG = PIN_X.map((x) => P2([[x - CW, RP], [x - CW, KW_TOP], [x + CW, KW_TOP], [x + CW, RP]]));

/* The body behind the cut: the half with z ≤ 0, as end profiles plus the
   edges joining them. */
function profile(x: number, r: number, tower: boolean): Float32Array {
  const pts: number[] = [];
  if (tower) pts.push(x, T_TOP, 0, x, T_TOP, -T_Z, x, YJ, -T_Z);
  const a0 = tower ? Math.asin(T_Z / RS) : 0;
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((Math.PI - a0) * i) / n;
    pts.push(x, Math.cos(a) * r, -Math.sin(a) * r);
  }
  return new Float32Array(pts);
}
const BODY_ENDS = [profile(X_BACK, RS, true), profile(X_FRONT, RS, true)];
const PLUG_ENDS = [profile(X_PB, RP, false), profile(X_FRONT, RP, false)];
const BODY_EDGES: [number, number][] = [[T_TOP, -T_Z], [YJ, -T_Z], [0, -RS], [-RS * 0.72, -RS * 0.69]];
const PLUG_EDGES: [number, number][] = [[0, -RP], [-RP * 0.7, -RP * 0.71]];
const FLOOR_RADII = [0.5, 0.95, 1.4];

/**
 * Section hatching, computed once: 45° in the shell, -45° in the plug, the
 * drafting convention for two parts cut by the same plane. Each run is
 * clipped out of the chambers and the keyway.
 */
function hatch(inside: (x: number, y: number) => boolean, dir: 1 | -1, gap: number, x0: number, x1: number, y0: number, y1: number): Float32Array {
  const out: number[] = [];
  const step = 0.0035;
  const c0 = Math.min(y0 - dir * x0, y0 - dir * x1);
  const c1 = Math.max(y1 - dir * x0, y1 - dir * x1);
  const dc = gap * Math.SQRT2;
  for (let c = c0 + dc / 2; c < c1; c += dc) {
    let on = false;
    let sx = 0;
    for (let x = x0; x <= x1 + 1e-9; x += step) {
      const y = dir * x + c;
      const ins = y >= y0 && y <= y1 && inside(x, y);
      if (ins && !on) {
        on = true;
        sx = x;
      } else if (!ins && on) {
        on = false;
        const ex = x - step;
        if (ex - sx > 0.008) out.push(sx, dir * sx + c, 0, ex, dir * ex + c, 0);
      }
    }
    if (on && x1 - sx > 0.008) out.push(sx, dir * sx + c, 0, x1, dir * x1 + c, 0);
  }
  return new Float32Array(out);
}
const inChamber = (x: number) => {
  for (const px of PIN_X) if (Math.abs(x - px) < CW) return true;
  return false;
};
const HATCH_SHELL = hatch(
  (x, y) => {
    if (x < X_BACK || x > X_FRONT) return false;
    if (y >= RP) return y <= T_TOP && !(y < CH_TOP && inChamber(x));
    if (y <= -RP) return y >= -RS;
    return x <= X_PB; // the shell's back wall, behind the plug
  },
  1, 0.034, X_BACK, X_FRONT, -RS, T_TOP,
);
const HATCH_PLUG = hatch(
  (x, y) => {
    if (x < X_PB || x > X_FRONT || y < -RP || y > RP) return false;
    if (y > KW_BOT && y < KW_TOP && x > KW_END) return false;
    return !(y > KW_TOP && inChamber(x));
  },
  -1, 0.034, X_PB, X_FRONT, -RP, RP,
);

/* ─── The gimbals ─── */

const C96 = unitCircle(96);
const C24 = unitCircle(24);
const C_N = C96.length / 3;

type Ring = {
  r: number;
  label: string;
  /** 0 hatched band, 1 doubled, 2 dashed companion, 3 ticked. */
  gauge: 0 | 1 | 2 | 3;
  /** Pivot axis in the parent's frame: 0 = X, 1 = Y. */
  axis: 0 | 1;
  /** Rest angle about the pivot, and its idle swing. */
  a: number;
  amp: number;
  w: number;
  ph: number;
  /** Where in the build it starts. */
  s: number;
};

/** Outer to inner: each ring pivots inside the one before it. */
const RINGS: Ring[] = [
  { r: 1.17, label: "L1 · PERIMETER", gauge: 0, axis: 1, a: 0.92, amp: 0.2, w: 0.16, ph: 0.3, s: 0.49 },
  { r: 1.03, label: "L2 · IDENTITY", gauge: 1, axis: 0, a: 1.18, amp: 0.28, w: 0.21, ph: 1.7, s: 0.4 },
  { r: 0.9, label: "L3 · APPLICATION", gauge: 2, axis: 1, a: -1.02, amp: 0.32, w: 0.27, ph: 2.9, s: 0.31 },
  { r: 0.77, label: "L4 · DATA", gauge: 3, axis: 0, a: 1.28, amp: 0.36, w: 0.31, ph: 4.1, s: 0.22 },
];

/* ─── Camera at rest, and the framing it implies ─── */

const REST_YAW = 0.42;
const REST_PITCH = 0.16;
const REST_DIST = 4.4;
/** The fit holds the outer ring and its knurl at any orientation (their
 *  silhouette radius at scale 1). The envelope is a faint field line and may
 *  run a little past the box, behind the header rule and the title. */
const FIT_R = 1.24;
const FIT_SIL = (FIT_R * REST_DIST) / Math.sqrt(REST_DIST * REST_DIST - FIT_R * FIT_R);
const EXT: Extents = { l: -FIT_SIL, r: FIT_SIL, t: -FIT_SIL * 1.03, b: FIT_SIL };
const LABEL_COL = 150;

/* Scratch, reused every frame. */
const W = new Float32Array(400 * 3);
const S = new Float32Array(400 * 3);
const W2 = new Float32Array(200 * 3);
const S2 = new Float32Array(200 * 3);
const MR = [mat3(), mat3(), mat3(), mat3()];
const MT = mat3();
const P = tmp3();
const Q = tmp3();
const TIP = tmp3();
const FIT: Fit = { k: 1, x: 0, y: 0 };
const ROFF = new Float32Array(12);
const TOPS = new Float32Array(PIN_X.length);

/** Hover state: which ring is swinging to face the pointer, and how far. */
const IC = { k: -1, w: [0, 0, 0, 0], lastT: 0, dir: new Float32Array([0, 0, 1]) };

/* Per-frame cylinder transform: the plug's turn and the parts' exit drift. */
let TC = 1;
let TSN = 0;
let EXS = 0;
let EYS = 0;
let EXP = 0;
let EYP = 0;
let V: View;

function cyl(x: number, y: number, z: number, plug: boolean, o: Float32Array, i: number): void {
  if (plug) {
    const yy = y * TC - z * TSN;
    z = y * TSN + z * TC;
    y = yy;
  }
  o[i] = (x + COX) * CS + (plug ? EXP : EXS);
  o[i + 1] = (y + COY) * CS + (plug ? EYP : EYS);
  o[i + 2] = z * CS;
}

/** Load a cylinder-local polyline into S, projected. Returns its length. */
function cylPoly(src: Float32Array, plug: boolean, dx = 0, dy = 0): number {
  const n = src.length / 3;
  for (let i = 0; i < n; i++) cyl(src[i * 3] + dx, src[i * 3 + 1] + dy, src[i * 3 + 2], plug, W, i * 3);
  V.project(W, n, S);
  return n;
}

/* ─── Threat vectors: stateless functions of time ─── */

const T_PERIOD = 1.15;
const T_SPEED = 1.7;
const T_START = 3.0;
const T_AFTER = 1.15;

type Threat = {
  sx: number; sy: number; sz: number;
  vx: number; vy: number; vz: number;
  hx: number; hy: number; hz: number;
  rx: number; ry: number; rz: number;
  tHit: number;
};

const TH: Threat = { sx: 0, sy: 0, sz: 0, vx: 0, vy: 0, vz: 0, hx: 0, hy: 0, hz: 0, rx: 0, ry: 0, rz: 0, tHit: 0 };

function threat(k: number, o: Threat): Threat {
  // Always from the open side of the plate (the copy is on the left), and
  // never head-on or from directly behind.
  const az = 0.5 + hash(k * 2.11) * 2.0;
  const el = (hash(k * 3.07) - 0.45) * 0.9;
  const dx = Math.cos(el) * Math.sin(az);
  const dy = Math.sin(el);
  const dz = Math.cos(el) * Math.cos(az);
  o.sx = dx * T_START;
  o.sy = dy * T_START + 0.1;
  o.sz = dz * T_START;
  const ax = (hash(k * 5.3) - 0.5) * 0.5;
  const ay = (hash(k * 7.9) - 0.5) * 0.4;
  const az2 = (hash(k * 9.1) - 0.5) * 0.5;
  let vx = ax - o.sx;
  let vy = ay - o.sy;
  let vz = az2 - o.sz;
  const L = Math.hypot(vx, vy, vz);
  vx = (vx / L) * T_SPEED;
  vy = (vy / L) * T_SPEED;
  vz = (vz / L) * T_SPEED;
  o.vx = vx;
  o.vy = vy;
  o.vz = vz;
  // |s + v t| = R
  const A = T_SPEED * T_SPEED;
  const B = 2 * (o.sx * vx + o.sy * vy + o.sz * vz);
  const C = o.sx * o.sx + o.sy * o.sy + o.sz * o.sz - R_SHIELD * R_SHIELD;
  const disc = Math.max(0, B * B - 4 * A * C);
  o.tHit = (-B - Math.sqrt(disc)) / (2 * A);
  o.hx = o.sx + vx * o.tHit;
  o.hy = o.sy + vy * o.tHit;
  o.hz = o.sz + vz * o.tHit;
  const nx = o.hx / R_SHIELD;
  const ny = o.hy / R_SHIELD;
  const nz = o.hz / R_SHIELD;
  const vdn = vx * nx + vy * ny + vz * nz;
  // Reflect, and lose a little speed to the field.
  o.rx = (vx - 2 * vdn * nx) * 0.82;
  o.ry = (vy - 2 * vdn * ny) * 0.82;
  o.rz = (vz - 2 * vdn * nz) * 0.82;
  return o;
}

function threatPos(o: Threat, age: number, out: Float32Array, i: number): void {
  if (age <= o.tHit) {
    out[i] = o.sx + o.vx * age;
    out[i + 1] = o.sy + o.vy * age;
    out[i + 2] = o.sz + o.vz * age;
  } else {
    const a = age - o.tHit;
    out[i] = o.hx + o.rx * a;
    out[i + 1] = o.hy + o.ry * a;
    out[i + 2] = o.hz + o.rz * a;
  }
}

/** The pivot angle that swings ring k (inside `parent`) until its rim
 *  passes through world direction `d` (its normal at right angles to it),
 *  taking whichever of the two solutions is nearer `cur`. */
function meeting(k: number, parent: Mat3 | null, d: Float32Array, cur: number): number {
  let vx = d[0];
  let vy = d[1];
  let vz = d[2];
  if (parent) {
    const m = parent;
    const x = m[0] * vx + m[3] * vy + m[6] * vz;
    const y = m[1] * vx + m[4] * vy + m[7] * vz;
    const z = m[2] * vx + m[5] * vy + m[8] * vz;
    vx = x;
    vy = y;
    vz = z;
  }
  // Rx(a)·ẑ = (0, -sin a, cos a) and Ry(a)·ẑ = (sin a, 0, cos a): solve
  // n·v = 0 for the angle about the ring's own pivot.
  const a = RINGS[k].axis === 0 ? Math.atan2(vz, vy) : Math.atan2(-vz, vx);
  const b = a + Math.PI;
  return Math.abs(lerpAngle(cur, a, 1) - cur) <= Math.abs(lerpAngle(cur, b, 1) - cur) ? a : b;
}

/** A flattened hexagon on the envelope's surface, centred at (x, y). */
function hexAt(p: Frame["p"], x: number, y: number, rad: number, ux: number, uy: number, nz: number, a: number): void {
  p.open(false);
  for (let v = 0; v <= 6; v++) {
    const ang = (v / 6) * Math.PI * 2 + Math.PI / 6;
    const ra = Math.cos(ang) * rad * nz;
    const ta = Math.sin(ang) * rad;
    const sx = x + ux * ra - uy * ta;
    const sy = y + uy * ra + ux * ta;
    if (v === 0) p.mv(sx, sy);
    else p.ln(sx, sy);
  }
  p.stroke(a, 1, true, 0.6);
}

export function drawSecurity(f: Frame): void {
  const { p, view, t, b, leave } = f;
  V = view;
  const lv = smooth(leave);
  const poke = f.poke;

  /* Camera: starts close, so the build arrives at twice its rest size and
     pulls back into frame; keeps orbiting through the hold; pushes through
     as the panel leaves. */
  fitBox(EXT, f.x0, f.x1 - (f.compact ? 0 : LABEL_COL), f.y0, f.y1, FIT);
  const k0 = FIT.k;
  // The pull-back is paced with the build, so the parts being drawn are the
  // ones flying in.
  const dist = lerp(REST_DIST * 0.5, REST_DIST, smooth(seg(b, 0.02, 0.92))) - 1.5 * lv;
  const yaw =
    REST_YAW +
    0.44 * (f.hold - 0.5) +
    0.1 * Math.sin(t * 0.21) -
    0.55 * (1 - smooth(seg(b, 0.12, 0.9))) +
    f.px * 0.26;
  const pitch = REST_PITCH - 0.12 * (f.hold - 0.5) + 0.04 * Math.sin(t * 0.16 + 1) + f.py * 0.1;
  view.set(yaw, pitch, dist, k0 * REST_DIST, FIT.x, FIT.y);
  view.radius = 1.2;
  const sc = view.scale();

  /* ── Floor: spokes radiate, rings follow ── */
  const floorK = 1 + 0.9 * lv;
  const spokeT = easeOut(seg(b, 0, 0.14));
  if (spokeT > 0) {
    p.open(false);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r1 = (0.16 + 1.26 * spokeT) * floorK;
      view.pt(c * 0.16 * floorK, FLOOR, s * 0.16 * floorK, P);
      view.pt(c * r1, FLOOR, s * r1, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
      if (spokeT < 1) p.head(Q[0], Q[1], 0.75);
    }
    p.stroke(0.13, 1, false, 0);
  }
  for (let ri = 0; ri < 3; ri++) {
    const ft = seg(b, 0.03 + ri * 0.04, 0.15 + ri * 0.04);
    if (ft <= 0) continue;
    const r = FLOOR_RADII[ri] * floorK;
    for (let i = 0; i < C_N; i++) {
      W[i * 3] = C96[i * 3] * r;
      W[i * 3 + 1] = FLOOR;
      W[i * 3 + 2] = C96[i * 3 + 1] * r;
    }
    view.project(W, C_N, S);
    if (p.polyCued(view, S, C_N, ft, 0.26, 1, false, 8, TIP, 0.5)) p.head(TIP[0], TIP[1], 0.8);
  }

  /* ── Construction axis, dashed, rising from the floor ── */
  const axisT = seg(b, 0.02, 0.13);
  if (axisT > 0) {
    const top = lerp(FLOOR, 1.22, axisT);
    p.open(false);
    for (let y = FLOOR; y < top; y += 0.11) {
      view.pt(0, y, 0, P);
      view.pt(0, Math.min(top, y + 0.06), 0, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    p.stroke(0.3 * (1 - lv), 1, false, 0);
    if (axisT < 1) {
      view.pt(0, top, 0, P);
      p.head(P[0], P[1]);
    }
  }

  /* ── The key's travel, the pins it lifts, and the plug's turn ── */
  const keyIn = easeInOut(seg(b, 0.3, 0.8));
  const ks = lerp(1.38, 0, keyIn) + 1.3 * lv;
  const beat = poke < 1.4 ? pulse(poke / 1.1) : 0;
  const turn = TURN * easeInOut(seg(b, 0.84, 0.95)) * (1 - beat) * (1 - lv);
  TC = Math.cos(turn);
  TSN = Math.sin(turn);
  EXS = 0;
  EYS = 0.95 * lv;
  EXP = 1.1 * lv;
  EYP = -0.45 * lv;

  const tops = TOPS;
  let dev = 0;
  for (let i = 0; i < PIN_X.length; i++) {
    const under = keyTopAt(PIN_X[i] - ks);
    const bottom = under === under ? Math.max(KP_REST, under) : KP_REST;
    tops[i] = bottom + (RP - KEY_TOPS[i]);
    dev = Math.max(dev, Math.abs(tops[i] - RP));
  }
  // How nearly every pin sits on the shear line: 1 when the key is home.
  const aligned = (1 - clamp01(dev / 0.05)) * seg(b, 0.3, 0.8);

  /* ── The body behind the cut ── */
  const bodyT = seg(b, 0.08, 0.2);
  if (bodyT > 0) {
    for (const src of BODY_ENDS) {
      const n = cylPoly(src, false);
      p.poly(S, n, bodyT, 0.3, 1, false, 0.3);
    }
    for (const src of PLUG_ENDS) {
      const n = cylPoly(src, true);
      p.poly(S, n, bodyT, 0.26, 1, false, 0.25);
    }
    p.open(false);
    for (const [y, z] of BODY_EDGES) {
      cyl(X_BACK, y, z, false, W, 0);
      cyl(lerp(X_BACK, X_FRONT, bodyT), y, z, false, W, 3);
      view.project(W, 2, S);
      p.mv(S[0], S[1]);
      p.ln(S[3], S[4]);
    }
    for (const [y, z] of PLUG_EDGES) {
      cyl(X_PB, y, z, true, W, 0);
      cyl(lerp(X_PB, X_FRONT, bodyT), y, z, true, W, 3);
      view.project(W, 2, S);
      p.mv(S[0], S[1]);
      p.ln(S[3], S[4]);
    }
    p.stroke(0.2, 1, false, 0);
  }

  /* ── Section hatching ── */
  const hatchT = seg(b, 0.12, 0.26);
  if (hatchT > 0) {
    for (let part = 0; part < 2; part++) {
      const src = part === 0 ? HATCH_SHELL : HATCH_PLUG;
      const segs = src.length / 6;
      const shown = Math.floor(segs * hatchT);
      if (shown <= 0) continue;
      p.open(false);
      for (let i = 0; i < shown; i++) {
        const o = i * 6;
        cyl(src[o], src[o + 1], 0, part === 1, W, 0);
        cyl(src[o + 3], src[o + 4], 0, part === 1, W, 3);
        view.project(W, 2, S);
        p.mv(S[0], S[1]);
        p.ln(S[3], S[4]);
      }
      p.stroke(part === 0 ? 0.2 : 0.16, 1, false, 0);
      if (hatchT < 1) {
        p.head(S[3], S[4], 0.7);
      }
    }
  }

  /* ── Section outlines ── */
  const outT = seg(b, 0.05, 0.17);
  if (outT > 0) {
    let n = cylPoly(SHELL_OUT, false);
    if (p.poly(S, n, outT, 0.85, 1.25, false, 0.8, TIP)) p.head(TIP[0], TIP[1]);
    n = cylPoly(PLUG_OUT, true);
    if (p.poly(S, n, outT, 0.8, 1.2, false, 0.7, TIP)) p.head(TIP[0], TIP[1], 0.8);
    const chT = seg(b, 0.09, 0.19);
    if (chT > 0) {
      for (let i = 0; i < PIN_X.length; i++) {
        n = cylPoly(CH_SHELL[i], false);
        p.poly(S, n, chT, 0.55, 1, false, 0.4);
        n = cylPoly(CH_PLUG[i], true);
        p.poly(S, n, chT, 0.5, 1, false, 0.4);
      }
      n = cylPoly(KEYWAY, true);
      p.poly(S, n, chT, 0.5, 1, false, 0.4);
    }
  }

  /* ── Pin stacks: key pin (turns with the plug), driver and spring (stay
        in the shell), each dropped into its chamber from above ── */
  for (let i = 0; i < PIN_X.length; i++) {
    const pt = seg(b, 0.16 + i * 0.016, 0.24 + i * 0.016);
    if (pt <= 0) continue;
    const drop = (1 - easeOut(pt)) * 0.55;
    const x = PIN_X[i];
    const top = tops[i] + drop;
    const bot = top - (RP - KEY_TOPS[i]);
    // Key pin, with its chisel tip.
    cyl(x, bot, 0, true, W, 0);
    cyl(x + PIN_HW, bot + 0.03, 0, true, W, 3);
    cyl(x + PIN_HW, top, 0, true, W, 6);
    cyl(x - PIN_HW, top, 0, true, W, 9);
    cyl(x - PIN_HW, bot + 0.03, 0, true, W, 12);
    cyl(x, bot, 0, true, W, 15);
    view.project(W, 6, S);
    // Blueprint blue: the key and the shear line carry the light; the pins
    // flash only on a tap's beat.
    p.poly(S, 6, 1, (0.82 + 0.15 * aligned) * pt, 1.15, beat > 0.3, 0.6);
    // Driver.
    cyl(x - PIN_HW, top + 0.006, 0, false, W, 0);
    cyl(x + PIN_HW, top + 0.006, 0, false, W, 3);
    cyl(x + PIN_HW, top + DRIVER, 0, false, W, 6);
    cyl(x - PIN_HW, top + DRIVER, 0, false, W, 9);
    cyl(x - PIN_HW, top + 0.006, 0, false, W, 12);
    view.project(W, 5, S);
    p.poly(S, 5, 1, 0.7 * pt, 1.05, false, 0.6);
    // Spring, from the driver to the chamber roof.
    const ya = top + DRIVER + 0.004;
    const yb = CH_TOP + drop;
    const m = COILS * 2 + 2;
    for (let j = 0; j < m; j++) {
      const yy = lerp(ya, yb, j / (m - 1));
      const xx = j === 0 || j === m - 1 ? x : x + (j % 2 ? 1 : -1) * CW * 0.74;
      cyl(xx, yy, 0, false, W, j * 3);
    }
    view.project(W, m, S);
    p.poly(S, m, 1, 0.42 * pt, 1, false, 0.3);
  }

  /* ── The shear line: where the plug meets the shell. It lights when every
        pin is home ── */
  if (outT >= 1) {
    cyl(X_PB, RP, 0, false, W, 0);
    cyl(X_FRONT, RP, 0, false, W, 3);
    view.project(W, 2, S);
    const ax = S[0];
    const ay = S[1];
    const bx = S[3];
    const by = S[4];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const lit = Math.max(aligned, beat);
    p.open(lit > 0.05);
    for (let d = 0; d < len; d += 9) {
      const e = Math.min(len, d + 5);
      p.mv(ax + ((bx - ax) * d) / len, ay + ((by - ay) * d) / len);
      p.ln(ax + ((bx - ax) * e) / len, ay + ((by - ay) * e) / len);
    }
    p.stroke(0.35 + 0.6 * lit, 1 + 0.5 * lit, lit > 0.5, 0.4 + lit);
    if (lit > 0.02) p.bloom((ax + bx) / 2, (ay + by) / 2, len * 0.6, 0.32 * lit);
  }

  /* ── The key ── */
  const keyA = seg(b, 0.28, 0.34) * (1 - lv * 0.6);
  if (keyA > 0) {
    let n = cylPoly(KEY_BLADE, true, ks, 0);
    p.poly(S, n, 1, 0.95 * keyA, 1.35, true, 1.1);
    n = cylPoly(KEY_GROOVE, true, ks, 0);
    p.poly(S, n, 1, 0.45 * keyA, 1, false, 0.4);
    n = cylPoly(KEY_BOW, true, ks, 0);
    p.poly(S, n, 1, 0.9 * keyA, 1.3, true, 1);
    n = cylPoly(KEY_HOLE, true, ks, 0);
    p.poly(S, n, 1, 0.6 * keyA, 1, true, 0.6);
    if (keyIn > 0 && keyIn < 1) {
      // The tip is the plotter head while it travels.
      cyl(KEY_PROF[0] + ks, KEY_PROF[1], 0, true, W, 0);
      view.project(W, 1, S);
      p.head(S[0], S[1], 0.9 * keyA);
    }
  }

  // The keyed core glows once the pins are home.
  view.pt((0 + COX) * CS + EXP, (RP * 0.4 + COY) * CS + EYP, 0, P);
  const coreX = P[0];
  const coreY = P[1];
  if (aligned > 0.02) {
    const pulseK = 0.8 + 0.2 * Math.sin(t * 1.7);
    p.bloom(coreX, coreY, sc * 0.55, 0.42 * aligned * pulseK * (1 - lv));
  }

  /* ── The rings ── */
  const dtSec = Math.min(0.1, Math.max(0, t - IC.lastT));
  IC.lastT = t;
  view.pt(0, 0, 0, P);
  const envX = P[0];
  const envY = P[1];
  const envR = (R_SHIELD * (1 + 0.5 * lv) * view.focal) / Math.sqrt(Math.max(0.5, dist * dist - R_SHIELD * R_SHIELD));
  // The ring at the pointer's radius swings about its pivot until its rim
  // runs under the pointer: the guard meets the probe.
  let want = -1;
  const hoverOK = b >= 0.95 && lv < 0.05 && f.mx === f.mx && !f.compact;
  if (hoverOK) {
    const dx = f.mx - envX;
    const dy = f.my - envY;
    const dd = Math.hypot(dx, dy);
    let bd = 1e9;
    for (let k = 0; k < RINGS.length; k++) {
      const e = Math.abs(dd - RINGS[k].r * sc);
      if (e < bd) {
        bd = e;
        want = k;
      }
    }
    // Stay with the current ring unless another is clearly nearer.
    if (IC.k >= 0 && want !== IC.k && Math.abs(dd - RINGS[IC.k].r * sc) < bd + 22) want = IC.k;
    if (dd > (RINGS[0].r + 0.18) * sc) want = -1;
    if (want >= 0) {
      const pr = RINGS[want].r * sc;
      let vx = dx / pr;
      let vy = -dy / pr;
      const q = vx * vx + vy * vy;
      let vz = 0;
      if (q < 1) vz = Math.sqrt(1 - q);
      else {
        const l = Math.sqrt(q);
        vx /= l;
        vy /= l;
      }
      view.unrotate(vx, vy, vz, IC.dir);
    }
  }
  IC.k = want;
  for (let k = 0; k < RINGS.length; k++) {
    IC.w[k] = clamp01(IC.w[k] + ((k === want ? 1 : -1) * dtSec) / 0.3);
  }

  // Orientations, outer to inner: each ring's frame carries the next.
  for (let k = 0; k < RINGS.length; k++) {
    const R = RINGS[k];
    const tt = smooth(seg(b, R.s + 0.1, R.s + 0.26));
    let a = tt * (R.a + R.amp * Math.sin(R.w * t + R.ph)) + lv * (k % 2 ? -0.9 : 0.9);
    const parent = k > 0 ? MR[k - 1] : null;
    if (IC.w[k] > 0) a = lerpAngle(a, meeting(k, parent, IC.dir, a), smooth(IC.w[k]));
    if (R.axis === 0) rotX(MT, a);
    else rotY(MT, a);
    if (parent) mul3(MR[k], parent, MT);
    else MR[k].set(MT);
    // Leaving: out along its own axis, alternately forward and back.
    const out = lv * (1.7 + k * 0.25) * (k % 2 ? -1 : 1);
    ROFF[k * 3] = MR[k][2] * out;
    ROFF[k * 3 + 1] = MR[k][5] * out;
    ROFF[k * 3 + 2] = MR[k][8] * out;
  }

  const slotTop = f.top + 92;
  const slotGap = Math.max(24, Math.min(40, (f.bottom - slotTop) / 6));
  for (let k = RINGS.length - 1; k >= 0; k--) {
    const R = RINGS[k];
    const dtk = seg(b, R.s, R.s + 0.12);
    if (dtk <= 0) continue;
    const m = MR[k];
    const r = R.r * (1 + 0.35 * lv);
    const ox = ROFF[k * 3];
    const oy = ROFF[k * 3 + 1];
    const oz = ROFF[k * 3 + 2];
    xform(C96, C_N, m, r, ox, oy, oz, W);
    view.project(W, C_N, S);
    const outer = k === 0;
    const facingK = IC.w[k];
    if (p.polyCued(view, S, C_N, dtk, outer ? 0.85 : 0.72, outer ? 1.4 : 1.15, facingK > 0.5, 12, TIP)) {
      p.head(TIP[0], TIP[1]);
    }
    if (dtk < 1) continue;
    // The gauge: each ring is a different engineered part.
    const ga = smooth(seg(b, R.s + 0.1, R.s + 0.2));
    if (ga > 0) {
      if (R.gauge === 0) {
        // Hatched band: an inner rim and a knurl between the two.
        xform(C96, C_N, m, r - 0.05, ox, oy, oz, W2);
        view.project(W2, C_N, S2);
        p.polyCued(view, S2, C_N, 1, 0.5 * ga, 1, false, 8, undefined, 0.4);
        p.open(false);
        for (let i = 0; i < C_N - 1; i += 2) {
          const j = (i + 1) % (C_N - 1);
          p.mv(S[i * 3], S[i * 3 + 1]);
          p.ln(S2[j * 3], S2[j * 3 + 1]);
        }
        p.stroke(0.34 * ga, 1, false, 0);
      } else if (R.gauge === 1) {
        // Doubled: a second race just inside the first.
        xform(C96, C_N, m, r - 0.034, ox, oy, oz, W2);
        view.project(W2, C_N, S2);
        p.polyCued(view, S2, C_N, 1, 0.55 * ga, 1, false, 8, undefined, 0.5);
      } else if (R.gauge === 2) {
        // Dashed companion, just outside.
        xform(C96, C_N, m, r + 0.04, ox, oy, oz, W2);
        view.project(W2, C_N, S2);
        p.open(false);
        for (let i = 0; i < C_N - 1; i += 2) {
          p.mv(S2[i * 3], S2[i * 3 + 1]);
          p.ln(S2[i * 3 + 3], S2[i * 3 + 4]);
        }
        p.stroke(0.5 * ga, 1, false, 0.3);
      } else {
        // Ticked, like a dial.
        p.open(false);
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const r2 = r + (i % 4 === 0 ? 0.07 : 0.035);
          view.pt(m[0] * c * r + m[1] * s * r + ox, m[3] * c * r + m[4] * s * r + oy, m[6] * c * r + m[7] * s * r + oz, P);
          view.pt(m[0] * c * r2 + m[1] * s * r2 + ox, m[3] * c * r2 + m[4] * s * r2 + oy, m[6] * c * r2 + m[7] * s * r2 + oz, Q);
          p.mv(P[0], P[1]);
          p.ln(Q[0], Q[1]);
        }
        p.stroke(0.42 * ga, 1, false, 0);
      }
      // Pivots: the axle this ring turns on, out to the ring around it.
      if (k > 0 && lv < 0.98) {
        const par = MR[k - 1];
        const col = R.axis === 0 ? 0 : 1;
        const ax = par[col];
        const ay = par[3 + col];
        const az = par[6 + col];
        const r0 = RINGS[k - 1].r;
        p.open(false);
        for (const sgn of [1, -1]) {
          view.pt(ax * r * sgn + ox, ay * r * sgn + oy, az * r * sgn + oz, P);
          view.pt(ax * r0 * sgn, ay * r0 * sgn, az * r0 * sgn, Q);
          p.mv(P[0], P[1]);
          p.ln(Q[0], Q[1]);
        }
        p.stroke(0.6 * ga * (1 - lv), 1.6, false, 0.5);
      }
    }
    // Leader to the label column, from the ring's rightmost point.
    const la = smooth(seg(b, R.s + 0.16, R.s + 0.3)) * (f.compact ? 0 : 1);
    if (la > 0) {
      let best = 0;
      for (let i = 0; i < C_N; i++) if (S[i * 3] > S[best * 3]) best = i;
      const axp = S[best * 3];
      const ayp = S[best * 3 + 1];
      const slotY = slotTop + k * slotGap;
      const tw = p.measure(R.label);
      const lx = f.edge - tw;
      const ex = lx - 14;
      p.open(false);
      p.mv(axp + 4, ayp);
      p.ln(ex - 16, slotY);
      p.ln(ex, slotY);
      p.stroke(0.38 * la, 1, false, 0);
      p.dot(axp, ayp, 1.8, la, true);
      p.label(R.label, lx, slotY, la * 0.95, { hot: outer || facingK > 0.5 });
    }
  }

  /* ── The envelope and its dimension ── */
  const envA = smooth(seg(b, 0.78, 0.94)) * (1 - lv);
  if (envA > 0) {
    p.circle(envX, envY, envR, 0.2 * envA, 1, false, 0.8);
    p.circle(envX, envY, envR + 6, 0.06 * envA, 1, false, 0);
  }
  // Completion: as the last of the build is scrolled in, a shockwave runs
  // from the core out to the envelope. A tap replays it.
  const shock = Math.max(seg(b, 0.82, 0.98) * (b < 0.98 ? 1 : 0), poke < 1 ? poke : 0);
  if (shock > 0 && shock < 1) {
    const r = lerp(envR * 0.08, envR, easeOut(shock));
    const a = Math.sin(shock * Math.PI);
    p.circle(envX, envY, r, a * 0.85, 1.4, true, 1.2);
    p.circle(envX, envY, r * 0.93, a * 0.28, 1, false, 0.6);
    p.bloom(coreX, coreY, sc * 0.7, a * 0.5);
  }

  // The pointer probes the field: ripples laid on the sphere where it
  // touches, flattened toward its limb, and a patch of the field's cells.
  if (hoverOK) {
    const dx = f.mx - envX;
    const dy = f.my - envY;
    const d = Math.hypot(dx, dy);
    if (d < envR * 0.97 && d > 1) {
      const nz = Math.sqrt(Math.max(0.04, 1 - (d / envR) * (d / envR)));
      const rot = Math.atan2(dy, dx);
      const ux = dx / d;
      const uy = dy / d;
      for (let k = 0; k < 2; k++) {
        const q = (t / 1.1 + k * 0.5) % 1;
        const r = 6 + 42 * easeOut(q);
        p.ellipse(f.mx, f.my, r * nz, r, rot, (1 - q) * 0.6, 1.1, true, 1);
      }
      const H = 10;
      hexAt(p, f.mx, f.my, H, ux, uy, nz, 0.85);
      for (let c = 0; c < 6; c++) {
        const ang = (c / 6) * Math.PI * 2;
        const ra = Math.cos(ang) * H * Math.sqrt(3) * nz;
        const ta = Math.sin(ang) * H * Math.sqrt(3);
        const flick = 0.35 + 0.35 * hash(c * 7.3 + Math.floor(t * 6));
        hexAt(p, f.mx + ux * ra - uy * ta, f.my + uy * ra + ux * ta, H, ux, uy, nz, flick);
      }
      p.label(`PROBE · R ${(d / envR).toFixed(2)}`, f.mx + 22, f.my + 24, 0.85, { hot: true, size: 9 });
    }
  }

  // A tap on the field: the impact spreads across its surface from there.
  if (poke < 1.4 && f.pokeX === f.pokeX) {
    const dx = f.pokeX - envX;
    const dy = f.pokeY - envY;
    const d = Math.hypot(dx, dy);
    if (d < envR) {
      const nz = Math.sqrt(Math.max(0.04, 1 - (d / envR) * (d / envR)));
      const rot = d > 1 ? Math.atan2(dy, dx) : 0;
      const q = poke / 1.4;
      for (let k = 0; k < 3; k++) {
        const qq = q - k * 0.12;
        if (qq <= 0) continue;
        const r = 8 + envR * 0.75 * easeOut(qq);
        p.ellipse(f.pokeX, f.pokeY, r * nz, r, rot, (1 - qq) * 0.8, 1.3, true, 1.1);
      }
      p.bloom(f.pokeX, f.pokeY, 46, (1 - q) * 0.9);
    }
  }

  // A radius from the core to the envelope, with its callout landing up and
  // to the left, under the header rule.
  const dimT = easeOut(seg(b, 0.82, 0.96)) * (1 - lv);
  if (dimT > 0 && envR > 0) {
    const dx = -0.42;
    const dy = -0.91;
    const r0 = envR * 0.36;
    const r1 = lerp(r0, envR, dimT);
    p.open(false);
    for (let r = r0; r < r1; r += 9) {
      p.mv(envX + dx * r, envY + dy * r);
      const e = Math.min(r1, r + 5);
      p.ln(envX + dx * e, envY + dy * e);
    }
    p.stroke(0.5, 1, false, 0);
    const ex = envX + dx * envR;
    const ey = envY + dy * envR;
    if (dimT < 1) p.head(envX + dx * r1, envY + dy * r1, 0.85);
    else {
      const ax = -dy;
      const ay = dx;
      p.open(false);
      p.mv(ex - dx * 9 + ax * 4, ey - dy * 9 + ay * 4);
      p.ln(ex, ey);
      p.ln(ex - dx * 9 - ax * 4, ey - dy * 9 - ay * 4);
      p.mv(ex, ey);
      p.ln(ex - 26, ey);
      p.stroke(0.75, 1, false, 0.5);
      if (!f.compact) p.label("Ø ENVELOPE", ex - 32, ey, 0.95, { align: "r" });
    }
  }

  /* ── Callouts on the cylinder ── */
  if (!f.compact) {
    const ca = smooth(seg(b, 0.22, 0.34)) * (1 - lv);
    if (ca > 0) {
      cyl(X_BACK, T_TOP, 0, false, W, 0);
      view.project(W, 1, S);
      const ex = S[0] - 30;
      const ey = S[1] - 34;
      p.open(false);
      p.mv(S[0], S[1]);
      p.ln(ex, ey);
      p.ln(ex - 16, ey);
      p.stroke(0.45 * ca, 1, false, 0);
      p.dot(S[0], S[1], 1.8, ca, true);
      p.label("KEYED CORE", ex - 22, ey, ca, { align: "r", hot: true });
    }
    const sa = smooth(seg(b, 0.6, 0.8)) * (1 - lv);
    if (sa > 0) {
      cyl(X_PB, RP, 0, false, W, 0);
      view.project(W, 1, S);
      const ex = S[0] - 46;
      const ey = S[1] + 30;
      p.open(false);
      p.mv(S[0] - 2, S[1]);
      p.ln(ex, ey);
      p.ln(ex - 14, ey);
      p.stroke(0.45 * sa, 1, false, 0);
      p.label("SHEAR LINE", ex - 20, ey, sa * (0.6 + 0.4 * aligned), { align: "r", hot: aligned > 0.6 });
    }
    // The plug's turn, dimensioned on its face.
    if (turn > 0.01) {
      const rr = RP + 0.07;
      const n = 12;
      for (let i = 0; i <= n; i++) {
        const a = (turn * i) / n;
        const y = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        W[i * 3] = (X_FRONT + 0.02 + COX) * CS + EXP;
        W[i * 3 + 1] = (y + COY) * CS + EYP;
        W[i * 3 + 2] = z * CS;
      }
      view.project(W, n + 1, S);
      const ta = clamp01(turn / TURN);
      p.poly(S, n + 1, 1, 0.8 * ta, 1, true, 0.6);
      p.label(`${Math.round((turn * 180) / Math.PI)}°`, S[n * 3] + 10, S[n * 3 + 1] - 8, ta * 0.95, { hot: true, size: 9 });
    }
  }

  /* ── Threat vectors ── */
  const threatA = smooth(seg(b, 0.86, 1)) * (1 - lv);
  if (threatA > 0.01) {
    const life = 3.2;
    const kNow = Math.floor(t / T_PERIOD);
    for (let k = kNow - Math.ceil(life / T_PERIOD); k <= kNow; k++) {
      const age = t - k * T_PERIOD;
      if (age < 0) continue;
      const o = threat(k, TH);
      if (age > o.tHit + T_AFTER) continue;
      // Trail: eight samples over the last 0.34s, with the bend kept exact.
      let m = 0;
      const a0 = Math.max(0, age - 0.34);
      let prev = a0;
      for (let j = 0; j <= 7; j++) {
        const a = lerp(a0, age, j / 7);
        if (j > 0 && prev < o.tHit && a > o.tHit) {
          threatPos(o, o.tHit, W, m * 3);
          m++;
        }
        threatPos(o, a, W, m * 3);
        m++;
        prev = a;
      }
      view.project(W, m, S);
      const deflected = age > o.tHit;
      const fade = deflected ? 1 - (age - o.tHit) / T_AFTER : Math.min(1, age / 0.4);
      const half = Math.max(1, Math.floor(m / 2));
      p.poly(S, half + 1, 1, 0.22 * fade * threatA, 1, !deflected, 0.6);
      p.open();
      p.mv(S[half * 3], S[half * 3 + 1]);
      for (let j = half + 1; j < m; j++) p.ln(S[j * 3], S[j * 3 + 1]);
      p.stroke(0.85 * fade * threatA, deflected ? 1.1 : 1.4, !deflected, 1);
      const hx = S[(m - 1) * 3];
      const hy = S[(m - 1) * 3 + 1];
      p.dot(hx, hy, deflected ? 1.6 : 2.2, fade * threatA, !deflected);

      // Impact: a ripple in the envelope's tangent plane, and a flash.
      if (deflected) {
        const q = (age - o.tHit) / 0.8;
        if (q < 1) {
          const nx = o.hx / R_SHIELD;
          const ny = o.hy / R_SHIELD;
          const nz = o.hz / R_SHIELD;
          // u = normalise(n × up), w = n × u
          let ux = -nz;
          let uz = nx;
          const ul = Math.hypot(ux, uz) || 1;
          ux /= ul;
          uz /= ul;
          const wx = ny * uz;
          const wy = nz * ux - nx * uz;
          const wz = -ny * ux;
          for (let ring = 0; ring < 2; ring++) {
            const rad = ring === 0 ? 0.04 + 0.22 * easeOut(q) : 0.02 + 0.12 * easeOut(q);
            const n = C24.length / 3;
            for (let i = 0; i < n; i++) {
              const c = C24[i * 3] * rad;
              const s = C24[i * 3 + 1] * rad;
              W[i * 3] = o.hx + ux * c + wx * s;
              W[i * 3 + 1] = o.hy + wy * s;
              W[i * 3 + 2] = o.hz + uz * c + wz * s;
            }
            view.project(W, n, S2);
            p.poly(S2, n, 1, (ring === 0 ? 0.85 : 0.55) * (1 - q) * threatA, 1.2, true, 1);
          }
          view.pt(o.hx, o.hy, o.hz, P);
          p.bloom(P[0], P[1], 30 * (1 - q * 0.4), 0.85 * (1 - q) * threatA);
          if (k % 2 === 0 && !f.compact) {
            p.label("DEFLECTED", P[0] + 16, P[1] - 16, (1 - q) * 0.9 * threatA, { hot: true, size: 9 });
          }
        }
      }
    }
  }

  /* ── X-ray: the drawing's own construction ── */
  if (f.xray) drawXrayBox(f, R_SHIELD * 0.9);

  /* ── Figure block ── */
  figure(f, "FIG. 01", "SECURE BY DESIGN", seg(b, 0, 0.1) * (1 - lv));
}
