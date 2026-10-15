import {
  drawXrayBox,
  easeOut,
  eulerYXZ,
  figure,
  hash,
  lerp,
  mat3,
  seg,
  smooth,
  tmp3,
  unitCircle,
  xform,
  type Frame,
} from "./engine";

/**
 * 01 · Cybersecurity. Concentric shield rings assemble around a keyed core,
 * then threat vectors arrive and are turned away by the field.
 *
 * Build order (scrubbed by scroll, b 0 → 1):
 *   0.00  floor grid radiates out, the construction axis rises
 *   0.08  the keyed core is drafted: front face, back face, depth edges, key
 *   0.24  four rings, inner to outer, each drawn flat by a plotter head and
 *         then swung into its own orientation, like the gimbals of an
 *         armillary sphere
 *   0.80  the shield's dimension and envelope
 *   0.86  vectors start arriving and deflect off the envelope
 */

const R_SHIELD = 1.1;
const FLOOR = -1.24;
/** The fitted range. The floor sits below it, behind the giant title. */
const Y_TOP = 1.16;
const Y_BOT = -1.02;

const C72 = unitCircle(72);
const C24 = unitCircle(24);

type Ring = { r: number; tx: number; ty: number; spin: number; phase: number; band: boolean; label: string };

/** Inner to outer. tx/ty are the final tilts; spin is radians per second. */
const RINGS: Ring[] = [
  { r: 0.45, tx: 1.2, ty: 0.5, spin: 0.34, phase: 0.4, band: false, label: "L4 · DATA" },
  { r: 0.62, tx: 0.22, ty: -1.12, spin: -0.27, phase: 1.9, band: false, label: "L3 · APPLICATION" },
  { r: 0.8, tx: 0.92, ty: 0.86, spin: 0.2, phase: 0.8, band: true, label: "L2 · IDENTITY" },
  { r: 0.98, tx: 1.38, ty: -0.2, spin: -0.13, phase: 2.6, band: true, label: "L1 · PERIMETER" },
];

/** The keyed core's silhouette: a shield, flat-shouldered, curving to a point. */
const SHIELD = (() => {
  const right: [number, number][] = [
    [0, 0.22],
    [0.17, 0.15],
    [0.17, 0.02],
  ];
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const u = 1 - t;
    const x = u * u * u * 0.17 + 3 * u * u * t * 0.17 + 3 * u * t * t * 0.09;
    const y = u * u * u * 0.02 + 3 * u * u * t * -0.12 + 3 * u * t * t * -0.19 + t * t * t * -0.23;
    right.push([x, y]);
  }
  const left = right.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number]);
  const all = [...right, ...left, [0, 0.22] as [number, number]];
  const out = new Float32Array(all.length * 3);
  all.forEach(([x, y], i) => {
    out[i * 3] = x;
    out[i * 3 + 1] = y;
  });
  return out;
})();
const SHIELD_N = SHIELD.length / 3;
/** Vertices joined front to back. */
const SHIELD_EDGES = [0, 1, 2, 10, 18, 19];
const KEY_SLOT = new Float32Array([-0.016, 0.014, 0, -0.03, -0.085, 0, 0.03, -0.085, 0, 0.016, 0.014, 0]);

/** Floor circles and spokes, built once in the XZ plane. */
const FLOOR_RADII = [0.5, 0.95, 1.4];
const FLOOR_CIRCLE = (() => {
  const n = 64;
  const out = new Float32Array((n + 1) * 3);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    out[i * 3] = Math.cos(a);
    out[i * 3 + 2] = Math.sin(a);
  }
  return out;
})();
const SPOKES = 16;

/* Scratch, reused every frame. */
const W = new Float32Array(160 * 3);
const S = new Float32Array(160 * 3);
const W2 = new Float32Array(160 * 3);
const S2 = new Float32Array(160 * 3);
const M = mat3();
const P = tmp3();
const Q = tmp3();
const TIP = tmp3();
const ANCHOR = tmp3();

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

export function drawSecurity(f: Frame): void {
  const { p, view, t, b, leave } = f;

  /* Camera: dollies in as it builds, pushes through as it leaves. */
  const k0 = Math.min(f.size / (Y_TOP - Y_BOT), f.wide / 3.2);
  const dist = lerp(5.1, 4.0, smooth(b)) - 1.2 * smooth(leave);
  const yaw = 0.2 * Math.sin(t * 0.21) - 0.32 * (1 - smooth(seg(b, 0.2, 0.9))) + f.px * 0.24;
  const pitch = 0.2 + 0.05 * Math.sin(t * 0.16 + 1) + f.py * 0.1;
  const cy = f.cy + ((Y_TOP + Y_BOT) / 2) * k0;
  view.set(yaw, pitch, dist, k0 * 4.0, f.cx, cy);
  view.radius = 1.2;

  /* ── Floor: spokes radiate, rings follow ── */
  const spokeT = easeOut(seg(b, 0, 0.14));
  if (spokeT > 0) {
    p.open(false);
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r1 = 0.16 + 1.26 * spokeT;
      view.pt(c * 0.16, FLOOR, s * 0.16, P);
      view.pt(c * r1, FLOOR, s * r1, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
      if (spokeT < 1) p.head(Q[0], Q[1], 0.75);
    }
    p.stroke(0.13, 1, false, 0);
  }
  for (let ri = 0; ri < FLOOR_RADII.length; ri++) {
    const ft = seg(b, 0.03 + ri * 0.04, 0.15 + ri * 0.04);
    if (ft <= 0) continue;
    const n = FLOOR_CIRCLE.length / 3;
    xform(FLOOR_CIRCLE, n, null, FLOOR_RADII[ri], 0, FLOOR, 0, W);
    view.project(W, n, S);
    if (p.polyCued(view, S, n, ft, 0.26, 1, false, 8, TIP, 0.5)) p.head(TIP[0], TIP[1], 0.8);
  }

  /* ── Construction axis, dashed, rising from the floor ── */
  const axisT = seg(b, 0.02, 0.13);
  if (axisT > 0) {
    const top = lerp(FLOOR, 1.12, axisT);
    p.open(false);
    for (let y = FLOOR; y < top; y += 0.11) {
      view.pt(0, y, 0, P);
      view.pt(0, Math.min(top, y + 0.06), 0, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    p.stroke(0.32, 1, false, 0);
    if (axisT < 1) {
      view.pt(0, top, 0, P);
      p.head(P[0], P[1]);
    }
  }

  /* ── Keyed core ── */
  const coreFront = seg(b, 0.08, 0.2);
  const coreBack = seg(b, 0.13, 0.23);
  const coreEdges = seg(b, 0.19, 0.25);
  const keyT = seg(b, 0.23, 0.31);
  const bob = Math.sin(t * 0.9) * 0.015;
  if (coreBack > 0) {
    xform(SHIELD, SHIELD_N, null, 1, 0, bob, -0.055, W);
    view.project(W, SHIELD_N, S);
    if (p.poly(S, SHIELD_N, coreBack, 0.42, 1, false, 0.6, TIP)) p.head(TIP[0], TIP[1], 0.7);
  }
  if (coreFront > 0) {
    xform(SHIELD, SHIELD_N, null, 1, 0, bob, 0.055, W2);
    view.project(W2, SHIELD_N, S2);
    if (p.poly(S2, SHIELD_N, coreFront, 0.95, 1.4, true, 1, TIP)) p.head(TIP[0], TIP[1]);
  }
  if (coreEdges > 0) {
    p.open();
    for (const i of SHIELD_EDGES) {
      const o = i * 3;
      p.mv(S[o], S[o + 1]);
      p.ln(lerp(S[o], S2[o], coreEdges), lerp(S[o + 1], S2[o + 1], coreEdges));
    }
    p.stroke(0.5, 1, false, 0.6);
  }
  if (keyT > 0) {
    const n = C24.length / 3;
    xform(C24, n, null, 0.042, 0, 0.045 + bob, 0.056, W);
    view.project(W, n, S);
    p.poly(S, n, keyT, 1, 1.4, true, 1.2);
    xform(KEY_SLOT, 4, null, 1, 0, bob, 0.056, W);
    view.project(W, 4, S);
    p.poly(S, 4, keyT, 1, 1.4, true, 1.2);
  }
  const coreGlow = seg(b, 0.24, 0.4);
  view.pt(0, bob, 0, P);
  const coreX = P[0];
  const coreY = P[1];
  if (coreGlow > 0) {
    const pulse = 0.78 + 0.22 * Math.sin(t * 1.7);
    p.bloom(coreX, coreY, view.scale() * 0.55, 0.55 * coreGlow * pulse);
  }

  /* ── The rings ── */
  const labelRight = f.edge;
  const slotTop = f.cy - f.size * 0.3;
  const slotGap = Math.max(26, f.size * 0.085);
  for (let k = 0; k < RINGS.length; k++) {
    const R = RINGS[k];
    const dt = seg(b, 0.24 + k * 0.105, 0.38 + k * 0.105);
    if (dt <= 0) continue;
    const tt = smooth(seg(b, 0.34 + k * 0.105, 0.52 + k * 0.105));
    eulerYXZ(M, R.tx * tt, R.ty * tt, R.phase + R.spin * t);
    const n = C72.length / 3;
    xform(C72, n, M, R.r, 0, bob * 0.5, 0, W);
    view.project(W, n, S);
    const hot = k === RINGS.length - 1;
    if (p.polyCued(view, S, n, dt, hot ? 0.85 : 0.72, hot ? 1.35 : 1.15, false, 12, TIP)) {
      p.head(TIP[0], TIP[1]);
    }
    if (R.band) {
      xform(C72, n, M, R.r - 0.038, 0, bob * 0.5, 0, W2);
      view.project(W2, n, S2);
      p.polyCued(view, S2, n, dt, 0.3, 1, false, 8, undefined, 0.4);
    }
    // Ticks and bearings arrive once the ring has its orientation.
    if (dt >= 1) {
      const ta = smooth(seg(b, 0.42 + k * 0.105, 0.56 + k * 0.105));
      if (ta > 0) {
        p.open(false);
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const r2 = R.r + (i % 6 === 0 ? 0.075 : 0.04);
          view.pt(
            M[0] * c * R.r + M[1] * s * R.r,
            M[3] * c * R.r + M[4] * s * R.r + bob * 0.5,
            M[6] * c * R.r + M[7] * s * R.r,
            P,
          );
          view.pt(
            M[0] * c * r2 + M[1] * s * r2,
            M[3] * c * r2 + M[4] * s * r2 + bob * 0.5,
            M[6] * c * r2 + M[7] * s * r2,
            Q,
          );
          p.mv(P[0], P[1]);
          p.ln(Q[0], Q[1]);
        }
        p.stroke(0.4 * ta, 1, false, 0);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          const c = Math.cos(a) * R.r;
          const s = Math.sin(a) * R.r;
          view.pt(M[0] * c + M[1] * s, M[3] * c + M[4] * s + bob * 0.5, M[6] * c + M[7] * s, P);
          p.dot(P[0], P[1], 2.2, ta * view.cue(P[2]), true);
        }
      }
      // Leader to the label column, from the ring's rightmost point.
      const la = smooth(seg(b, 0.46 + k * 0.105, 0.6 + k * 0.105)) * (f.compact ? 0 : 1);
      if (la > 0) {
        let best = 0;
        for (let i = 0; i < n; i++) if (S[i * 3] > S[best * 3]) best = i;
        ANCHOR[0] = S[best * 3];
        ANCHOR[1] = S[best * 3 + 1];
        const slotY = slotTop + (RINGS.length - 1 - k) * slotGap;
        const tw = p.measure(R.label);
        const lx = labelRight - tw;
        const ex = lx - 14;
        p.open(false);
        p.mv(ANCHOR[0] + 4, ANCHOR[1]);
        p.ln(ex - 16, slotY);
        p.ln(ex, slotY);
        p.stroke(0.4 * la, 1, false, 0);
        p.dot(ANCHOR[0], ANCHOR[1], 1.8, la, true);
        p.label(R.label, lx, slotY, la * 0.95, { hot: k === RINGS.length - 1 });
      }
    }
  }

  /* ── The envelope and its dimension ── */
  const envA = smooth(seg(b, 0.8, 0.96));
  view.pt(0, 0, 0, P);
  const envX = P[0];
  const envY = P[1];
  const envR = (R_SHIELD * view.focal) / Math.sqrt(Math.max(0.5, view.dist * view.dist - R_SHIELD * R_SHIELD));
  if (envA > 0) {
    p.circle(envX, envY, envR, 0.2 * envA, 1, false, 0.8);
    p.circle(envX, envY, envR + 6, 0.06 * envA, 1, false, 0);
  }
  // Completion: as the last of the build is scrolled in, a shockwave runs
  // from the core out to the envelope.
  const shock = seg(b, 0.82, 0.98);
  if (shock > 0 && shock < 1) {
    const r = lerp(envR * 0.1, envR, easeOut(shock));
    const a = Math.sin(shock * Math.PI);
    p.circle(envX, envY, r, a * 0.85, 1.4, true, 1.2);
    p.circle(envX, envY, r * 0.93, a * 0.28, 1, false, 0.6);
  }

  // The pointer probes the envelope, and the field answers where it touches:
  // ripples laid on the sphere's surface, flattened toward its limb.
  if (b >= 0.95 && f.mx === f.mx) {
    const dx = f.mx - envX;
    const dy = f.my - envY;
    const d = Math.hypot(dx, dy);
    if (d < envR * 0.97) {
      const nz = Math.sqrt(Math.max(0.04, 1 - (d / envR) * (d / envR)));
      const rot = Math.atan2(dy, dx);
      for (let k = 0; k < 2; k++) {
        const q = (t / 1.1 + k * 0.5) % 1;
        const r = 6 + 42 * easeOut(q);
        p.ellipse(f.mx, f.my, r * nz, r, rot, (1 - q) * 0.75, 1.1, true, 1);
      }
      p.ellipse(f.mx, f.my, 7 * nz, 7, rot, 0.9, 1.2, true, 1);
      if (!f.compact) {
        p.label(`PROBE · R ${(d / envR).toFixed(2)}`, f.mx + 18, f.my + 20, 0.85, { hot: true, size: 9 });
      }
    }
  }

  // A radius drawn from the core out to the envelope, with its callout
  // landing in the open space up and to the left.
  const dimT = easeOut(seg(b, 0.82, 0.96));
  if (dimT > 0 && envR > 0) {
    const dx = -0.78;
    const dy = -0.62;
    const r0 = envR * 0.34;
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
      // Arrowhead on the envelope, then the landing.
      const ax = -dy;
      const ay = dx;
      p.open(false);
      p.mv(ex - dx * 9 + ax * 4, ey - dy * 9 + ay * 4);
      p.ln(ex, ey);
      p.ln(ex - dx * 9 - ax * 4, ey - dy * 9 - ay * 4);
      p.mv(ex, ey);
      p.ln(ex + dx * 26, ey + dy * 26);
      p.ln(ex + dx * 26 - 18, ey + dy * 26);
      p.stroke(0.75, 1, false, 0.5);
      if (!f.compact) p.label("Ø ENVELOPE", ex + dx * 26 - 26, ey + dy * 26, 0.95, { align: "r" });
    }
  }

  /* ── Core callout ── */
  const ca = smooth(seg(b, 0.3, 0.42)) * (f.compact ? 0 : 1);
  if (ca > 0) {
    view.pt(-0.17, 0.12 + bob, 0.055, P);
    const ex = P[0] - 34;
    const ey = P[1] - 46;
    p.open(false);
    p.mv(P[0], P[1]);
    p.ln(ex, ey);
    p.ln(ex - 18, ey);
    p.stroke(0.45 * ca, 1, false, 0);
    p.dot(P[0], P[1], 1.8, ca, true);
    p.label("KEYED CORE", ex - 24, ey, ca, { align: "r", hot: true });
  }

  /* ── Threat vectors ── */
  const threatA = smooth(seg(b, 0.86, 1)) * (1 - smooth(leave) * 0.6);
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
            const rad = ring === 0 ? 0.05 + 0.34 * easeOut(q) : 0.03 + 0.19 * easeOut(q);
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
          p.bloom(P[0], P[1], 40 * (1 - q * 0.4), 0.9 * (1 - q) * threatA);
          if (k % 2 === 0 && !f.compact) {
            p.label("DEFLECTED", P[0] + 16, P[1] - 16, (1 - q) * 0.9 * threatA, { hot: true, size: 9 });
          }
        }
      }
    }
  }

  /* ── X-ray: the drawing's own construction ── */
  if (f.xray) drawXrayBox(f, 1.1);

  /* ── Figure block ── */
  figure(f, "FIG. 01", "SECURE BY DESIGN", seg(b, 0, 0.1));
}
