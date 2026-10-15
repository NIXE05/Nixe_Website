import {
  drawXrayBox,
  easeInOut,
  easeOut,
  figure,
  fitBox,
  lerp,
  polyFrom,
  restExtents,
  roundRect,
  seg,
  smooth,
  tmp3,
  unitCircle,
  type Fit,
  type Frame,
} from "./engine";

/**
 * 03 · Applications. An iPhone as an exploded assembly drawing: frame,
 * battery, logic board, display and glass, drafted apart along the stacking
 * axis, then brought together by the scroll into one device whose display
 * powers on. The proportions are the 9 : 19.5 the Shipped plate already
 * annotates; nothing here is a product claim.
 *
 * The display is NIXE's own work: Pico's home screen, traced as line art
 * from public/apps/pico/screen-1.png (the capture the Shipped plate shows).
 * Replace that capture and the tracing must be re-measured.
 *
 * Build order (b 0 → 1):
 *   0.00  the stacking axis
 *   0.04  frame, battery, logic board, display, glass, drafted in turn
 *   0.36  the screen's layout is drafted, top to bottom, as a wireframe
 *   0.50  the parts travel together; the camera comes round to face it
 *   0.86  the display powers on
 *
 * The phone turns toward the pointer and wakes the part of the screen under
 * it; a tap reboots the display. Leaving, the stack comes apart again.
 */

const PW = 0.96;
const PH = 2.08;
const PR = 0.16;
const T = 0.09;

type Line = {
  pts: Float32Array;
  n: number;
  /** Build window, in b. */
  s: number;
  e: number;
  a: number;
  w: number;
  /** 0 blueprint, 1 always hot, 2 interface: hot once the display powers on. */
  tone: 0 | 1 | 2;
  glow: number;
  /** Mean local y, for the boot scan, and z, to tell the back of the device
   *  from its face. */
  cy: number;
  cz: number;
};

type Part = {
  name: string;
  zEx: number;
  zAs: number;
  lines: Line[];
  anchor: [number, number];
};

function rr(w: number, h: number, r: number, cx = 0, cy = 0, z = 0, per = 6): Float32Array {
  const pts = roundRect(w, h, Math.min(r, w / 2, h / 2), per);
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
  const n = pts.length / 3;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    cy += pts[i * 3 + 1];
    cz += pts[i * 3 + 2];
  }
  return { pts, n, s, e, a, w, tone, glow, cy: cy / n, cz: cz / n };
}

/** A small rectangle on a side wall of the frame (x fixed), in the YZ plane. */
function sideRect(x: number, y0: number, y1: number): Float32Array {
  return new Float32Array([x, y0, -0.022, x, y1, -0.022, x, y1, 0.022, x, y0, 0.022, x, y0, -0.022]);
}

const C45 = Math.cos(Math.PI / 4);

/* ─── Pico's home screen, traced from screen-1.png (920 × 2000 as
       measured) into the display's 0.84 × 1.96 ─── */

const SX = 0.84 / 920;
const SY = 1.96 / 2000;
const sx = (px: number) => (px - 460) * SX;
const sy = (py: number) => (1000 - py) * SY;
/** The interface drafts top to bottom across this window. */
const UI_S = 0.36;
const UI_E = 0.5;

const UI: Line[] = [];
function ui(pts: Float32Array, a: number, w = 1.05, glow = 0.7): void {
  const l = L(pts, 0, 0, a, w, 2, glow);
  const k = 1 - l.cy / 0.98; // 0 at the top of the screen, 2 at the bottom
  l.s = lerp(UI_S, UI_E - 0.05, k / 2);
  l.e = l.s + 0.05;
  UI.push(l);
}
/** A text run: a line where the type would be. */
const text = (x0: number, x1: number, y: number, a = 0.62, w = 1.6) =>
  ui(polyFrom([[sx(x0), sy(y)], [sx(x1), sy(y)]]), a, w, 0.4);
/** A box by its pixel corners. */
const box = (x0: number, y0: number, x1: number, y1: number, r: number, a = 0.6, w = 1.05) =>
  ui(rr((x1 - x0) * SX, (y1 - y0) * SY, r * SX, sx((x0 + x1) / 2), sy((y0 + y1) / 2)), a, w);
const dotAt = (x: number, y: number, r: number, a = 0.6) => ui(circ(r * SX, sx(x), sy(y), 0, 16), a, 1);
const path = (pts: [number, number][], a = 0.6, w = 1.1) => ui(polyFrom(pts.map(([x, y]) => [sx(x), sy(y)])), a, w);

// Status bar.
text(132, 204, 75, 0.7, 2);
box(778, 62, 838, 88, 8, 0.55);
// "Personal ⌄", with its avatar.
dotAt(352, 193, 18);
text(390, 545, 193, 0.75, 2.4);
path([[563, 186], [572, 196], [581, 186]]);
// The month switcher.
box(222, 275, 697, 357, 41, 0.6);
path([[277, 300], [264, 316], [277, 332]]);
path([[643, 300], [656, 316], [643, 332]]);
text(353, 533, 316, 0.7, 1.9);
// Left to spend.
box(38, 432, 882, 852, 40, 0.7, 1.15);
text(75, 302, 483, 0.5, 1.2);
text(690, 845, 483, 0.5, 1.2);
text(78, 172, 562, 0.9, 3.2);
text(80, 840, 637, 0.85, 2.6);
text(75, 437, 681, 0.5, 1.2);
text(75, 845, 718, 0.25, 1);
dotAt(98, 777, 24, 0.55);
path([[106, 769], [90, 785], [90, 773]], 0.55, 1);
text(143, 270, 793, 0.7, 2);
dotAt(512, 777, 24, 0.55);
path([[504, 785], [520, 769], [520, 781]], 0.55, 1);
text(557, 683, 793, 0.7, 2);
// Owed.
text(38, 125, 942, 0.5, 1.2);
box(38, 978, 882, 1272, 40, 0.65, 1.1);
text(38, 882, 1125, 0.22, 1);
for (const y of [1050, 1198]) {
  dotAt(105, y, 32, 0.55);
  text(166, y === 1050 ? 362 : 295, y - 15, 0.7, 1.8);
  text(166, 266, y + 22, 0.45, 1.1);
  text(735, 846, y, 0.85, 2.6);
}
// Upcoming bills: three tiles, the third running off the screen's edge.
text(38, 293, 1362, 0.5, 1.2);
text(752, 852, 1362, 0.6, 1.5);
path([[868, 1352], [876, 1362], [868, 1372]], 0.5, 1);
for (const dx of [0, 348]) {
  box(38 + dx, 1403, 356 + dx, 1690, 34, 0.6, 1.05);
  box(64 + dx, 1430, 137 + dx, 1503, 14, 0.7, 1.05);
  text(66 + dx, 170 + dx, 1543, 0.65, 1.6);
  text(66 + dx, 180 + dx, 1592, 0.8, 2.4);
  box(64 + dx, 1626, 172 + dx, 1666, 20, 0.6, 1);
}
path([[905, 1403], [768, 1403], [740, 1410], [734, 1437], [734, 1656], [740, 1683], [768, 1690], [905, 1690]], 0.6, 1.05);
box(760, 1430, 833, 1503, 14, 0.7, 1.05);
text(762, 866, 1543, 0.65, 1.6);
text(762, 862, 1592, 0.8, 2.4);
box(760, 1626, 868, 1666, 20, 0.6, 1);
// The floating bar, with its Add button.
box(48, 1683, 872, 1790, 53, 0.7, 1.1);
dotAt(110, 1738, 20, 0.55);
text(148, 288, 1721, 0.7, 1.8);
text(148, 294, 1757, 0.45, 1.2);
box(661, 1700, 835, 1773, 36, 0.9, 1.3);
path([[698, 1737], [718, 1737]], 0.9, 1.4);
path([[708, 1727], [708, 1747]], 0.9, 1.4);
text(735, 805, 1737, 0.85, 2.1);
// The tab bar.
box(48, 1812, 872, 1950, 69, 0.65, 1.1);
box(62, 1824, 223, 1938, 57, 0.4, 1);
path([[124, 1872], [124, 1858], [140, 1846], [156, 1858], [156, 1872], [124, 1872]], 0.8, 1.2);
box(270, 1850, 306, 1878, 5, 0.6, 1);
box(441, 1848, 477, 1878, 5, 0.6, 1);
dotAt(630, 1863, 16, 0.6);
dotAt(777, 1863, 15, 0.6);
for (const [x0, x1] of [[108, 173], [245, 334], [390, 530], [606, 654], [732, 823]]) text(x0, x1, 1913, 0.45, 1.1);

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
      ].map(([sxn, syn]) => {
        const x = sxn * (PW / 2 - PR + PR * C45);
        const y = syn * (PH / 2 - PR + PR * C45);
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
      ...UI,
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
const REST_YAW = 0.36;
const REST_PITCH = 0.12;
const REST_DIST = 4.2;
const ORBIT = 0.4;
const LABEL_COL = 150;
/** The assembled phone over the whole hold orbit, at scale 1. */
const EXT = (() => {
  const pts: number[] = [];
  for (const x of [-PW / 2, PW / 2]) for (const y of [-PH / 2, PH / 2]) for (const z of [-T / 2 - 0.02, T / 2 + 0.05]) pts.push(x, y, z);
  return restExtents([REST_YAW - ORBIT / 2, REST_YAW, REST_YAW + ORBIT / 2], REST_PITCH, REST_DIST, pts);
})();

/** Glare state: where it sits while the pointer holds it, and how firmly. */
const G = { s: 0, held: 0 };

/* Scratch. */
const W = new Float32Array(80 * 3);
const S = new Float32Array(80 * 3);
const P = tmp3();
const Q = tmp3();
const TIP = tmp3();
const FIT: Fit = { k: 1, x: 0, y: 0 };

export function drawApps(f: Frame): void {
  const { p, view, t, b, leave } = f;
  const lv = smooth(leave);

  const asm = easeInOut(seg(b, 0.5, 0.88));
  const power = seg(b, 0.86, 1);
  fitBox(EXT, f.x0, f.x1 - (f.compact ? 0 : LABEL_COL), f.y0, f.y1, FIT);
  const k0 = FIT.k;
  // Starts close and pulls back as it builds; orbits through the hold; turns
  // toward the pointer, up to 25°.
  const dist = lerp(REST_DIST * 0.5, REST_DIST, smooth(seg(b, 0.02, 0.92))) - 1.4 * lv;
  const yaw = lerp(0.82, REST_YAW, asm) + ORBIT * (f.hold - 0.5) + 0.08 * Math.sin(t * 0.2) + f.px * 0.44;
  const pitch = lerp(0.3, REST_PITCH, asm) - 0.1 * (f.hold - 0.5) + 0.03 * Math.sin(t * 0.27 + 2) + f.py * 0.18;
  const bob = Math.sin(t * 0.8) * 0.018 * asm;
  view.set(yaw, pitch, dist, k0 * REST_DIST, FIT.x, FIT.y);
  view.radius = 1.1;

  // A tap reboots the display: it goes dark, then a scan runs down the
  // screen and lights it again, line by line.
  const reboot = f.poke < 1.5 && b >= 0.95 ? f.poke / 1.5 : -1;
  const scanY = reboot >= 0 ? lerp(1.02, -1.02, seg(reboot, 0.12, 0.8)) : -Infinity;

  /* ── Stacking axis ── */
  const axT = seg(b, 0, 0.1);
  const axA = (1 - asm * 0.85) * (1 - lv * 0.5);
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

  // Is the pointer over the device? Then it wakes the screen under it.
  let wake = false;
  if (asm >= 1 && power >= 1 && lv < 0.05 && f.mx === f.mx) {
    const zg = PARTS[4].zAs;
    view.pt(-PW / 2, bob, zg, P);
    view.pt(PW / 2, bob, zg, Q);
    const left = Math.min(P[0], Q[0]);
    const right = Math.max(P[0], Q[0]);
    view.pt(0, PH / 2 + bob, zg, P);
    view.pt(0, -PH / 2 + bob, zg, Q);
    wake = f.mx > left && f.mx < right && f.my > P[1] && f.my < Q[1];
  }

  /* ── Parts ── */
  // Below the figure block and its plot readout.
  const slotTop = f.top + 92;
  const slotGap = Math.max(24, Math.min(40, (f.bottom - slotTop) / 7));
  // Assembled, the device is seen from the front: what is behind the screen
  // (the back of the frame, its camera, the battery and the board) recedes,
  // so the screen reads. Exploded, every part is drawn at full strength.
  const backK = lerp(1, 0.26, asm * (1 - lv));
  for (let pi = 0; pi < PARTS.length; pi++) {
    const part = PARTS[pi];
    const z = lerp(lerp(part.zEx, part.zAs, asm), part.zEx * 2.6, lv);
    for (const line of part.lines) {
      const lt = seg(b, line.s, line.e);
      if (lt <= 0) continue;
      for (let i = 0; i < line.n; i++) {
        W[i * 3] = line.pts[i * 3];
        W[i * 3 + 1] = line.pts[i * 3 + 1] + bob;
        W[i * 3 + 2] = line.pts[i * 3 + 2] + z;
      }
      view.project(W, line.n, S);
      let hot = line.tone === 1;
      let a = line.a;
      if (pi === 1 || pi === 2 || (pi === 0 && line.cz < -0.01)) {
        a *= backK;
        hot = hot && backK > 0.6;
      }
      if (line.tone === 2) {
        const lit = power > 0.5 && line.cy > scanY;
        hot = lit;
        a = lit ? Math.min(1, line.a + 0.3 * power) : line.a * (reboot >= 0 ? 0.45 : 1);
        if (wake) {
          const mx = (S[0] + S[(line.n - 1) * 3]) / 2;
          const my = (S[1] + S[(line.n - 1) * 3 + 1]) / 2;
          const k = 1 - Math.hypot(mx - f.mx, my - f.my) / 150;
          if (k > 0) {
            a = Math.min(1.4, a + 0.9 * k);
            hot = true;
          }
        }
      }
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

  // The screen wakes under the pointer: a pool of light on the glass.
  if (wake) {
    p.bloom(f.mx, f.my, 90, 0.3);
    p.bloom(f.mx, f.my, 34, 0.25);
  }

  /* ── Power on: the display fills with light ── */
  const zd = lerp(lerp(PARTS[3].zEx, PARTS[3].zAs, asm), PARTS[3].zEx * 2.6, lv);
  if (power > 0) {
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
    const dim = reboot >= 0 ? 0.35 + 0.65 * seg(reboot, 0.5, 1) : 1;
    p.fill(0.075 * power * dim);
    view.pt(0, 0.2 + bob, zd, P);
    p.bloom(P[0], P[1], view.scale() * 1.25, 0.3 * power * dim * (1 - lv));
    // The boot scan runs down the screen, scrubbed by the build or replayed
    // by a tap.
    const scan = power < 1 ? power : reboot >= 0 ? seg(reboot, 0.12, 0.8) : -1;
    if (scan > 0 && scan < 1) {
      const y = lerp(0.95, -0.95, scan);
      view.pt(-0.41, y + bob, zd + 0.004, P);
      view.pt(0.41, y + bob, zd + 0.004, Q);
      p.line(P[0], P[1], Q[0], Q[1], 0.9 * Math.sin(scan * Math.PI), 1.3, true, 1.2);
    }
    if (reboot >= 0 && f.pokeX === f.pokeX) {
      const q = reboot;
      p.circle(f.pokeX, f.pokeY, 6 + 70 * easeOut(q), (1 - q) * 0.8, 1.2, true, 1);
      p.bloom(f.pokeX, f.pokeY, 40, (1 - q) * 0.7);
    }
  }

  /* ── Once assembled: a glare crosses the glass on its own, or follows
     the pointer while it is over the device, the way glass would ── */
  if (asm >= 1 && power >= 1 && lv < 0.5) {
    const zg = PARTS[4].zAs + 0.004;
    view.pt(-PW / 2, bob, zg, P);
    view.pt(PW / 2, bob, zg, Q);
    const left = Math.min(P[0], Q[0]);
    const right = Math.max(P[0], Q[0]);
    if (wake) G.held = Math.min(1, G.held + 0.08);
    else G.held = Math.max(0, G.held - 0.04);
    if (wake) G.s = lerp(-0.9, 0.9, (f.mx - left) / (right - left));
    const cycle = (t % 5.5) / 1.6;
    if (G.held > 0 || cycle < 1) {
      const s = G.held > 0 ? G.s : lerp(-1.25, 1.25, easeInOut(cycle));
      const glareA = (G.held > 0 ? 0.42 * G.held : 0.3 * Math.sin(cycle * Math.PI)) * (1 - lv * 2);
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
  const dimT = easeOut(seg(b, 0.84, 0.97)) * (1 - lv);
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

  // What the screen shows, once it is on.
  const sa = smooth(seg(b, 0.9, 1)) * (1 - lv) * (f.compact ? 0 : 1);
  if (sa > 0) {
    view.pt(-0.3, PH / 2 - 0.12 + bob, zd, P);
    const ex = P[0] - 54;
    const ey = P[1] - 30;
    p.open(false);
    p.mv(P[0], P[1]);
    p.ln(ex, ey);
    p.ln(ex - 14, ey);
    p.stroke(0.45 * sa, 1, false, 0);
    p.dot(P[0], P[1], 1.8, sa, true);
    p.label("PICO · HOME", ex - 20, ey, sa, { align: "r", hot: true });
  }

  if (f.xray) drawXrayBox(f, 0.56, 1.1, lerp(0.95, 0.12, asm));
  figure(f, "FIG. 03", "BUILT WITH PRECISION", seg(b, 0, 0.1) * (1 - lv));
}
