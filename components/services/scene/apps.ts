import {
  drawXrayBox,
  easeInOut,
  easeOut,
  figure,
  lerp,
  polyFrom,
  roundRect,
  seg,
  smooth,
  tmp3,
  unitCircle,
  type Frame,
} from "./engine";

/**
 * 03 · Applications. An iPhone as an exploded assembly drawing: frame,
 * battery, logic board, display and glass, drafted apart along the stacking
 * axis, then brought together by the scroll into one device whose display
 * powers on. The proportions are the 9 : 19.5 the Shipped plate already
 * annotates; nothing here is a product claim.
 *
 * Build order (b 0 → 1):
 *   0.00  the stacking axis
 *   0.04  frame, battery, logic board, display, glass, drafted in turn
 *   0.50  the parts travel together; the camera comes round to face it
 *   0.86  the display powers on
 */

const PW = 0.96;
const PH = 2.08;
const PR = 0.16;
const T = 0.09;
/** The fitted range; the foot of the phone runs on behind the giant title. */
const Y_TOP = 1.2;
const Y_BOT = -0.92;

type Line = {
  pts: Float32Array;
  n: number;
  /** Build window, in b. */
  s: number;
  e: number;
  a: number;
  w: number;
  /** 0 blueprint, 1 always hot, 2 hot once the display powers on. */
  tone: 0 | 1 | 2;
  glow: number;
};

type Part = {
  name: string;
  zEx: number;
  zAs: number;
  lines: Line[];
  anchor: [number, number];
};

function rr(w: number, h: number, r: number, cx = 0, cy = 0, z = 0, per = 6): Float32Array {
  const pts = roundRect(w, h, r, per);
  for (let i = 0; i < pts.length; i += 3) {
    pts[i] += cx;
    pts[i + 1] += cy;
    pts[i + 2] += z;
  }
  return pts;
}

function circ(r: number, cx: number, cy: number, z = 0, n = 20): Float32Array {
  const c = unitCircle(n);
  for (let i = 0; i < c.length; i += 3) {
    c[i] = c[i] * r + cx;
    c[i + 1] = c[i + 1] * r + cy;
    c[i + 2] = z;
  }
  return c;
}

function L(pts: Float32Array, s: number, e: number, a: number, w = 1.1, tone: 0 | 1 | 2 = 0, glow = 0.8): Line {
  return { pts, n: pts.length / 3, s, e, a, w, tone, glow };
}

/** A small rectangle on a side wall of the frame (x fixed), in the YZ plane. */
function sideRect(x: number, y0: number, y1: number): Float32Array {
  return new Float32Array([x, y0, -0.022, x, y1, -0.022, x, y1, 0.022, x, y0, 0.022, x, y0, -0.022]);
}

const C45 = Math.cos(Math.PI / 4);

const PARTS: Part[] = [
  {
    name: "01 FRAME",
    zEx: -0.86,
    zAs: 0,
    anchor: [PW / 2 - 0.05, PH / 2 - 0.05],
    lines: [
      L(rr(PW, PH, PR, 0, 0, -T / 2, 8), 0.04, 0.15, 0.62, 1.15),
      L(rr(PW, PH, PR, 0, 0, T / 2, 8), 0.08, 0.18, 0.4, 1),
      ...[
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([sx, sy]) => {
        const x = sx * (PW / 2 - PR + PR * C45);
        const y = sy * (PH / 2 - PR + PR * C45);
        return L(new Float32Array([x, y, -T / 2, x, y, T / 2]), 0.14, 0.19, 0.5, 1);
      }),
      L(sideRect(-PW / 2 - 0.01, 0.6, 0.68), 0.15, 0.2, 0.55, 1),
      L(sideRect(-PW / 2 - 0.01, 0.42, 0.55), 0.15, 0.2, 0.55, 1),
      L(sideRect(-PW / 2 - 0.01, 0.25, 0.38), 0.16, 0.21, 0.55, 1),
      L(sideRect(PW / 2 + 0.01, 0.34, 0.56), 0.16, 0.21, 0.55, 1),
      // Camera plateau on the back, with its lenses and flash.
      L(rr(0.42, 0.42, 0.11, -0.2, 0.69, -T / 2 - 0.018), 0.15, 0.22, 0.6, 1.1),
      L(circ(0.072, -0.3, 0.79, -T / 2 - 0.02), 0.18, 0.24, 0.85, 1.1, 1),
      L(circ(0.072, -0.3, 0.59, -T / 2 - 0.02), 0.19, 0.25, 0.85, 1.1, 1),
      L(circ(0.072, -0.1, 0.69, -T / 2 - 0.02), 0.2, 0.26, 0.85, 1.1, 1),
      L(circ(0.022, -0.09, 0.84, -T / 2 - 0.02, 10), 0.21, 0.26, 0.7, 1, 1),
    ],
  },
  {
    name: "02 BATTERY",
    zEx: -0.43,
    zAs: -0.018,
    anchor: [0.35, 0.19],
    lines: [
      L(rr(0.64, 0.98, 0.06, 0.04, -0.3, 0), 0.14, 0.24, 0.72, 1.15),
      L(polyFrom([[-0.24, -0.12], [0.32, -0.12]]), 0.2, 0.26, 0.32, 1),
      L(polyFrom([[-0.24, -0.48], [0.32, -0.48]]), 0.21, 0.27, 0.32, 1),
      L(polyFrom([[0.2, 0.08], [0.28, 0.08]]), 0.22, 0.27, 0.75, 1.2, 1),
      L(polyFrom([[0.24, 0.04], [0.24, 0.12]]), 0.22, 0.27, 0.75, 1.2, 1),
      L(rr(0.16, 0.07, 0.015, -0.13, 0.225, 0), 0.22, 0.27, 0.5, 1),
    ],
  },
  {
    name: "03 LOGIC BOARD",
    zEx: 0,
    zAs: -0.004,
    anchor: [0.37, 0.88],
    lines: [
      L(rr(0.76, 0.68, 0.05, 0, 0.56, 0), 0.2, 0.3, 0.72, 1.15),
      L(rr(0.23, 0.23, 0.02, 0.1, 0.57, 0), 0.26, 0.33, 0.8, 1.1),
      L(rr(0.11, 0.11, 0.012, 0.1, 0.57, 0), 0.28, 0.34, 1, 1.3, 1, 1.2),
      L(rr(0.17, 0.1, 0.015, -0.2, 0.75, 0), 0.27, 0.33, 0.6, 1),
      L(rr(0.1, 0.08, 0.01, -0.22, 0.43, 0), 0.28, 0.34, 0.6, 1),
      L(rr(0.08, 0.08, 0.01, 0.28, 0.35, 0), 0.28, 0.34, 0.6, 1),
      L(polyFrom([[-0.11, 0.75], [-0.02, 0.75], [-0.02, 0.63]]), 0.3, 0.35, 0.5, 1, 1, 0.6),
      L(polyFrom([[0.1, 0.455], [0.1, 0.35], [0.24, 0.35]]), 0.3, 0.35, 0.5, 1, 1, 0.6),
      L(polyFrom([[-0.17, 0.43], [-0.17, 0.53], [-0.015, 0.53]]), 0.31, 0.36, 0.5, 1, 1, 0.6),
      L(polyFrom([[0.215, 0.6], [0.3, 0.6], [0.3, 0.8]]), 0.31, 0.36, 0.5, 1, 1, 0.6),
    ],
  },
  {
    name: "04 DISPLAY",
    zEx: 0.43,
    zAs: 0.028,
    anchor: [PW / 2 - 0.07, PH / 2 - 0.07],
    lines: [
      L(rr(0.9, 2.02, 0.14, 0, 0, 0, 8), 0.28, 0.38, 0.75, 1.15),
      L(rr(0.84, 1.96, 0.12, 0, 0, 0, 8), 0.32, 0.4, 0.28, 1, 0, 0.3),
      // Interface, drawn as a wireframe until the display powers on.
      L(rr(0.27, 0.075, 0.0375, 0, 0.89, 0), 0.36, 0.42, 0.8, 1.1, 2),
      L(polyFrom([[-0.36, 0.74], [-0.04, 0.74]]), 0.37, 0.42, 0.7, 2.4, 2),
      L(rr(0.76, 0.5, 0.05, 0, 0.4, 0), 0.38, 0.45, 0.6, 1.05, 2),
      L(
        polyFrom([
          [-0.32, 0.26], [-0.22, 0.3], [-0.13, 0.28], [-0.04, 0.38],
          [0.05, 0.35], [0.14, 0.47], [0.23, 0.44], [0.32, 0.56],
        ]),
        0.4, 0.47, 0.9, 1.3, 2, 1,
      ),
      L(rr(0.36, 0.36, 0.04, -0.2, -0.12, 0), 0.41, 0.47, 0.55, 1.05, 2),
      L(rr(0.36, 0.36, 0.04, 0.2, -0.12, 0), 0.42, 0.48, 0.55, 1.05, 2),
      ...[-0.44, -0.56, -0.68].map((y, i) =>
        L(polyFrom([[-0.26, y], [0.3 - i * 0.08, y]]), 0.43 + i * 0.01, 0.49 + i * 0.01, 0.45, 1, 2),
      ),
      ...[-0.44, -0.56, -0.68].map((y, i) => L(circ(0.025, -0.33, y, 0, 10), 0.43 + i * 0.01, 0.48 + i * 0.01, 0.6, 1, 2)),
      ...[-0.27, -0.09, 0.09, 0.27].map((x, i) => L(circ(0.022, x, -0.86, 0, 10), 0.45 + i * 0.008, 0.49 + i * 0.008, 0.6, 1, 2)),
      L(polyFrom([[-0.12, -0.955], [0.12, -0.955]]), 0.47, 0.5, 0.6, 1.6, 2),
    ],
  },
  {
    name: "05 GLASS",
    zEx: 0.86,
    zAs: 0.05,
    anchor: [PW / 2 - 0.04, PH / 2 - 0.04],
    lines: [
      L(rr(PW, PH, PR, 0, 0, 0, 8), 0.38, 0.5, 0.8, 1.3, 1, 0.9),
      L(rr(PW - 0.03, PH - 0.03, PR - 0.012, 0, 0, 0, 8), 0.42, 0.5, 0.22, 1, 0, 0.2),
    ],
  },
];

const AXIS_Z = 1.25;
/** Glare state: where it sits while the pointer holds it, and how firmly. */
const G = { s: 0, held: 0 };

/* Scratch. */
const W = new Float32Array(80 * 3);
const S = new Float32Array(80 * 3);
const P = tmp3();
const Q = tmp3();
const TIP = tmp3();

export function drawApps(f: Frame): void {
  const { p, view, t, b, leave } = f;

  const asm = easeInOut(seg(b, 0.5, 0.88));
  const power = seg(b, 0.86, 1);
  const k0 = Math.min(f.size / (Y_TOP - Y_BOT), f.wide / 2.4);
  const dist = lerp(5.0, 4.2, smooth(b)) - 1.2 * smooth(leave);
  const yaw = lerp(0.82, 0.36, asm) + 0.08 * Math.sin(t * 0.2) + f.px * 0.22;
  const pitch = lerp(0.3, 0.12, asm) + 0.03 * Math.sin(t * 0.27 + 2) + f.py * 0.1;
  const bob = Math.sin(t * 0.8) * 0.018 * asm;
  const cy = f.cy + ((Y_TOP + Y_BOT) / 2) * k0;
  view.set(yaw, pitch, dist, k0 * 4.2, f.cx, cy);
  view.radius = 1.1;

  /* ── Stacking axis ── */
  const axT = seg(b, 0, 0.1);
  const axA = 1 - asm * 0.85;
  if (axT > 0 && axA > 0) {
    const z1 = lerp(-AXIS_Z, AXIS_Z, axT);
    p.open(false);
    for (let z = -AXIS_Z; z < z1; z += 0.1) {
      view.pt(0, 0, z, P);
      view.pt(0, 0, Math.min(z1, z + 0.055), Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    p.stroke(0.4 * axA, 1, false, 0);
    if (axT < 1) {
      view.pt(0, 0, z1, P);
      p.head(P[0], P[1]);
    }
  }

  /* ── Parts ── */
  // Below the figure block and its plot readout.
  const slotTop = f.top + 86;
  const slotGap = Math.max(24, f.size * 0.07);
  for (let pi = 0; pi < PARTS.length; pi++) {
    const part = PARTS[pi];
    const z = lerp(part.zEx, part.zAs, asm);
    for (const line of part.lines) {
      const lt = seg(b, line.s, line.e);
      if (lt <= 0) continue;
      for (let i = 0; i < line.n; i++) {
        W[i * 3] = line.pts[i * 3];
        W[i * 3 + 1] = line.pts[i * 3 + 1] + bob;
        W[i * 3 + 2] = line.pts[i * 3 + 2] + z;
      }
      view.project(W, line.n, S);
      const hot = line.tone === 1 || (line.tone === 2 && power > 0.5);
      const a = line.tone === 2 ? lerp(line.a, Math.min(1, line.a + 0.35), power) : line.a;
      if (p.polyCued(view, S, line.n, lt, a, line.w, hot, line.n > 20 ? 4 : 1, TIP, line.glow)) {
        p.head(TIP[0], TIP[1], 0.9);
      }
    }

    // Callout: a leader from the part to its slot in the label column.
    const la = smooth(seg(b, part.lines[0].s + 0.05, part.lines[0].e + 0.05)) * (f.compact ? 0 : 1);
    if (la > 0) {
      view.pt(part.anchor[0], part.anchor[1] + bob, z, P);
      const slotY = slotTop + (PARTS.length - 1 - pi) * slotGap;
      const tw = p.measure(part.name);
      const lx = f.edge - tw;
      p.open(false);
      p.mv(P[0], P[1]);
      p.ln(lx - 30, slotY);
      p.ln(lx - 10, slotY);
      p.stroke(0.36 * la, 1, false, 0);
      p.dot(P[0], P[1], 1.8, la, true);
      p.label(part.name, lx, slotY, la * (pi === PARTS.length - 1 ? 1 : 0.85), { hot: pi === PARTS.length - 1 });
    }
  }

  /* ── Power on: the display fills with light ── */
  if (power > 0) {
    const zd = lerp(PARTS[3].zEx, PARTS[3].zAs, asm);
    const act = PARTS[3].lines[1];
    for (let i = 0; i < act.n; i++) {
      W[i * 3] = act.pts[i * 3];
      W[i * 3 + 1] = act.pts[i * 3 + 1] + bob;
      W[i * 3 + 2] = zd;
    }
    view.project(W, act.n, S);
    p.open(false);
    p.mv(S[0], S[1]);
    for (let i = 1; i < act.n; i++) p.ln(S[i * 3], S[i * 3 + 1]);
    p.fill(0.075 * power);
    view.pt(0, 0.2 + bob, zd, P);
    p.bloom(P[0], P[1], view.scale() * 1.25, 0.3 * power);
    // The boot scan runs down the screen once, scrubbed.
    if (power < 1) {
      const y = lerp(0.95, -0.95, power);
      view.pt(-0.41, y + bob, zd + 0.004, P);
      view.pt(0.41, y + bob, zd + 0.004, Q);
      p.line(P[0], P[1], Q[0], Q[1], 0.9 * Math.sin(power * Math.PI), 1.3, true, 1.2);
    }
  }

  /* ── Once assembled: a glare crosses the glass on its own, or follows
     the pointer while it is over the device, the way glass would ── */
  if (asm >= 1 && power >= 1) {
    const zg = PARTS[4].zAs + 0.004;
    view.pt(-PW / 2, bob, zg, P);
    view.pt(PW / 2, bob, zg, Q);
    const left = Math.min(P[0], Q[0]);
    const right = Math.max(P[0], Q[0]);
    view.pt(0, PH / 2 + bob, zg, P);
    view.pt(0, -PH / 2 + bob, zg, Q);
    const over = f.mx === f.mx && f.mx > left && f.mx < right && f.my > P[1] && f.my < Q[1];
    if (over) G.held = Math.min(1, G.held + 0.08);
    else G.held = Math.max(0, G.held - 0.04);
    if (over) G.s = lerp(-0.9, 0.9, (f.mx - left) / (right - left));
    const cycle = (t % 5.5) / 1.6;
    if (G.held > 0 || cycle < 1) {
      const s = G.held > 0 ? G.s : lerp(-1.25, 1.25, easeInOut(cycle));
      const glareA = G.held > 0 ? 0.42 * G.held : 0.3 * Math.sin(cycle * Math.PI);
      // A diagonal across the glass, clipped to its width.
      const x0 = s + 0.42;
      const x1 = s - 0.42;
      const clip = (x: number) => Math.max(-PW / 2 + 0.04, Math.min(PW / 2 - 0.04, x));
      const ya = PH / 2 - 0.06;
      const yb = -PH / 2 + 0.06;
      const ca = clip(x0);
      const cb = clip(x1);
      const ta = (ca - x0) / (x1 - x0);
      const tb = (cb - x0) / (x1 - x0);
      if (tb > ta) {
        view.pt(ca, lerp(ya, yb, ta) + bob, zg, P);
        view.pt(cb, lerp(ya, yb, tb) + bob, zg, Q);
        p.line(P[0], P[1], Q[0], Q[1], glareA, 1.2, true, 1.4);
      }
      // A fainter second streak, as a real reflection has.
      const x2 = s + 0.62;
      const x3 = s - 0.22;
      const c2 = clip(x2);
      const c3 = clip(x3);
      const t2 = (c2 - x2) / (x3 - x2);
      const t3 = (c3 - x2) / (x3 - x2);
      if (t3 > t2) {
        view.pt(c2, lerp(ya, yb, t2) + bob, zg, P);
        view.pt(c3, lerp(ya, yb, t3) + bob, zg, Q);
        p.line(P[0], P[1], Q[0], Q[1], glareA * 0.45, 1, true, 0.8);
      }
    }
  }

  /* ── Proportion, once it is one device ── */
  const dimT = easeOut(seg(b, 0.84, 0.97));
  if (dimT > 0) {
    const x = -PW / 2 - 0.22;
    view.pt(x, -PH / 2 + bob, 0, P);
    view.pt(x, PH / 2 + bob, 0, Q);
    const mx = (P[0] + Q[0]) / 2;
    const my = (P[1] + Q[1]) / 2;
    const ax = lerp(mx, P[0], dimT);
    const ay = lerp(my, P[1], dimT);
    const bx = lerp(mx, Q[0], dimT);
    const by = lerp(my, Q[1], dimT);
    const len = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1;
    const ux = (Q[0] - P[0]) / len;
    const uy = (Q[1] - P[1]) / len;
    const gap = 10;
    p.open(false);
    p.mv(ax, ay);
    p.ln(mx - ux * gap, my - uy * gap);
    p.mv(mx + ux * gap, my + uy * gap);
    p.ln(bx, by);
    p.stroke(0.6, 1, false, 0);
    if (dimT < 1) {
      p.head(ax, ay, 0.8);
      p.head(bx, by, 0.8);
    } else {
      p.open(false);
      p.mv(P[0] - 6, P[1]);
      p.ln(P[0] + 6, P[1]);
      p.mv(Q[0] - 6, Q[1]);
      p.ln(Q[0] + 6, Q[1]);
      p.stroke(0.7, 1, false, 0);
    }
    p.label("9 : 19.5", mx - 14, my, dimT, { align: "r" });
  }

  if (f.xray) drawXrayBox(f, 0.56, 1.1, lerp(0.95, 0.12, asm));
  figure(f, "FIG. 03", "BUILT WITH PRECISION", seg(b, 0, 0.1));
}
