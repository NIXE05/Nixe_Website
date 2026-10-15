import {
  drawXrayBox,
  easeOut,
  figure,
  hash,
  lerp,
  restExtents,
  seg,
  smooth,
  tmp3,
  type Frame,
  type Painter,
  type View,
} from "./engine";

/**
 * 02 · AI consulting. A layered network, lit node by node as you scroll, with
 * data flowing through it to a guardrail gate that lets most of it through
 * and holds the rest. The layer names come from the panel's own copy:
 * retrieval, evaluation, guardrails.
 *
 * Build order (b 0 → 1):
 *   0.00  the flow axis and the four layer planes are drafted
 *   0.12  nodes light layer by layer; each edge draws in as its target lights
 *   0.70  the gate: its frame, then its bars drop in
 *   0.84  the gate arms: a charge runs across its bars and the frame flares
 *   0.86  the output, and data starts to flow
 *
 * A tap drops a query on the nearest input node: you watch it hop through
 * retrieval, the model and evaluation, then pass the guardrail or be held.
 * Leaving, the layers draw apart along the flow and the gate comes forward.
 */

const SP = 0.34;
const LAYERS = [
  { x: -1.3, n: 3, label: "INPUT" },
  { x: -0.65, n: 4, label: "RETRIEVAL" },
  { x: 0.0, n: 4, label: "MODEL" },
  { x: 0.62, n: 3, label: "EVALUATION" },
] as const;
const GATE_X = 1.2;
const GATE_H = 0.74;
const OUT_X = 1.74;
/** Floor line and the tray under the gate. */
const FLOOR = -0.94;
const BARS = 7;
const FIG_NUM = "FIG. 02";
const FIG_NAME = "BUILT WITH INTENT";

/** The camera at rest: fully built, pointer centred. The hold orbits ±0.2
 *  rad about REST_YAW. */
const REST_YAW = -0.5;
const REST_PITCH = 0.2;
const REST_DIST = 6.6;
const ORBIT = 0.4;

/**
 * The assembly's extents over the whole hold orbit, projected once with a
 * scale of 1 at the origin. The frame is fitted from these, so it never
 * rescales while it builds, orbits or follows the pointer.
 */
const REST = (() => {
  const pts: number[] = [];
  for (const L of LAYERS) {
    const h = ((L.n - 1) / 2) * SP + 0.16;
    for (const y of [h, -h]) for (const z of [h, -h]) pts.push(L.x, y, z);
  }
  for (const y of [GATE_H, -GATE_H]) for (const z of [GATE_H, -GATE_H]) pts.push(GATE_X, y, z);
  pts.push(OUT_X, 0, 0);
  const yaws = [REST_YAW - ORBIT / 2, REST_YAW, REST_YAW + ORBIT / 2];
  const all = restExtents(yaws, REST_PITCH, REST_DIST, pts);
  // The gate's top-right corner: the one thing that can run into the
  // figure block in the plate's top-right corner.
  const gate = restExtents(yaws, REST_PITCH, REST_DIST, [GATE_X, GATE_H, GATE_H, GATE_X, GATE_H, -GATE_H]);
  return { all, gateR: gate.r, gateT: gate.t };
})();

/* Nodes, flattened. */
const NX: number[] = [];
const NY: number[] = [];
const NZ: number[] = [];
const NL: number[] = [];
const LIGHT: number[] = [];
const FIRST: number[] = [];
LAYERS.forEach((L, li) => {
  FIRST.push(NX.length);
  for (let i = 0; i < L.n; i++) {
    for (let j = 0; j < L.n; j++) {
      NX.push(L.x);
      NY.push((i - (L.n - 1) / 2) * SP);
      NZ.push((j - (L.n - 1) / 2) * SP);
      NL.push(li);
    }
  }
});
const N = NX.length;
{
  // Layer by layer; inside a layer, a shuffled order so it reads as
  // activation rather than a raster.
  let order = 0;
  LAYERS.forEach((L, li) => {
    const ids = Array.from({ length: L.n * L.n }, (_, i) => FIRST[li] + i);
    ids.sort((a, b) => hash(a * 3.1) - hash(b * 3.1));
    for (const id of ids) {
      LIGHT[id] = 0.12 + 0.56 * (order / (N - 1));
      order++;
    }
  });
}
/** Each node's scatter direction when the panel leaves. */
const SCAT = Array.from({ length: N }, (_, i) => 0.5 + hash(i * 4.7));

/** Each node feeds its three nearest nodes in the next layer. */
const OUT_EDGES: number[][] = [];
for (let a = 0; a < N; a++) {
  const li = NL[a];
  if (li >= LAYERS.length - 1) {
    OUT_EDGES.push([]);
    continue;
  }
  const n1 = LAYERS[li].n;
  const n2 = LAYERS[li + 1].n;
  const local = a - FIRST[li];
  const ai = Math.floor(local / n1) * ((n2 - 1) / (n1 - 1));
  const aj = (local % n1) * ((n2 - 1) / (n1 - 1));
  const cands: [number, number][] = [];
  for (let c = 0; c < n2 * n2; c++) {
    const ci = Math.floor(c / n2);
    const cj = c % n2;
    cands.push([(ci - ai) ** 2 + (cj - aj) ** 2 + hash(a * 7 + c) * 0.01, FIRST[li + 1] + c]);
  }
  cands.sort((x, y) => x[0] - y[0]);
  OUT_EDGES.push(cands.slice(0, 3).map((x) => x[1]));
}

/* Scratch. */
const W = new Float32Array(64 * 3);
const S = new Float32Array(64 * 3);
const SN = new Float32Array(N * 3);
const WN = new Float32Array(N * 3);
const P = tmp3();
const Q = tmp3();
const TIP = tmp3();
const TRACE = new Float32Array(32);
/** Placed layer labels: x0, y, x1 per label. */
const BOXES = new Float32Array(16);

/* Per-frame layout of the assembly as it comes apart on leaving. */
let SX = 1; // along the flow
let SPR = 1; // nodes away from the flow axis
let GZ = 0; // the gate's advance toward the viewer
const gx = () => GATE_X * SX;

/** The gate's outline as a closed loop of (y, z) signs. */
const GATE_LOOP = [1, -1, 1, 1, -1, 1, -1, -1, 1, -1];
/** Writes the gate's outline, scaled by `s` in its own plane, into W. */
function gateFrame(s: number): void {
  const h = GATE_H * s;
  for (let i = 0; i < 5; i++) {
    W[i * 3] = gx();
    W[i * 3 + 1] = GATE_LOOP[i * 2] * h;
    W[i * 3 + 2] = GATE_LOOP[i * 2 + 1] * h + GZ;
  }
}

/** The guardrail arming: a charge runs across its bars, one after another,
 *  and the frame flares. `arm` runs 0 → 1. */
function armGate(p: Painter, view: View, arm: number): void {
  if (arm <= 0 || arm >= 1) return;
  const a = Math.sin(arm * Math.PI);
  const sp = arm * 1.5 - 0.25;
  for (let i = 0; i < BARS; i++) {
    const k = 1 - Math.abs(sp - i / (BARS - 1)) / 0.24;
    if (k <= 0) continue;
    const z = lerp(-GATE_H, GATE_H, (i + 1) / (BARS + 1)) + GZ;
    view.pt(gx(), GATE_H * 0.94, z, P);
    view.pt(gx(), -GATE_H * 0.94, z, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.95 * k, 1.5, true, 1.3);
  }
  gateFrame(1);
  view.project(W, 5, S);
  p.poly(S, 5, 1, 0.65 * a, 2, true, 1.4);
  view.pt(gx(), 0, GZ, P);
  p.bloom(P[0], P[1], view.scale() * 0.7, 0.32 * a);
}

/* ─── Pulses: stateless functions of time ─── */

const PULSE_EVERY = 0.19;
const HOP = 0.3;
const PULSE_HOPS = 4; // input → retrieval → model → evaluation → gate

function pulsePath(k: number, path: number[], start = -1): boolean {
  path.length = 0;
  let node = start >= 0 ? start : FIRST[0] + Math.floor(hash(k * 1.31) * 9);
  path.push(node);
  for (let h = 1; h < LAYERS.length; h++) {
    const e = OUT_EDGES[node];
    node = e[Math.floor(hash(k * 2.7 + h * 11.3) * e.length)];
    path.push(node);
  }
  return hash(k * 5.77) < 0.74; // passes the gate
}
const PATH: number[] = [];
const QPATH: number[] = [];

/** A tapped query: one hop per QHOP, then the gate, then out or held. */
const QHOP = 0.34;
const Q_GATE = QHOP * PULSE_HOPS;
const Q_LIFE = Q_GATE + 1.0;

/** World position of node i, as laid out this frame. */
function nodeX(i: number) {
  return NX[i] * SX;
}
function nodeY(i: number) {
  return NY[i] * (1 + (SPR - 1) * SCAT[i]);
}
function nodeZ(i: number) {
  return NZ[i] * (1 + (SPR - 1) * SCAT[(i * 7) % N]);
}

export function drawAI(f: Frame): void {
  const { p, view, t, b, leave } = f;
  const lv = smooth(leave);
  SX = 1 + 1.1 * lv;
  SPR = 1 + 0.9 * lv;
  GZ = 1.1 * lv;

  /* ── Framing: solved from the extents over the whole orbit. The nodes and
        their labels sit above the giant title's rule; the planes' feet and
        the gate's foot run on behind the word. ── */
  const E = REST.all;
  const xMin = f.x0 + (f.compact ? 4 : p.measure("L0 · INPUT") / 2 + 4);
  const xMax = f.edge - (f.compact ? 14 : p.measure("OUTPUT") / 2 + 8);
  const yMin = f.y0 + (f.compact ? 8 : 30);
  const yMax = f.y1;
  let k0 = Math.min((xMax - xMin) / (E.r - E.l), (yMax - yMin) / (E.b - E.t));
  let yTop = yMin;
  let gateCap = Infinity;
  if (f.side && !f.compact) {
    // Keep the gate out of the figure block in the top-right corner: either
    // below it or to its left, whichever leaves the assembly bigger.
    const figLeft = f.edge - Math.max(p.measure(FIG_NAME), p.measure(FIG_NUM), 112) - 18;
    const figBot = f.top + 70;
    const vx0 = (xMin - E.l * k0 + xMax - E.r * k0) / 2;
    const vy0 = (yMin - E.t * k0 + yMax - E.b * k0) / 2;
    if (vx0 + REST.gateR * k0 > figLeft && vy0 + REST.gateT * k0 < figBot) {
      const kBelow = Math.min((xMax - xMin) / (E.r - E.l), (yMax - figBot) / (E.b - REST.gateT));
      const kLeft = Math.min(k0, (figLeft - xMin) / (REST.gateR - E.l));
      if (kBelow >= kLeft) {
        k0 = kBelow;
        yTop = figBot - (REST.gateT - E.t) * k0;
      } else {
        k0 = kLeft;
        gateCap = figLeft;
      }
    }
  }
  const xLo = xMin - E.l * k0;
  const xHi = Math.min(xMax - E.r * k0, gateCap - REST.gateR * k0);
  const vx = xHi > xLo ? (xLo + xHi) / 2 : xLo;
  const yLo = yTop - E.t * k0;
  const yHi = yMax - E.b * k0;
  const vy = yHi > yLo ? (yLo + yHi) / 2 : yLo;

  // A long lens: the layers read as parallel plates, not a corridor. It
  // starts close, so the build arrives big and pulls back into frame.
  const dist = lerp(REST_DIST * 0.5, REST_DIST, smooth(seg(b, 0.02, 0.92))) - 2.4 * lv;
  // Negative yaw brings the flow toward the viewer: the input recedes on the
  // left, the guardrail stands nearest.
  const yaw =
    REST_YAW +
    ORBIT * (f.hold - 0.5) -
    0.06 * Math.sin(t * 0.19) -
    0.3 * (1 - smooth(seg(b, 0.1, 0.9))) +
    f.px * 0.2;
  const pitch = REST_PITCH - 0.1 * (f.hold - 0.5) + 0.03 * Math.sin(t * 0.23) + f.py * 0.08;
  view.set(yaw, pitch, dist, k0 * REST_DIST, vx, vy);
  view.radius = 1.4;

  /* ── Flow axis along the floor ── */
  const axT = easeOut(seg(b, 0.0, 0.16));
  if (axT > 0) {
    const x0 = (LAYERS[0].x - 0.2) * SX;
    const x1 = lerp(x0, gx() + 0.1, axT);
    view.pt(x0, FLOOR, 0, P);
    view.pt(x1, FLOOR, 0, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.5 * (1 - lv), 1, false, 0.5);
    if (axT < 1) p.head(Q[0], Q[1], 0.9);
    else if (lv < 1) {
      // Arrowhead, then a tick under each layer and the gate.
      view.pt(x1 - 0.08, FLOOR, -0.07, P);
      p.line(P[0], P[1], Q[0], Q[1], 0.6, 1, false, 0);
      view.pt(x1 - 0.08, FLOOR, 0.07, P);
      p.line(P[0], P[1], Q[0], Q[1], 0.6, 1, false, 0);
      p.open(false);
      for (const x of [LAYERS[0].x, LAYERS[1].x, LAYERS[2].x, LAYERS[3].x, GATE_X]) {
        view.pt(x * SX, FLOOR, 0, P);
        p.mv(P[0], P[1] - 4);
        p.ln(P[0], P[1] + 4);
      }
      p.stroke(0.6 * (1 - lv), 1, false, 0);
    }
    if (!f.compact) {
      view.pt(x0, FLOOR, 0, P);
      p.label("DATA FLOW", P[0], P[1] + 14, axT * 0.85);
    }
  }

  /* ── Layer planes ── */
  for (let li = 0; li < LAYERS.length; li++) {
    const L = LAYERS[li];
    const ft = seg(b, 0.02 + li * 0.03, 0.12 + li * 0.03);
    if (ft <= 0) continue;
    const h = (((L.n - 1) / 2) * SP + 0.16) * SPR;
    const corners = [
      [h, h],
      [-h, h],
      [-h, -h],
      [h, -h],
      [h, h],
    ];
    corners.forEach(([y, z], i) => {
      W[i * 3] = L.x * SX;
      W[i * 3 + 1] = y;
      W[i * 3 + 2] = z;
    });
    view.project(W, 5, S);
    if (p.poly(S, 5, ft, 0.32, 1, false, 0.4, TIP)) p.head(TIP[0], TIP[1], 0.85);
  }

  /* ── Nodes and edges ── */
  for (let i = 0; i < N; i++) {
    WN[i * 3] = nodeX(i);
    WN[i * 3 + 1] = nodeY(i);
    WN[i * 3 + 2] = nodeZ(i);
  }
  view.project(WN, N, SN);

  // Edges whose target has lit are batched into one stroke; ones still being
  // drawn get their own, with a plotter head.
  p.open(true);
  for (let a = 0; a < N; a++) {
    for (const c of OUT_EDGES[a]) {
      if (b >= LIGHT[c]) {
        p.mv(SN[a * 3], SN[a * 3 + 1]);
        p.ln(SN[c * 3], SN[c * 3 + 1]);
      }
    }
  }
  p.stroke(0.15 * (1 - lv * 0.6), 1, false, 0.35);
  for (let a = 0; a < N; a++) {
    for (const c of OUT_EDGES[a]) {
      const et = seg(b, LIGHT[c] - 0.045, LIGHT[c]);
      if (et <= 0 || et >= 1) continue;
      const x = lerp(SN[a * 3], SN[c * 3], et);
      const y = lerp(SN[a * 3 + 1], SN[c * 3 + 1], et);
      p.line(SN[a * 3], SN[a * 3 + 1], x, y, 0.6, 1, true, 0.8);
      p.head(x, y, 0.7);
    }
  }
  const focal0 = view.focal / view.dist;
  for (let i = 0; i < N; i++) {
    const frameDone = seg(b, 0.06 + NL[i] * 0.03, 0.14 + NL[i] * 0.03);
    if (frameDone <= 0) continue;
    const x = SN[i * 3];
    const y = SN[i * 3 + 1];
    const ds = Math.min(3, view.focal / Math.max(0.3, view.dist - SN[i * 3 + 2]) / focal0);
    const cue = view.cue(SN[i * 3 + 2]);
    const lit = seg(b, LIGHT[i], LIGHT[i] + 0.05);
    if (lit <= 0) {
      p.circle(x, y, 3.6 * ds, 0.4 * frameDone * cue, 1, false, 0);
    } else {
      p.dot(x, y, 2.5 * ds, (0.55 + 0.45 * lit) * cue, true);
      if (lit < 1) p.circle(x, y, (4 + 14 * easeOut(lit)) * ds, (1 - lit) * 0.9, 1, true, 1);
      else p.circle(x, y, 5.2 * ds, 0.32 * cue, 1, false, 0);
    }
  }

  /* ── Hover: the node under the pointer traces its path to the output ── */
  if (b >= 0.92 && lv < 0.05 && f.mx === f.mx) {
    let best = -1;
    let bd = 36 * 36;
    for (let i = 0; i < N; i++) {
      const dx = SN[i * 3] - f.mx;
      const dy = SN[i * 3 + 1] - f.my;
      const dd = dx * dx + dy * dy;
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    }
    if (best >= 0) {
      let m = 0;
      let node = best;
      TRACE[m++] = SN[node * 3];
      TRACE[m++] = SN[node * 3 + 1];
      while (NL[node] < LAYERS.length - 1) {
        node = OUT_EDGES[node][0];
        TRACE[m++] = SN[node * 3];
        TRACE[m++] = SN[node * 3 + 1];
      }
      view.pt(gx(), NY[node], NZ[node] + GZ, P);
      TRACE[m++] = P[0];
      TRACE[m++] = P[1];
      view.pt(OUT_X * SX, 0, 0, P);
      TRACE[m++] = P[0];
      TRACE[m++] = P[1];
      p.open();
      p.mv(TRACE[0], TRACE[1]);
      for (let i = 2; i < m; i += 2) p.ln(TRACE[i], TRACE[i + 1]);
      p.stroke(0.8, 1.5, true, 1.1);
      // A packet runs the trace.
      const n = m / 2 - 1;
      const q = ((t / 1.3) % 1) * n;
      const k = Math.min(n - 1, Math.floor(q));
      const r = q - k;
      const px = lerp(TRACE[k * 2], TRACE[k * 2 + 2], r);
      const py = lerp(TRACE[k * 2 + 1], TRACE[k * 2 + 3], r);
      p.dot(px, py, 3, 1, true);
      p.bloom(px, py, 22, 0.7);
      p.circle(SN[best * 3], SN[best * 3 + 1], 11 + Math.sin(t * 4) * 1.5, 0.9, 1.2, true, 1);
      if (!f.compact) {
        p.label(`L${NL[best]} · TRACE`, SN[best * 3] + 18, SN[best * 3 + 1] - 16, 0.9, { hot: true, size: 9 });
      }
    }
  }

  /* ── The gate ── */
  const gf = seg(b, 0.7, 0.84);
  if (gf > 0) {
    gateFrame(1);
    view.project(W, 5, S);
    if (p.poly(S, 5, gf, 0.95, 1.4, true, 1, TIP)) p.head(TIP[0], TIP[1]);
    // Inner frame, a hair inside, for thickness.
    gateFrame(0.94);
    view.project(W, 5, S);
    p.poly(S, 5, gf, 0.35, 1, false, 0.4);
  }
  // Completion: the guardrail arms, the beat the shield's shockwave plays at
  // the end of its build, kept inside the gate.
  armGate(p, view, seg(b, 0.84, 0.99) * (b < 0.99 ? 1 : 0));
  const bars = seg(b, 0.78, 0.92);
  if (bars > 0) {
    p.open(true);
    for (let i = 0; i < BARS; i++) {
      const z = lerp(-GATE_H, GATE_H, (i + 1) / (BARS + 1)) + GZ;
      const bt = easeOut(seg(bars, i * 0.07, 0.55 + i * 0.07));
      if (bt <= 0) continue;
      view.pt(gx(), GATE_H * 0.94, z, P);
      view.pt(gx(), lerp(GATE_H * 0.94, -GATE_H * 0.94, bt), z, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    p.stroke(0.55, 1, false, 0.6);
  }
  const gl = smooth(seg(b, 0.8, 0.92)) * (f.compact ? 0 : 1);
  if (gl > 0) {
    view.pt(gx(), GATE_H, GZ, P);
    p.line(P[0], P[1] - 4, P[0], P[1] - 22, 0.5 * gl, 1, false, 0);
    p.label("GUARDRAIL", P[0], P[1] - 32, gl, { hot: true, align: "c" });
    // The tray that filtered data falls into.
    view.pt(gx() - 0.2, FLOOR + 0.06, GZ, P);
    view.pt(gx() + 0.2, FLOOR + 0.06, GZ, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.5 * gl, 1, false, 0.4);
    p.label("HELD", Q[0] + 8, Q[1] - 12, gl * 0.8);
  }

  /* ── Output ── */
  const ot = seg(b, 0.86, 0.95);
  if (ot > 0) {
    view.pt(gx(), 0, GZ, P);
    view.pt(lerp(gx(), OUT_X * SX, ot), 0, GZ * 0.5, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.6, 1.2, true, 0.8);
    if (ot < 1) p.head(Q[0], Q[1]);
    else {
      p.dot(Q[0], Q[1], 4, 1, true);
      p.circle(Q[0], Q[1], 10 + Math.sin(t * 2.2) * 1.5, 0.6, 1, true, 1);
      p.bloom(Q[0], Q[1], 46, 0.5);
      if (!f.compact) p.label("OUTPUT", Q[0], Q[1] - 24, 0.95, { hot: true, align: "c" });
    }
  }

  /* ── Data flow ── */
  const flowA = smooth(seg(b, 0.86, 1)) * (1 - lv);
  if (flowA > 0.01) {
    const life = PULSE_HOPS * HOP + 0.75;
    const kNow = Math.floor(t / PULSE_EVERY);
    for (let k = kNow - Math.ceil(life / PULSE_EVERY); k <= kNow; k++) {
      const age = t - k * PULSE_EVERY;
      if (age < 0 || age > life) continue;
      const passes = pulsePath(k, PATH);
      const hop = Math.floor(age / HOP);
      const u = age / HOP - hop;
      let x: number, y: number, z: number;
      let px: number, py: number, pz: number;
      let hot = true;
      let a = flowA;
      const last = PATH[PATH.length - 1];
      if (hop < PULSE_HOPS - 1) {
        const from = PATH[hop];
        const to = PATH[hop + 1];
        x = lerp(NX[from], NX[to], u);
        y = lerp(NY[from], NY[to], u);
        z = lerp(NZ[from], NZ[to], u);
        const u0 = Math.max(0, u - 0.28);
        px = lerp(NX[from], NX[to], u0);
        py = lerp(NY[from], NY[to], u0);
        pz = lerp(NZ[from], NZ[to], u0);
        if (u < 0.22) {
          view.pt(NX[from], NY[from], NZ[from], P);
          p.circle(P[0], P[1], 6 + 10 * u, (1 - u / 0.22) * 0.55 * flowA, 1, true, 0.6);
        }
      } else if (hop === PULSE_HOPS - 1) {
        // Evaluation → the gate port in line with it.
        x = lerp(NX[last], GATE_X, u);
        y = NY[last];
        z = NZ[last];
        px = lerp(NX[last], GATE_X, Math.max(0, u - 0.28));
        py = y;
        pz = z;
      } else {
        const q = (age - PULSE_HOPS * HOP) / 0.75;
        if (passes) {
          // Through the gate and on to the output.
          x = lerp(GATE_X, OUT_X, Math.min(1, q * 1.6));
          y = lerp(NY[last], 0, Math.min(1, q * 1.6));
          z = lerp(NZ[last], 0, Math.min(1, q * 1.6));
          px = lerp(GATE_X, OUT_X, Math.max(0, q * 1.6 - 0.25));
          py = lerp(NY[last], 0, Math.max(0, q * 1.6 - 0.25));
          pz = lerp(NZ[last], 0, Math.max(0, q * 1.6 - 0.25));
          a *= q < 0.62 ? 1 : 1 - (q - 0.62) / 0.38;
          if (q < 0.2) {
            view.pt(GATE_X, NY[last], NZ[last], P);
            p.bloom(P[0], P[1], 22, (1 - q / 0.2) * 0.8 * flowA);
          }
        } else {
          // Held: stops at the gate, marks it, drops into the tray.
          hot = false;
          x = GATE_X - 0.03;
          y = lerp(NY[last], FLOOR + 0.1, easeOut(Math.min(1, q * 1.3)));
          z = lerp(NZ[last], 0, Math.min(1, q * 1.3));
          px = x;
          py = y + 0.05;
          pz = z;
          a *= 1 - q;
          if (q < 0.45) {
            view.pt(GATE_X, NY[last], NZ[last], P);
            const s = 5;
            const ma = (1 - q / 0.45) * flowA;
            p.open(false);
            p.mv(P[0] - s, P[1] - s);
            p.ln(P[0] + s, P[1] + s);
            p.mv(P[0] + s, P[1] - s);
            p.ln(P[0] - s, P[1] + s);
            p.stroke(ma, 1.3, true, 0);
            p.circle(P[0], P[1], 9 + 8 * q, ma * 0.6, 1, false, 0.8);
          }
        }
      }
      view.pt(px, py, pz, P);
      view.pt(x, y, z, Q);
      p.line(P[0], P[1], Q[0], Q[1], 0.75 * a, 1.3, hot, 1);
      p.dot(Q[0], Q[1], hot ? 2.2 : 1.7, a, hot);
    }

    // The gate's scan.
    const sy = Math.sin(t * 1.25) * GATE_H * 0.9;
    view.pt(GATE_X, sy, -GATE_H * 0.94, P);
    view.pt(GATE_X, sy, GATE_H * 0.94, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.5 * flowA, 1, true, 0.9);
  }

  /* ── A tapped query: dropped on the input node nearest the tap ── */
  if (f.poke < Q_LIFE && b >= 0.9 && lv < 0.05) {
    const age = f.poke;
    let start = FIRST[0];
    if (f.pokeX === f.pokeX) {
      let bd = Infinity;
      for (let i = FIRST[0]; i < FIRST[1]; i++) {
        const dx = SN[i * 3] - f.pokeX;
        const dy = SN[i * 3 + 1] - f.pokeY;
        const dd = dx * dx + dy * dy;
        if (dd < bd) {
          bd = dd;
          start = i;
        }
      }
    }
    const seed = Math.round((f.pokeX || 0) * 7 + (f.pokeY || 0) * 13);
    const passes = pulsePath(seed, QPATH, start);
    const last = QPATH[QPATH.length - 1];
    // Each node it reaches flares as it arrives.
    for (let h = 0; h < QPATH.length; h++) {
      const at = h * QHOP;
      const q = (age - at) / 0.5;
      if (q < 0 || q > 1) continue;
      const n = QPATH[h];
      p.circle(SN[n * 3], SN[n * 3 + 1], 6 + 26 * easeOut(q), (1 - q) * 0.95, 1.3, true, 1.1);
    }
    let x: number, y: number, z: number;
    if (age < Q_GATE - QHOP) {
      const hop = Math.floor(age / QHOP);
      const u = smooth(age / QHOP - hop);
      const a = QPATH[hop];
      const c = QPATH[hop + 1];
      x = lerp(NX[a], NX[c], u);
      y = lerp(NY[a], NY[c], u);
      z = lerp(NZ[a], NZ[c], u);
    } else if (age < Q_GATE) {
      const u = smooth((age - (Q_GATE - QHOP)) / QHOP);
      x = lerp(NX[last], GATE_X, u);
      y = NY[last];
      z = NZ[last];
    } else {
      const q = (age - Q_GATE) / (Q_LIFE - Q_GATE);
      if (passes) {
        x = lerp(GATE_X, OUT_X, easeOut(Math.min(1, q * 1.4)));
        y = lerp(NY[last], 0, Math.min(1, q * 1.4));
        z = lerp(NZ[last], 0, Math.min(1, q * 1.4));
      } else {
        x = GATE_X - 0.03;
        y = lerp(NY[last], FLOOR + 0.1, easeOut(q));
        z = lerp(NZ[last], 0, q);
      }
    }
    const fade = age > Q_LIFE - 0.3 ? (Q_LIFE - age) / 0.3 : 1;
    view.pt(x, y, z, Q);
    p.dot(Q[0], Q[1], 4.2, fade, true);
    p.bloom(Q[0], Q[1], 34, 0.85 * fade);
    p.circle(Q[0], Q[1], 9, 0.7 * fade, 1.2, true, 0.8);
    if (!f.compact && age < 0.9) p.label("QUERY", Q[0] + 14, Q[1] - 14, (1 - age / 0.9) * 0.95, { hot: true, size: 9 });
    // At the gate: it arms, and the verdict is posted on it.
    armGate(p, view, seg(age, Q_GATE - 0.1, Q_GATE + 0.6));
    if (age > Q_GATE && !f.compact) {
      const va = Math.min(1, (age - Q_GATE) / 0.15) * fade;
      view.pt(GATE_X, GATE_H, 0, P);
      p.label(passes ? "PASSED" : "HELD", P[0], P[1] - 50, va, { hot: true, align: "c", size: 9 });
    }
  }

  // Layer names go on last, so nothing is drawn across one. Each hangs over
  // its plane's top edge; where two would collide (the orbit swings the
  // planes past each other) the later one steps up a line.
  if (!f.compact) {
    let n = 0;
    for (let li = 0; li < LAYERS.length; li++) {
      const la = smooth(seg(b, LIGHT[FIRST[li]] - 0.02, LIGHT[FIRST[li]] + 0.08));
      if (la <= 0) continue;
      const L = LAYERS[li];
      const h = (((L.n - 1) / 2) * SP + 0.16) * SPR;
      view.pt(L.x * SX, h, 0, P);
      const text = `L${li} · ${L.label}`;
      const w = p.measure(text);
      let x = P[0] - w / 2;
      let y = P[1] - 14;
      for (let guard = 0; guard < 4; guard++) {
        let hit = false;
        for (let j = 0; j < n; j++) {
          const o = j * 4;
          if (x < BOXES[o + 2] + 8 && x + w > BOXES[o] - 8 && Math.abs(y - BOXES[o + 1]) < 15) {
            y = BOXES[o + 1] - 16;
            hit = true;
          }
        }
        if (!hit) break;
      }
      BOXES[n * 4] = x;
      BOXES[n * 4 + 1] = y;
      BOXES[n * 4 + 2] = x + w;
      n++;
      if (y < P[1] - 20) {
        // A short leader down to the plane it names.
        p.line(P[0], P[1] - 3, P[0], y + 6, 0.35 * la, 1, false, 0);
      }
      p.label(text, x, y, la * 0.9);
    }
  }

  if (f.xray) drawXrayBox(f, 1.55, 0.8, 0.8, 0.22);
  figure(f, FIG_NUM, FIG_NAME, seg(b, 0, 0.1) * (1 - lv));
}
