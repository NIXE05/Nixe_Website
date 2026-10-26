/**
 * THE SYSTEM, as data.
 *
 * The 3D hero's subject: an intelligent system with its trust engineered in.
 * Three platforms, the same order as the About plate's exploded assembly
 * (components/sections/ExplodedStack.tsx): SECURITY at the base, INTELLIGENCE
 * on it inside a trust boundary, PRODUCT on top. At the core, the NIXE X,
 * built from the mark's own geometry (lib/mark.ts).
 *
 * This file is plain numbers, no three.js, so the WebGL scene
 * (HeroScene.ts) and the luminous drawing that stands in for it
 * (components/sections/HeroSchematic.tsx) are built from the SAME geometry:
 * the drawing is literally the system's projection. Units are arbitrary
 * ("u"); y is up; the intelligence platform's centre is the origin.
 *
 * Everything is a line segment (`Seg`) except the solid faces (`boxes`, the
 * X), and every segment belongs to a LAYER (whose height the explode drives)
 * and optionally a SPIN group (rings, the core, the graph turn about y).
 */

import { INK, STEM, X_NODE } from "@/lib/mark";

export type V3 = [number, number, number];

export const LAYER = { SEC: 0, INT: 1, PRO: 2, FLOOR: 3 } as const;

/** What a segment is, which decides how the shader treats it. */
export const KIND = {
  /** Platform and module edges: the drawing proper. */
  EDGE: 0,
  /** Construction: axes, diagonals, guides. Dashed; only in the drawing, the lens, or X-ray. */
  CONS: 1,
  /** Data paths. Dashes flow along them. */
  PATH: 2,
  /** The trust boundary's geodesic wire. Ripples when a threat hits it. */
  DOME: 3,
  /** The NIXE X. Always drawn, hottest. */
  CORE: 4,
  /** The fill front: a frame that rides up the stack while the faces fill. */
  SCAN: 6,
  /** Dimension lines. Construction, but solid. */
  DIM: 7,
  /** The mark's own construction, drafted round the X as the dive arrives:
   *  guides, the cap and stem dimensions, the angle. Drawn in by `order`. */
  MARK: 8,
} as const;

/** What a solid face is, which decides its material. */
export const FACE = { PLATFORM: 0, TILE: 1, PLINTH: 2, BASTION: 3, CORE: 4 } as const;

export const SPIN = { NONE: 0, RING_A: 1, RING_B: 2, RING_C: 3, CORE: 4, GRAPH: 5 } as const;

/** Half-size of a platform. */
export const SLAB = 3;
export const THICK = 0.26;
export const TOP = THICK / 2;
/** Platform pitch, centre to centre: assembled, and fully exploded. */
export const GAP_TIGHT = 2.8;
export const GAP_OPEN = 4.1;
/** The trust boundary: an ellipsoidal dome on the intelligence platform. */
export const DOME_R = 2.3;
export const DOME_H = 1.7;
/** The X: cap height, and the height of its centre above the platform's centre. */
export const CORE_H = 1.3;
export const CORE_Y = TOP + 0.22 + CORE_H / 2;
/** The construction floor sits this far under the security platform. */
export const FLOOR_DY = -1.5;
/** Corner columns that carry data between platforms. */
export const RISER = 2.45;
/** Outer security ring radius. */
const RING_A = 2.62;
/** Half-size of the fill front's frame (a little bigger than a platform). */
export const SCAN_HALF = SLAB + 0.3;

/** The fill plane's run, from just under the base to just over the tallest
 *  product tile (each relative to its own layer's height). */
export const FILL_FROM = -THICK * 0.7 - 0.08;
export const FILL_TO = TOP + 0.62 + 0.08;

/** Vertical offset of each layer for an explode amount in [0, 1]. */
export function layerOffsets(explode: number): [number, number, number, number] {
  const g = GAP_TIGHT + (GAP_OPEN - GAP_TIGHT) * explode;
  return [-g, 0, g, -g + FLOOR_DY];
}

export type Seg = {
  a: V3;
  b: V3;
  /** Layer of each end (risers join two layers). */
  la: number;
  lb: number;
  spin: number;
  kind: number;
  /** Intensity. */
  w: number;
  /** Dash period in u (0 = solid) and the lit fraction of it. */
  dash: number;
  duty: number;
  /** Distance along the polyline at `a`, so dashes run continuously. */
  along: number;
  /** MARK only: when in the finale this line is drawn (0 → 1). */
  order: number;
};

export type Box = { l: number; c: V3; s: V3; tone: number; kind: number };
export type Waypoint = { l: number; p: V3; spin?: number };
/** A point the DOM labels hang from. With `l2`/`p2` it is the midpoint of two
 *  points on different layers (a dimension that stretches with the explode). */
export type Anchor = { l: number; p: V3; spin?: number; l2?: number; p2?: V3 };

type SegOpts = Partial<Omit<Seg, "a" | "b">> & { l?: number };

class Builder {
  segs: Seg[] = [];

  seg(a: V3, b: V3, o: SegOpts = {}, along = 0) {
    const la = o.la ?? o.l ?? 0;
    this.segs.push({
      a,
      b,
      la,
      lb: o.lb ?? la,
      spin: o.spin ?? 0,
      kind: o.kind ?? KIND.EDGE,
      w: o.w ?? 1,
      dash: o.dash ?? 0,
      duty: o.duty ?? 0.5,
      along: o.along ?? along,
      order: o.order ?? 0,
    });
  }

  poly(pts: V3[], closed: boolean, o: SegOpts = {}) {
    let along = 0;
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      this.seg(a, b, o, along);
      along += dist(a, b);
    }
  }

  circle(y: number, r: number, n: number, o: SegOpts = {}, cx = 0, cz = 0) {
    const pts: V3[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      pts.push([cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]);
    }
    this.poly(pts, true, o);
  }

  box(c: V3, s: V3, o: SegOpts = {}) {
    const [x, y, z] = c;
    const [hx, hy, hz] = [s[0] / 2, s[1] / 2, s[2] / 2];
    const v = (i: number, j: number, k: number): V3 => [x + i * hx, y + j * hy, z + k * hz];
    const loops: [V3, V3][] = [];
    for (const j of [-1, 1]) {
      loops.push([v(-1, j, -1), v(1, j, -1)], [v(1, j, -1), v(1, j, 1)], [v(1, j, 1), v(-1, j, 1)], [v(-1, j, 1), v(-1, j, -1)]);
    }
    for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) loops.push([v(i, -1, k), v(i, 1, k)]);
    for (const [a, b] of loops) this.seg(a, b, o);
  }
}

function dist(a: V3, b: V3) {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/* ─── The X, from the mark ────────────────────────────────────── */

/**
 * The X's outline in mark units (cap band 0–100), derived from the two INK
 * strokes of letter 2 and STEM: each stroke is a centre-line of width STEM,
 * clipped to the cap band, so each bar is a parallelogram with square
 * (horizontal) terminals. The outline is the union of the two bars.
 */
function xOutlineMarkUnits(): [number, number][] {
  const strokes = INK.filter((s) => s.letter === 2).map((s) => {
    const m = s.d.match(/M([\d.-]+) ([\d.-]+)L([\d.-]+) ([\d.-]+)/);
    if (!m) throw new Error("mark: unexpected X stroke");
    return m.slice(1).map(Number) as [number, number, number, number];
  });
  // Bar 1 runs top-left → bottom-right. x on its centre-line at height y:
  const [x0, y0, x1, y1] = strokes[0];
  const slope = (x1 - x0) / (y1 - y0);
  const cx = (y: number) => x0 + (y - y0) * slope;
  // Horizontal half-width of a bar of normal width STEM.
  const half = (STEM / 2) * Math.hypot(1, slope);
  const L = (y: number) => cx(y) - half; // bar 1 left edge
  const R = (y: number) => cx(y) + half; // bar 1 right edge
  const mirror = (x: number) => 2 * X_NODE.x - x; // bar 2 is bar 1 mirrored
  // Where bar 1's right edge meets bar 2's left edge (top notch), etc.
  const solve = (f: (y: number) => number, g: (y: number) => number) => {
    // both linear in y: f(y) = g(y)
    const a = f(0) - g(0);
    const b = f(100) - g(100);
    const y = (a / (a - b)) * 100;
    return [f(y), y] as [number, number];
  };
  const topNotch = solve(R, (y) => mirror(R(y)));
  const rightNotch = solve(R, (y) => mirror(L(y)));
  const botNotch = solve(L, (y) => mirror(L(y)));
  const leftNotch = solve(L, (y) => mirror(R(y)));
  return [
    [L(0), 0],
    [R(0), 0],
    topNotch,
    [mirror(R(0)), 0],
    [mirror(L(0)), 0],
    rightNotch,
    [R(100), 100],
    [L(100), 100],
    botNotch,
    [mirror(L(100)), 100],
    [mirror(R(100)), 100],
    leftNotch,
  ];
}

/** The X's outline in mark units (for drawings that use the mark's frame). */
export const X_OUTLINE_MARK = xOutlineMarkUnits();

/** Mark units → u, centred on the X's node, y up. */
const XS = CORE_H / 100;
export const X_DEPTH = STEM * XS;
/** A point in mark units (y down, cap band 0–100) on the X's plane at depth `z`. */
export function markPt(xm: number, ym: number, z: number): V3 {
  return [(xm - X_NODE.x) * XS, (X_NODE.y - ym) * XS + CORE_Y, z];
}
export const X_OUTLINE: [number, number][] = X_OUTLINE_MARK.map(([x, y]) => [
  (x - X_NODE.x) * XS,
  (X_NODE.y - y) * XS,
]);
/** The X's two skeleton centre-lines (overshooting the cap band, as drafted). */
export const X_SKELETON: [V3, V3][] = INK.filter((s) => s.letter === 2).map((s) => {
  const n = s.d.match(/[\d.-]+/g)!.map(Number);
  return [
    [(n[0] - X_NODE.x) * XS, (X_NODE.y - n[1]) * XS, 0],
    [(n[2] - X_NODE.x) * XS, (X_NODE.y - n[3]) * XS, 0],
  ];
});

/* ─── The geodesic trust boundary ─────────────────────────────── */

function icosphere(detail: number) {
  const t = (1 + Math.sqrt(5)) / 2;
  const base: V3[] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const norm = (v: V3): V3 => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  // Tip it so a vertex points straight up: the dome then has a crown.
  const tilt = Math.atan2(1, t);
  const rot = (v: V3): V3 => [
    v[0] * Math.cos(tilt) - v[1] * Math.sin(tilt),
    v[0] * Math.sin(tilt) + v[1] * Math.cos(tilt),
    v[2],
  ];
  const verts: V3[] = base.map((v) => norm(rot(v)));
  let faces: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  for (let d = 0; d < detail; d++) {
    const cache = new Map<string, number>();
    const mid = (a: number, b: number) => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      let i = cache.get(k);
      if (i === undefined) {
        const [p, q] = [verts[a], verts[b]];
        i = verts.push(norm([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2])) - 1;
        cache.set(k, i);
      }
      return i;
    };
    const next: [number, number, number][] = [];
    for (const [a, b, c] of faces) {
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }
  const edges = new Set<string>();
  for (const [a, b, c] of faces) {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.add(p < q ? `${p}_${q}` : `${q}_${p}`);
  }
  return {
    verts,
    edges: [...edges].map((k) => k.split("_").map(Number) as [number, number]),
  };
}

/* ─── The system ──────────────────────────────────────────────── */

export const LAYER_NAMES = ["Security", "Intelligence", "Product"] as const;

/**
 * The capability items each layer carries. Same list, same order as the
 * About plate's CAPABILITIES (components/sections/About.tsx), which is not
 * exported; keep the two in step.
 */
export const LAYER_ITEMS: readonly (readonly string[])[] = [
  ["Security Consulting", "Master's, Cybersecurity", "AWS / Cloud Security"],
  ["AI Strategy", "LLM Integration", "Apache Iceberg / Trino"],
  ["Websites & Web Apps", "iOS / Swift / SwiftUI", "Concept to App Store"],
];

/** Product tiles: a 3 × 3 board of modules of different heights. */
export const TILE = 1.34;
export const PITCH = 1.68;
const TILE_H = [0.2, 0.46, 0.3, 0.62, 0.34, 0.24, 0.52, 0.28, 0.4];

/** Intelligence graph nodes, inside the dome. [radius, angle°, height above TOP] */
const NODES_FULL: [number, number, number][] = [
  [0.98, 18, 0.88], [0.98, 90, 0.62], [0.98, 162, 0.94], [0.98, 234, 0.7], [0.98, 306, 0.98],
  [1.72, 0, 0.36], [1.72, 51, 0.6], [1.72, 103, 0.3], [1.72, 154, 0.52], [1.72, 206, 0.34], [1.72, 257, 0.62], [1.72, 309, 0.42],
];
const NODES_LITE = NODES_FULL.filter((_, i) => i < 5 || i % 2 === 1);

export type SystemModel = {
  segs: Seg[];
  boxes: Box[];
  routes: Waypoint[][];
  nodes: V3[];
  anchors: Record<string, Anchor>;
};

export function buildSystem(lite: boolean): SystemModel {
  const B = new Builder();
  const boxes: Box[] = [];
  const S = SLAB;

  /* Platforms: edges, an inset panel line, and diagonal construction (an X
     on every platform, which is also where its centre is). */
  for (const l of [LAYER.SEC, LAYER.INT, LAYER.PRO]) {
    const thick = l === LAYER.SEC ? THICK * 1.4 : THICK;
    boxes.push({ l, c: [0, 0, 0], s: [S * 2, thick, S * 2], tone: 1, kind: FACE.PLATFORM });
    B.box([0, 0, 0], [S * 2, thick, S * 2], { l, w: 1.15 });
    const y = thick / 2 + 0.004;
    const k = S - 0.2;
    B.poly([[-k, y, -k], [k, y, -k], [k, y, k], [-k, y, k]], true, { l, w: 0.32 });
    B.seg([-S, y, -S], [S, y, S], { l, kind: KIND.CONS, w: 0.5, dash: 0.24, duty: 0.55 });
    B.seg([S, y, -S], [-S, y, S], { l, kind: KIND.CONS, w: 0.5, dash: 0.24, duty: 0.55 });
  }

  /* ── 01 SECURITY: a dial of rings, a keyed core, four bastions ── */
  const yS = THICK * 0.7 + 0.006;
  // Outer dial: a solid ring, a dashed one, and ticks between them.
  B.circle(yS, RING_A, lite ? 64 : 96, { l: 0, spin: SPIN.RING_A, w: 1 });
  B.circle(yS, RING_A - 0.16, lite ? 48 : 72, { l: 0, spin: SPIN.RING_A, w: 0.8, dash: 0.32, duty: 0.62 });
  const ticks = lite ? 36 : 72;
  for (let i = 0; i < ticks; i++) {
    const t = (i / ticks) * Math.PI * 2;
    const r0 = RING_A - 0.16;
    const r1 = i % 6 === 0 ? RING_A + 0.16 : RING_A;
    B.seg([Math.cos(t) * r0, yS, Math.sin(t) * r0], [Math.cos(t) * r1, yS, Math.sin(t) * r1], {
      l: 0,
      spin: SPIN.RING_A,
      w: i % 6 === 0 ? 0.9 : 0.45,
    });
  }
  // Middle ring: long dashes, counter-rotating.
  B.circle(yS, 1.92, lite ? 48 : 72, { l: 0, spin: SPIN.RING_B, w: 1, dash: 1.1, duty: 0.78 });
  B.circle(yS, 1.78, lite ? 40 : 64, { l: 0, spin: SPIN.RING_B, w: 0.45 });
  // Inner ring: six arcs.
  B.circle(yS, 1.2, lite ? 36 : 54, { l: 0, spin: SPIN.RING_C, w: 1.1, dash: (2 * Math.PI * 1.2) / 6, duty: 0.8 });
  // Keyed core: a plinth with a keyhole on top.
  const ph = 0.42;
  boxes.push({ l: 0, c: [0, yS + ph / 2, 0], s: [0.92, ph, 0.92], tone: 1.2, kind: FACE.PLINTH });
  B.box([0, yS + ph / 2, 0], [0.92, ph, 0.92], { l: 0, w: 1.1 });
  const yk = yS + ph + 0.004;
  B.circle(yk, 0.13, 20, { l: 0, w: 1.2 });
  B.poly([[-0.05, yk, 0.1], [-0.07, yk, 0.3], [0.07, yk, 0.3], [0.05, yk, 0.1]], false, { l: 0, w: 1.2 });
  // Bastions at the corners: the risers' feet.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const c: V3 = [sx * RISER, yS + 0.25, sz * RISER];
    boxes.push({ l: 0, c, s: [0.42, 0.5, 0.42], tone: 1.1, kind: FACE.BASTION });
    B.box(c, [0.42, 0.5, 0.42], { l: 0, w: 0.95 });
  }

  /* ── 02 INTELLIGENCE: a node graph inside a trust boundary, the X at its core ── */
  const yI = TOP + 0.004;
  // Footprint of the boundary, and four gates where data crosses it.
  B.circle(yI, DOME_R, lite ? 56 : 84, { l: 1, w: 0.9 });
  B.circle(yI, DOME_R + 0.12, lite ? 56 : 84, { l: 1, kind: KIND.CONS, w: 0.5, dash: 0.18, duty: 0.5 });
  const gates: V3[] = [];
  for (let i = 0; i < 4; i++) {
    const t = Math.PI / 4 + (i * Math.PI) / 2;
    const [cx, cz] = [Math.cos(t) * DOME_R, Math.sin(t) * DOME_R];
    const [tx, tz] = [-Math.sin(t) * 0.2, Math.cos(t) * 0.2];
    const gh = 0.34;
    B.poly([[cx - tx, yI, cz - tz], [cx - tx, yI + gh, cz - tz], [cx + tx, yI + gh, cz + tz], [cx + tx, yI, cz + tz]], false, {
      l: 1,
      w: 1.25,
    });
    gates.push([cx, yI + 0.02, cz]);
  }
  // The dome: a geodesic hemisphere, squashed to DOME_H.
  const geo = icosphere(lite ? 1 : 2);
  const dv = geo.verts.map(([x, y, z]): V3 => [x * DOME_R, Math.max(0, y) * DOME_H + yI, z * DOME_R]);
  for (const [a, b] of geo.edges) {
    if (geo.verts[a][1] < -0.02 || geo.verts[b][1] < -0.02) continue;
    if (Math.abs(geo.verts[a][1]) < 0.02 && Math.abs(geo.verts[b][1]) < 0.02) continue; // the base circle covers it
    B.seg(dv[a], dv[b], { l: 1, kind: KIND.DOME, w: 0.5 });
  }
  // Graph.
  const nodeSpec = lite ? NODES_LITE : NODES_FULL;
  const nodes: V3[] = nodeSpec.map(([r, deg, h]) => {
    const t = (deg * Math.PI) / 180;
    return [Math.cos(t) * r, yI + h, Math.sin(t) * r];
  });
  const core: V3 = [0, CORE_Y, 0];
  const inner = nodes.filter((_, i) => nodeSpec[i][0] < 1.2);
  const outer = nodes.filter((_, i) => nodeSpec[i][0] >= 1.2);
  const near = (p: V3, set: V3[], k: number) =>
    [...set].sort((a, b) => dist(p, a) - dist(p, b)).slice(0, k);
  const graphEdges: [V3, V3][] = [];
  inner.forEach((p, i) => graphEdges.push([p, inner[(i + 1) % inner.length]]));
  outer.forEach((p) => near(p, inner, 2).forEach((q) => graphEdges.push([p, q])));
  outer.forEach((p, i) => i % 2 === 0 && graphEdges.push([p, outer[(i + 1) % outer.length]]));
  for (const [a, b] of graphEdges) B.seg(a, b, { l: 1, spin: SPIN.GRAPH, w: 0.55 });
  for (const p of inner) B.seg(p, core, { l: 1, spin: SPIN.GRAPH, kind: KIND.PATH, w: 0.5, dash: 0.16, duty: 0.5 });
  // Each node is a small octahedron.
  const o = 0.085;
  for (const [x, y, z] of nodes) {
    const v: V3[] = [[x + o, y, z], [x, y, z + o], [x - o, y, z], [x, y, z - o]];
    const top: V3 = [x, y + o * 1.3, z];
    const bot: V3 = [x, y - o * 1.3, z];
    v.forEach((p, i) => {
      B.seg(p, v[(i + 1) % 4], { l: 1, spin: SPIN.GRAPH, w: 0.72 });
      B.seg(p, top, { l: 1, spin: SPIN.GRAPH, w: 0.72 });
      B.seg(p, bot, { l: 1, spin: SPIN.GRAPH, w: 0.72 });
    });
  }

  /* The X: front and back outlines, the edges between them, and its
     construction (skeleton, cap line, baseline, waist). */
  const zf = X_DEPTH / 2;
  const outline = X_OUTLINE.map(([x, y]) => [x, y + CORE_Y] as [number, number]);
  for (const z of [zf, -zf]) {
    B.poly(outline.map(([x, y]) => [x, y, z] as V3), true, { l: 1, spin: SPIN.CORE, kind: KIND.CORE, w: 1 });
  }
  for (const [x, y] of outline) B.seg([x, y, zf], [x, y, -zf], { l: 1, spin: SPIN.CORE, kind: KIND.CORE, w: 0.7 });
  for (const [a, b] of X_SKELETON) {
    B.seg([a[0], a[1] + CORE_Y, 0], [b[0], b[1] + CORE_Y, 0], { l: 1, spin: SPIN.CORE, kind: KIND.CONS, w: 0.9 });
  }
  const gw = CORE_H * 0.95;
  for (const gy of [CORE_H / 2, -CORE_H / 2, 0]) {
    B.seg([-gw, CORE_Y + gy, 0], [gw, CORE_Y + gy, 0], {
      l: 1,
      spin: SPIN.CORE,
      kind: KIND.CONS,
      w: gy === 0 ? 0.45 : 0.7,
      dash: gy === 0 ? 0.08 : 0,
      duty: 0.5,
    });
  }

  /* ── The finale: the X drafted again, round itself, in the cold open's
     vocabulary. When the dive arrives square on to the X, its construction
     from lib/mark.ts runs out in this order: cap line, baseline, waist, the
     node's vertical, the skeleton, the cap height, the stem, the angle. All
     in mark units, so it is the mark's own geometry. Guides sit just behind
     the X (it stands in front of its drawing); dimensions just in front. ── */
  const zb = -X_DEPTH / 2 - 0.03;
  const zt = X_DEPTH / 2 + 0.03;
  const fin = { l: 1, spin: SPIN.CORE, kind: KIND.MARK };
  const NX = X_NODE.x;
  const NY = X_NODE.y;
  // Guides run out from the node's vertical, both ways, well past the frame.
  const REACH = 260;
  ([[0, 0, 1], [100, 0.07, 1], [50, 0.14, 0.55]] as const).forEach(([ym, order, w]) => {
    for (const dir of [-1, 1]) {
      B.seg(markPt(NX, ym, zb), markPt(NX + dir * REACH, ym, zb), { ...fin, order, w, dash: ym === NY ? 0.06 : 0, duty: 0.5 });
    }
  });
  for (const yEnd of [-52, 152]) B.seg(markPt(NX, NY, zb), markPt(NX, yEnd, zb), { ...fin, order: 0.2, w: 0.6 });
  // The skeleton: centre-lines that overshoot the cap band, as drafted.
  INK.filter((s) => s.letter === 2).forEach((s, i) => {
    const [x0, y0, x1, y1] = s.d.match(/[\d.-]+/g)!.map(Number);
    B.seg(markPt(x0, y0, 0), markPt(x1, y1, 0), { ...fin, order: 0.27 + i * 0.05, w: 0.85 });
  });
  // Cap height, on the left: the dimension line, its extension lines out
  // from the X's own extent, and oblique ticks.
  const capX = 140;
  const xLeft = X_OUTLINE_MARK.reduce((m, [x]) => Math.min(m, x), Infinity);
  // (Dimensions hang in front of everything: duty > 1 flags them, see
  // LINE_VERT.)
  const dim = { ...fin, duty: 2 };
  for (const ym of [0, 100]) {
    B.seg(markPt(xLeft - 5, ym, zt), markPt(capX - 7, ym, zt), { ...dim, order: 0.38, w: 0.6 });
    B.seg(markPt(capX - 3.5, ym + 3.5, zt), markPt(capX + 3.5, ym - 3.5, zt), { ...dim, order: 0.47, w: 1.1 });
  }
  B.seg(markPt(capX, 0, zt), markPt(capX, 100, zt), { ...dim, order: 0.42, w: 0.95 });
  // The stem: bar 2's width, dimensioned square to the bar beyond its upper
  // terminal. Extension lines run up its two edges from the cap line.
  const [s0x, s0y, s1x, s1y] = INK.filter((s) => s.letter === 2)[1].d.match(/[\d.-]+/g)!.map(Number);
  const bl = Math.hypot(s1x - s0x, s1y - s0y);
  const bd = [(s1x - s0x) / bl, (s1y - s0y) / bl] as const; // down the bar
  const bn = [-bd[1], bd[0]] as const; // across it
  const along = (s: number, k: number): [number, number] => [s0x + bd[0] * s + bn[0] * k, s0y + bd[1] * s + bn[1] * k];
  const half = STEM / 2;
  const DIM_S = -11;
  for (const k of [half, -half]) {
    const sCap = (0 - s0y - bn[1] * k) / bd[1]; // where this edge crosses the cap line
    const [ax, ay] = along(sCap - 3, k);
    const [bx, by] = along(DIM_S - 4, k);
    B.seg(markPt(ax, ay, zt), markPt(bx, by, zt), { ...dim, order: 0.5, w: 0.6 });
    const [tx, ty] = along(DIM_S, k);
    const tk = [(bd[0] + bn[0]) * 2.6, (bd[1] + bn[1]) * 2.6];
    B.seg(markPt(tx - tk[0], ty - tk[1], zt), markPt(tx + tk[0], ty + tk[1], zt), { ...dim, order: 0.58, w: 1.1 });
  }
  {
    const [ax, ay] = along(DIM_S, half);
    const [bx, by] = along(DIM_S, -half);
    B.seg(markPt(ax, ay, zt), markPt(bx, by, zt), { ...dim, order: 0.54, w: 0.95 });
  }
  // The angle: 32.6° between the node's vertical and bar 2's lower arm,
  // on an arc below the baseline (where the cold open put it).
  const ARC_R = 74;
  const ang = Math.atan2(-bd[0], bd[1]);
  B.seg(markPt(NX + bd[0] * 56, NY + bd[1] * 56, zt), markPt(NX + bd[0] * 90, NY + bd[1] * 90, zt), { ...dim, order: 0.62, w: 0.6 });
  B.seg(markPt(NX, NY + 56, zt), markPt(NX, NY + 90, zt), { ...dim, order: 0.62, w: 0.6 });
  {
    const pts: V3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (ang * i) / 14;
      pts.push(markPt(NX - Math.sin(a) * ARC_R, NY + Math.cos(a) * ARC_R, zt));
    }
    B.poly(pts, false, { ...dim, order: 0.66, w: 0.95 });
  }

  /* ── 03 PRODUCT: a board of tiles ── */
  const yP = TOP;
  const tiles: { c: V3; h: number }[] = [];
  let ti = 0;
  for (const gz of [-1, 0, 1]) {
    for (const gx of [-1, 0, 1]) {
      const h = TILE_H[ti++];
      const c: V3 = [gx * PITCH, yP + h / 2, gz * PITCH];
      boxes.push({ l: 2, c, s: [TILE, h, TILE], tone: 1.15, kind: FACE.TILE });
      B.box(c, [TILE, h, TILE], { l: 2, w: 1 });
      tiles.push({ c, h });
    }
  }
  // A glyph on every tile: screens, charts, rows. Abstract on purpose.
  tiles.forEach(({ c, h }, i) => {
    const y = yP + h + 0.004;
    const [x, , z] = c;
    const g = { l: 2, w: 0.55 };
    switch (i % 4) {
      case 0: // a phone screen
        B.poly([[x - 0.22, y, z - 0.38], [x + 0.22, y, z - 0.38], [x + 0.22, y, z + 0.38], [x - 0.22, y, z + 0.38]], true, g);
        B.seg([x - 0.07, y, z - 0.3], [x + 0.07, y, z - 0.3], g);
        break;
      case 1: // bars
        for (const [dx, len] of [[-0.3, 0.3], [0, 0.55], [0.3, 0.42]]) {
          B.seg([x + dx, y, z + 0.34], [x + dx, y, z + 0.34 - len], { ...g, w: 0.75 });
        }
        break;
      case 2: // rows
        for (const dz of [-0.3, -0.1, 0.1, 0.3]) B.seg([x - 0.38, y, z + dz], [x + (dz > 0.2 ? 0.05 : 0.38), y, z + dz], g);
        break;
      default: // a ring and a dot
        B.circle(y, 0.28, 24, g, x, z);
        B.seg([x - 0.05, y, z], [x + 0.05, y, z], g);
    }
  });

  /* ── Risers and data paths ── */
  const corners: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const [sx, sz] of corners) {
    const x = sx * RISER;
    const z = sz * RISER;
    B.seg([x, yS + 0.5, z], [x, -TOP, z], { la: 0, lb: 1, kind: KIND.PATH, w: 0.85, dash: 0.22, duty: 0.55 });
    B.seg([x, TOP, z], [x, -TOP, z], { la: 1, lb: 2, kind: KIND.PATH, w: 0.85, dash: 0.22, duty: 0.55 });
    // Into the boundary through its gate.
    const g = gates.find((p) => Math.sign(p[0]) === sx && Math.sign(p[2]) === sz)!;
    B.seg([x, yI, z], g, { l: 1, kind: KIND.PATH, w: 0.75, dash: 0.2, duty: 0.6 });
    // Along the product board's lanes.
    B.poly([[x, yP + 0.004, z], [x, yP + 0.004, sz * PITCH * 0.5], [sx * PITCH * 0.5, yP + 0.004, sz * PITCH * 0.5]], false, {
      l: 2,
      kind: KIND.PATH,
      w: 0.6,
      dash: 0.2,
      duty: 0.6,
    });
  }

  /* ── Construction: the assembly axis, the floor's projection of the
     stack, and a dimension along the base. ── */
  B.seg([0, FLOOR_DY + 0.6, 0], [0, 3.2, 0], { la: 0, lb: 2, kind: KIND.CONS, w: 0.75, dash: 0.3, duty: 0.6 });
  // Footprint on the floor and projection lines up to the base.
  const fy = 0.002;
  B.poly([[-S, fy, -S], [S, fy, -S], [S, fy, S], [-S, fy, S]], true, { l: 3, kind: KIND.CONS, w: 0.6, dash: 0.3, duty: 0.6 });
  for (const [sx, sz] of corners) {
    B.seg([sx * S, fy, sz * S], [sx * S, -THICK * 0.7, sz * S], { la: 3, lb: 0, kind: KIND.CONS, w: 0.45, dash: 0.14, duty: 0.5 });
  }
  // Dimension along the base's front-left edge (x = −S), offset outward.
  const off = 0.75;
  B.seg([-S - off, fy, -S], [-S - off, fy, S], { l: 3, kind: KIND.DIM, w: 0.8 });
  for (const z of [-S, S]) {
    B.seg([-S - 0.1, fy, z], [-S - off - 0.18, fy, z], { l: 3, kind: KIND.DIM, w: 0.6 });
    B.seg([-S - off - 0.12, fy, z - 0.12], [-S - off + 0.12, fy, z + 0.12], { l: 3, kind: KIND.DIM, w: 1 });
  }
  // The pitch between platforms: a vertical dimension off the left corner,
  // which stretches as the stack explodes.
  const vo = 0.42;
  const vx = -S - vo;
  const vz = S + vo;
  B.seg([vx, THICK * 0.7, vz], [vx, -TOP, vz], { la: 0, lb: 1, kind: KIND.DIM, w: 0.8 });
  B.seg([vx, TOP, vz], [vx, -TOP, vz], { la: 1, lb: 2, kind: KIND.DIM, w: 0.8 });
  for (const l of [0, 1, 2]) {
    const y = l === 0 ? THICK * 0.7 : l === 1 ? 0 : -TOP;
    B.seg([-S - 0.08, y, S + 0.08], [vx - 0.12, y, vz + 0.12], { l, kind: KIND.DIM, w: 0.5 });
    B.seg([vx - 0.09, y - 0.09, vz + 0.09], [vx + 0.09, y + 0.09, vz - 0.09], { l, kind: KIND.DIM, w: 1 });
  }

  /* ── The fill front: a frame a little bigger than a platform, with
     registration brackets off its corners. Its y is replaced in the shader
     by the fill height; HeroScene puts a sheet of light inside it. ── */
  const F = SCAN_HALF;
  B.poly([[-F, 0, -F], [F, 0, -F], [F, 0, F], [-F, 0, F]], true, { l: 3, kind: KIND.SCAN, w: 1.1 });
  const G = F + 0.22;
  const arm = 0.6;
  for (const [sx, sz] of corners) {
    B.seg([sx * G, 0, sz * G], [sx * (G - arm), 0, sz * G], { l: 3, kind: KIND.SCAN, w: 0.9 });
    B.seg([sx * G, 0, sz * G], [sx * G, 0, sz * (G - arm)], { l: 3, kind: KIND.SCAN, w: 0.9 });
  }

  /* ── Routes for the packets ── */
  const routes: Waypoint[][] = [];
  for (const [sx, sz] of corners) {
    const x = sx * RISER;
    const z = sz * RISER;
    const g = gates.find((p) => Math.sign(p[0]) === sx && Math.sign(p[2]) === sz)!;
    const nOut = near(g, outer, 1)[0];
    const nIn = near(nOut, inner, 1)[0];
    // Up from security, through the gate, to the core.
    routes.push([
      { l: 0, p: [x * 0.74, yS, z * 0.74] },
      { l: 0, p: [x, yS + 0.5, z] },
      { l: 1, p: [x, yI, z] },
      { l: 1, p: g },
      { l: 1, p: nOut, spin: SPIN.GRAPH },
      { l: 1, p: nIn, spin: SPIN.GRAPH },
      { l: 1, p: core, spin: SPIN.GRAPH },
    ]);
    // From the core, back out through the gate, up to the product board.
    const tile = tiles.find((t) => Math.sign(t.c[0]) === sx && Math.sign(t.c[2]) === sz)!;
    routes.push([
      { l: 1, p: core, spin: SPIN.GRAPH },
      { l: 1, p: nIn, spin: SPIN.GRAPH },
      { l: 1, p: g },
      { l: 1, p: [x, yI, z] },
      { l: 2, p: [x, yP + 0.004, z] },
      { l: 2, p: [x, yP + 0.004, sz * PITCH * 0.5] },
      { l: 2, p: [sx * PITCH * 0.5, yP + 0.004, sz * PITCH * 0.5] },
      { l: 2, p: [tile.c[0], yP + tile.h + 0.01, tile.c[2]] },
    ]);
  }
  // Patrols around the outer dial.
  const patrol: Waypoint[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    patrol.push({ l: 0, p: [Math.cos(t) * (RING_A - 0.08), yS + 0.01, Math.sin(t) * (RING_A - 0.08)] });
  }
  routes.push(patrol, [...patrol].reverse());

  /* ── Anchors for the DOM labels ── */
  const at = (l: number, p: V3, spin?: number): Anchor => ({ l, p, spin });
  const ringPt = (r: number, deg: number, y = yS): V3 => [
    Math.cos((deg * Math.PI) / 180) * r,
    y,
    Math.sin((deg * Math.PI) / 180) * r,
  ];
  const anchors: Record<string, Anchor> = {
    // Each platform's left corner (left from every camera azimuth the
    // hero uses, 0–90°): where its bill-of-materials lead lands.
    layer0: at(0, [-S, THICK * 0.7, S]),
    layer1: at(1, [-S, TOP, S]),
    layer2: at(2, [-S, TOP, S]),
    // The boundary's left shoulder, so its name reads outside the dome.
    dome: at(1, [-DOME_R * 0.68, yI + DOME_H * 0.62, DOME_R * 0.36]),
    core: at(1, [0, CORE_Y + CORE_H / 2 + 0.05, 0]),
    gap: { l: 0, p: [vx, THICK * 0.7, vz], l2: 1, p2: [vx, -TOP, vz] },
    width: at(3, [-S - off - 0.3, fy, 0]),
    // Inspection notes, revealed under the lens.
    waf: at(0, ringPt(RING_A + 0.1, 130)),
    authz: at(0, ringPt(1.92, 200)),
    priv: at(0, ringPt(1.2, 300)),
    audit: at(0, [0, yS + ph, 0]),
    aes: at(0, [S * 0.6, THICK * 0.7, S]),
    guard: at(1, gates[1]),
    model: at(1, inner[2] ?? inner[0], SPIN.GRAPH),
    retrieval: at(1, outer[1] ?? outer[0], SPIN.GRAPH),
    vector: at(1, outer[3] ?? outer[0], SPIN.GRAPH),
    eval: at(1, outer[5] ?? outer[outer.length - 1], SPIN.GRAPH),
    app: at(2, [tiles[4].c[0], yP + tiles[4].h, tiles[4].c[2]]),
    user: at(2, [tiles[8].c[0], yP + tiles[8].h, tiles[8].c[2]]),
    tls: at(0, [RISER, yS + 1.2, RISER]),
    mtls: at(1, [-RISER, TOP + 0.9, RISER]),
    trace: { l: 0, p: [0, THICK * 0.7, 0], l2: 1, p2: [0, -TOP, 0] },
    // The finale's dimension readouts, on the X's own plane.
    finCap: at(1, markPt(capX - 10, 50, zt), SPIN.CORE),
    finStem: at(1, markPt(...along(DIM_S - 2, half + 7), zt), SPIN.CORE),
    finAngle: at(1, markPt(NX - Math.sin(ang / 2) * (ARC_R + 14), NY + Math.cos(ang / 2) * (ARC_R + 14), zt), SPIN.CORE),
    finTitle: at(1, markPt(capX - 7, -14, zt), SPIN.CORE),
    finNode: at(1, markPt(NX, NY, zt), SPIN.CORE),
  };

  return { segs: B.segs, boxes, routes, nodes, anchors };
}
