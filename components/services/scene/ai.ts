import { drawXrayBox, easeOut, figure, hash, lerp, seg, smooth, tmp3, View, type Frame } from "./engine";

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
/** Compact layouts: the fitted range, in units of the scale at the origin. */
const Y_TOP = 0.92;
const Y_BOT = -1.16;
const BARS = 7;
const FIG_NUM = "FIG. 02";
const FIG_NAME = "BUILT WITH INTENT";

/** The camera at rest: fully built, pointer centred. */
const REST_YAW = -0.5;
const REST_PITCH = 0.2;
const REST_DIST = 6.6;

/**
 * The assembly's extents at rest, projected once with a scale of 1 at the
 * origin. The frame is fitted from these, so it never rescales while it
 * builds or while the pointer steers the camera, and it holds at any
 * viewport: the gate (the tallest, nearest thing, standing at the right)
 * stays clear of the figure block in the top-right corner, and the input
 * layer clear of the canvas's feathered left edge.
 */
const REST = (() => {
  const v = new View();
  v.set(REST_YAW, REST_PITCH, REST_DIST, REST_DIST, 0, 0);
  const q = new Float32Array(3);
  const L0 = LAYERS[0];
  const h0 = ((L0.n - 1) / 2) * SP + 0.16;
  let left = Infinity;
  for (const y of [h0, -h0]) for (const z of [h0, -h0]) left = Math.min(left, v.pt(L0.x, y, z, q)[0]);
  // The L0 label hangs centred over the input layer's top-front corner.
  left = Math.min(left, v.pt(L0.x, h0, h0, q)[0]);
  let top = Infinity;
  for (const L of LAYERS) {
    const h = ((L.n - 1) / 2) * SP + 0.16;
    top = Math.min(top, v.pt(L.x, h, h, q)[1], v.pt(L.x, h, -h, q)[1]);
  }
  const gate = v.pt(GATE_X, GATE_H, -GATE_H, q);
  const gateX = gate[0];
  top = Math.min(top, gate[1]);
  const bottom = v.pt(GATE_X, -GATE_H, GATE_H, q)[1];
  const out = v.pt(OUT_X, 0, 0, q)[0];
  return { left, top, bottom, gateX, out };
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

/** The gate's outline as a closed loop of (y, z) signs. */
const GATE_LOOP = [1, -1, 1, 1, -1, 1, -1, -1, 1, -1];
/** Writes the gate's outline, scaled by `s` in its own plane, into W. */
function gateFrame(s: number): void {
  const h = GATE_H * s;
  for (let i = 0; i < 5; i++) {
    W[i * 3] = GATE_X;
    W[i * 3 + 1] = GATE_LOOP[i * 2] * h;
    W[i * 3 + 2] = GATE_LOOP[i * 2 + 1] * h;
  }
}

/* ─── Pulses: stateless functions of time ─── */

const PULSE_EVERY = 0.19;
const HOP = 0.3;
const PULSE_HOPS = 4; // input → retrieval → model → evaluation → gate

function pulsePath(k: number, path: number[]): boolean {
  path.length = 0;
  let node = FIRST[0] + Math.floor(hash(k * 1.31) * 9);
  path.push(node);
  for (let h = 1; h < LAYERS.length; h++) {
    const e = OUT_EDGES[node];
    node = e[Math.floor(hash(k * 2.7 + h * 11.3) * e.length)];
    path.push(node);
  }
  return hash(k * 5.77) < 0.74; // passes the gate
}
const PATH: number[] = [];

export function drawAI(f: Frame): void {
  const { p, view, t, b, leave } = f;

  let k0: number;
  let vx: number;
  let vy: number;
  if (!f.side) {
    k0 = Math.min((f.bottom - f.top) / (Y_TOP - Y_BOT), f.wide / 3.7);
    vx = f.cx - 0.14 * k0;
    vy = (f.top + f.bottom) / 2 + ((Y_TOP + Y_BOT) / 2) * k0;
  } else {
    // Solved from the rest extents. The nodes and labels must stay legible,
    // so they fit above the title's rule; only the gate's foot dips past it.
    const xMin = f.cx - f.wide / 2 + 22 + (f.compact ? 0 : p.measure("L0 · INPUT") / 2);
    const figLeft = f.edge - Math.max(p.measure(FIG_NAME), p.measure(FIG_NUM), 112) - 20;
    const xMax = f.edge - (f.compact ? 26 : p.measure("OUTPUT") / 2 + 6);
    const yMin = f.top + 40;
    const yMax = f.bottom + 24;
    k0 = Math.min(
      (figLeft - xMin) / (REST.gateX - REST.left),
      (xMax - xMin) / (REST.out - REST.left),
      (yMax - yMin) / (REST.bottom - REST.top),
    );
    const lo = xMin - REST.left * k0;
    const hi = Math.min(figLeft - REST.gateX * k0, xMax - REST.out * k0);
    vx = (lo + hi) / 2;
    vy = (yMin - REST.top * k0 + yMax - REST.bottom * k0) / 2;
  }
  // A long lens: the layers read as parallel plates, not a corridor.
  const dist = lerp(7.8, REST_DIST, smooth(b)) - 1.8 * smooth(leave);
  // Negative yaw brings the flow toward the viewer: the input recedes on the
  // left, the guardrail stands nearest.
  const yaw = REST_YAW - 0.06 * Math.sin(t * 0.19) - 0.2 * (1 - smooth(seg(b, 0.1, 0.9))) + f.px * 0.18;
  const pitch = REST_PITCH + 0.03 * Math.sin(t * 0.23) + f.py * 0.08;
  view.set(yaw, pitch, dist, k0 * REST_DIST, vx, vy);
  view.radius = 1.4;

  /* ── Flow axis along the floor ── */
  const axT = easeOut(seg(b, 0.0, 0.16));
  if (axT > 0) {
    const x0 = LAYERS[0].x - 0.2;
    const x1 = lerp(x0, GATE_X + 0.1, axT);
    view.pt(x0, FLOOR, 0, P);
    view.pt(x1, FLOOR, 0, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.5, 1, false, 0.5);
    if (axT < 1) p.head(Q[0], Q[1], 0.9);
    else {
      // Arrowhead, then a tick under each layer and the gate.
      view.pt(x1 - 0.08, FLOOR, -0.07, P);
      p.line(P[0], P[1], Q[0], Q[1], 0.6, 1, false, 0);
      view.pt(x1 - 0.08, FLOOR, 0.07, P);
      p.line(P[0], P[1], Q[0], Q[1], 0.6, 1, false, 0);
      p.open(false);
      for (const x of [LAYERS[0].x, LAYERS[1].x, LAYERS[2].x, LAYERS[3].x, GATE_X]) {
        view.pt(x, FLOOR, 0, P);
        p.mv(P[0], P[1] - 4);
        p.ln(P[0], P[1] + 4);
      }
      p.stroke(0.6, 1, false, 0);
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
    const h = ((L.n - 1) / 2) * SP + 0.16;
    const corners = [
      [h, h],
      [-h, h],
      [-h, -h],
      [h, -h],
      [h, h],
    ];
    corners.forEach(([y, z], i) => {
      W[i * 3] = L.x;
      W[i * 3 + 1] = y;
      W[i * 3 + 2] = z;
    });
    view.project(W, 5, S);
    if (p.poly(S, 5, ft, 0.32, 1, false, 0.4, TIP)) p.head(TIP[0], TIP[1], 0.85);
  }

  /* ── Nodes and edges ── */
  for (let i = 0; i < N; i++) {
    WN[i * 3] = NX[i];
    WN[i * 3 + 1] = NY[i];
    WN[i * 3 + 2] = NZ[i];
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
  p.stroke(0.15, 1, false, 0.35);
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
  for (let i = 0; i < N; i++) {
    const frameDone = seg(b, 0.06 + NL[i] * 0.03, 0.14 + NL[i] * 0.03);
    if (frameDone <= 0) continue;
    const x = SN[i * 3];
    const y = SN[i * 3 + 1];
    const ds = view.focal / (view.dist - SN[i * 3 + 2]) / (view.focal / view.dist);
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

  // Layer names go on after the nodes, so no node sits on top of one.
  if (!f.compact) {
    for (let li = 0; li < LAYERS.length; li++) {
      const la = smooth(seg(b, LIGHT[FIRST[li]] - 0.02, LIGHT[FIRST[li]] + 0.08));
      if (la <= 0) continue;
      const L = LAYERS[li];
      const h = ((L.n - 1) / 2) * SP + 0.16;
      view.pt(L.x, h, h, P);
      p.label(`L${li} · ${L.label}`, P[0], P[1] - 14, la * 0.9, { align: "c" });
    }
  }

  /* ── Hover: the node under the pointer traces its path to the output ── */
  if (b >= 0.92 && f.mx === f.mx) {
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
      view.pt(GATE_X, NY[node], NZ[node], P);
      TRACE[m++] = P[0];
      TRACE[m++] = P[1];
      view.pt(OUT_X, 0, 0, P);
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
  // Completion: the guardrail arms. A charge runs across its bars, one after
  // another, and the frame flares: the beat the shield's shockwave plays at
  // the end of its build, kept inside the gate.
  const arm = seg(b, 0.84, 0.99);
  if (arm > 0 && arm < 1) {
    const a = Math.sin(arm * Math.PI);
    const sp = arm * 1.5 - 0.25;
    for (let i = 0; i < BARS; i++) {
      const k = 1 - Math.abs(sp - i / (BARS - 1)) / 0.24;
      if (k <= 0) continue;
      const z = lerp(-GATE_H, GATE_H, (i + 1) / (BARS + 1));
      view.pt(GATE_X, GATE_H * 0.94, z, P);
      view.pt(GATE_X, -GATE_H * 0.94, z, Q);
      p.line(P[0], P[1], Q[0], Q[1], 0.95 * k, 1.5, true, 1.3);
    }
    gateFrame(1);
    view.project(W, 5, S);
    p.poly(S, 5, 1, 0.65 * a, 2, true, 1.4);
    view.pt(GATE_X, 0, 0, P);
    p.bloom(P[0], P[1], view.scale() * 0.7, 0.32 * a);
  }
  const bars = seg(b, 0.78, 0.92);
  if (bars > 0) {
    p.open(true);
    for (let i = 0; i < BARS; i++) {
      const z = lerp(-GATE_H, GATE_H, (i + 1) / (BARS + 1));
      const bt = easeOut(seg(bars, i * 0.07, 0.55 + i * 0.07));
      if (bt <= 0) continue;
      view.pt(GATE_X, GATE_H * 0.94, z, P);
      view.pt(GATE_X, lerp(GATE_H * 0.94, -GATE_H * 0.94, bt), z, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    p.stroke(0.55, 1, false, 0.6);
  }
  const gl = smooth(seg(b, 0.8, 0.92)) * (f.compact ? 0 : 1);
  if (gl > 0) {
    view.pt(GATE_X, GATE_H, 0, P);
    p.line(P[0], P[1] - 4, P[0], P[1] - 22, 0.5 * gl, 1, false, 0);
    p.label("GUARDRAIL", P[0], P[1] - 32, gl, { hot: true, align: "c" });
    // The tray that filtered data falls into.
    view.pt(GATE_X - 0.2, FLOOR + 0.06, 0, P);
    view.pt(GATE_X + 0.2, FLOOR + 0.06, 0, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.5 * gl, 1, false, 0.4);
    p.label("HELD", Q[0] + 8, Q[1] - 12, gl * 0.8);
  }

  /* ── Output ── */
  const ot = seg(b, 0.86, 0.95);
  if (ot > 0) {
    view.pt(GATE_X, 0, 0, P);
    view.pt(lerp(GATE_X, OUT_X, ot), 0, 0, Q);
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
  const flowA = smooth(seg(b, 0.86, 1)) * (1 - smooth(leave) * 0.5);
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

  if (f.xray) drawXrayBox(f, 1.55, 0.8, 0.8, 0.22);
  figure(f, FIG_NUM, FIG_NAME, seg(b, 0, 0.1));
}
