/**
 * The system the cold open's pull-back reveals. The NIXE mark is the core,
 * and three layers draw outward from it, each labelled as it lands:
 *
 *   01 SECURITY      a dial round the core: a keyed ring of six arcs, a
 *                    dashed ring, a ticked bezel, four bastions
 *   02 INTELLIGENCE  a node graph on two orbits, inside a trust boundary
 *                    with four gates where data crosses it
 *   03 PRODUCT       the platform the products stand on: iPhones and a web
 *                    app, wired in through the gates
 *
 * It is the plan drawing of the system the 3D hero builds (the same three
 * platforms, the same parts), so the film is the drawing and the hero is the
 * finished system: the site's idea, acted out by the opening.
 *
 * Sources. Every word in this file is already the site's:
 * - Layer names and order: LAYER_NAMES in components/three/model.ts, the
 *   About plate's capability index (components/sections/About.tsx) and its
 *   exploded assembly (components/sections/ExplodedStack.tsx): security
 *   first, then intelligence, then product.
 * - The tags under each layer: LAYER_ITEMS (model.ts), which is About's
 *   CAPABILITIES. "Master's, Cybersecurity" is left out: it describes a
 *   person, not a part of a system.
 * - The shapes: the hero model's own layers (model.ts): "a dial of rings, a
 *   keyed core, four bastions"; "a node graph inside a trust boundary" (a
 *   geodesic dome, drawn here in plan as a zigzag band between two orbits),
 *   four gates; product modules on a platform.
 * - The devices: iPhone outlines for the iOS apps ("iOS / Swift / SwiftUI")
 *   and a browser window for the web app, the same browser-window mock the
 *   Work cards draw for web apps (components/sections/FeaturedProjects.tsx).
 *   Outlines only: no interface is drawn, so nothing needs an "illustrative"
 *   label.
 * - "00 · CORE": the existing film's own core frame.
 * No client, no metric, no claim.
 *
 * Units are "end px": screen pixels at the end of the pull-back on the
 * reference image (the letterboxed picture, bars closed), measured from the
 * centre of the mark, y down, angles in degrees clockwise from +x (so 90 is
 * straight down). The film converts them to mark units once (× 345 / markW),
 * so the drawing keeps its proportions on any screen; text is drawn at fixed
 * sizes.
 *
 * Depth: every part sits on a plane (0 the mark … 4 the far ring). The planes
 * agree at the end of the pull-back, so the finished drawing is flat and
 * legible, and separate whenever the camera moves: that is the parallax of
 * the pull-back and of the push back in.
 */

export type Pt = [number, number];
/** Depth plane: 0 the mark, 1 security, 2 intelligence, 3 product, 4 the far ring. */
export type Plane = 0 | 1 | 2 | 3 | 4;

/** A tag: an optional leader from `at`, then text at `to`. align 0 left, 1 centre, 2 right. */
export type Tag = { at?: Pt; to: Pt; l: string; align: 0 | 1 | 2 };

export type Device = { kind: "phone" | "web"; c: Pt; w: number; h: number };

/** A link (data path). `p` runs in the direction of flow; `k` is each point's plane. */
export type Link = { p: Pt[]; k: Plane[]; arrow?: 1 };

export type SysLayout = {
  /** The reference image (letterboxed picture) the numbers were drawn on. */
  ref: Pt;
  /**
   * Letterbox: the picture's aspect while the bars are closed, and the bars'
   * height as a fraction of the screen's, clamped to [min, max].
   */
  bar: { aspect: number; min: number; max: number };
  /** Width of the mark at the end of the pull-back, end px. */
  markW: number;
  /** Half-extents of the drawing that must stay in the picture, end px. */
  fit: Pt;
  /** The frame round the mark, [x0, y0, x1, y1]. */
  core: [number, number, number, number];
  sec: {
    /** The keyed ring: `n` arcs, each `duty` of its share of the circle. */
    arcs: { r: number; n: number; duty: number };
    dash: { r: number };
    ring: { r: number };
    /** Ticks on the bezel: short from r0 to r1, every `every`th long. */
    ticks: { n: number; r0: number; r1: number; l0: number; l1: number; every: number };
    bastions: { r: number; s: number };
    /** Half-width of the gap at the top of the bezel that carries the title. */
    gap: number;
    title: string;
    tags: Tag[];
  };
  int: {
    /** Node orbits: radius and the nodes' angles. */
    orbits: { r: number; a: number[] }[];
    boundary: { r: number; r2: number };
    gate: { w: number; h: number };
    gap: number;
    title: string;
    tags: Tag[];
  };
  pro: {
    /** Half-size of the platform, and its inset panel line. */
    board: Pt;
    inset: number;
    gap: number;
    title: string;
    devices: Device[];
    tags: Tag[];
  };
  links: Link[];
  /** Links that carry on past the frame: the system is bigger still. */
  exits: Pt[][];
  /** The far ring: unlabelled boxes and cable bundles the frame crops. */
  ring: {
    boxes: { c: Pt; w: number; h: number }[];
    buses: { p: Pt[]; n: number; gap: number }[];
  };
  /** The title block (the slate), CSS px: width, title row, cell rows, cell widths per row. */
  slate: { w: number; th: number; rh: number; rows: number[][] };
  /** Font sizes in CSS px. */
  fs: { hud: number; small: number; layer: number; cap: number; slate: number };
};

/**
 * The intelligence graph: nodes on two orbits, every 60 degrees, offset by
 * half a step, wired into a zigzag band (the plan of a geodesic dome). No
 * node at the top, where the layer's title sits in the boundary.
 */
const INNER = [0, 60, 120, 180, 240, 300];
const OUTER = [30, 90, 150, 210, 330];

export const LANDSCAPE: SysLayout = {
  ref: [1440, 655],
  bar: { aspect: 2.2, min: 0.06, max: 0.14 },
  markW: 200,
  fit: [600, 318],
  core: [-114, -40, 114, 40],
  sec: {
    arcs: { r: 128, n: 6, duty: 0.8 },
    dash: { r: 139 },
    ring: { r: 150 },
    ticks: { n: 72, r0: 150, r1: 156, l0: 145, l1: 161, every: 6 },
    bastions: { r: 172, s: 10 },
    gap: 60,
    title: "01 · SECURITY",
    tags: [
      { to: [0, 66], l: "SECURITY CONSULTING", align: 1 },
      { to: [0, 80], l: "AWS / CLOUD SECURITY", align: 1 },
    ],
  },
  int: {
    orbits: [
      { r: 186, a: INNER },
      { r: 216, a: OUTER },
    ],
    boundary: { r: 246, r2: 253 },
    gate: { w: 12, h: 22 },
    gap: 78,
    title: "02 · INTELLIGENCE",
    tags: [
      { at: [-186, -186], to: [-236, -262], l: "LLM INTEGRATION", align: 2 },
      { at: [186, -186], to: [236, -262], l: "APACHE ICEBERG / TRINO", align: 0 },
      { at: [186, 186], to: [236, 262], l: "AI STRATEGY", align: 0 },
    ],
  },
  pro: {
    board: [560, 296],
    inset: 12,
    gap: 60,
    title: "03 · PRODUCT",
    devices: [
      { kind: "phone", c: [-468, -36], w: 84, h: 172 },
      { kind: "phone", c: [-364, -36], w: 84, h: 172 },
      { kind: "web", c: [-416, 186], w: 208, h: 100 },
      { kind: "web", c: [416, -186], w: 208, h: 100 },
      { kind: "phone", c: [364, 36], w: 84, h: 172 },
      { kind: "phone", c: [468, 36], w: 84, h: 172 },
    ],
    tags: [
      { to: [-416, 70], l: "iOS / SWIFT / SWIFTUI", align: 1 },
      { to: [416, -122], l: "WEBSITES & WEB APPS", align: 1 },
      { to: [416, 142], l: "CONCEPT TO APP STORE", align: 1 },
    ],
  },
  links: [
    // The core into the dial.
    { p: [[-114, 0], [-128, 0]], k: [0, 1] },
    { p: [[114, 0], [128, 0]], k: [0, 1] },
    // The bastions out through the gates.
    { p: [[127, 127], [166, 166]], k: [1, 2], arrow: 1 },
    { p: [[-127, -127], [-166, -166]], k: [1, 2], arrow: 1 },
    { p: [[127, -127], [166, -166]], k: [1, 2], arrow: 1 },
    { p: [[-127, 127], [-166, 166]], k: [1, 2], arrow: 1 },
    // The gates out to the products.
    { p: [[190, -190], [206, -206], [312, -206]], k: [2, 3, 3], arrow: 1 },
    { p: [[190, 190], [206, 206], [288, 206], [288, 36], [320, 36]], k: [2, 3, 3, 3, 3], arrow: 1 },
    { p: [[-190, -190], [-206, -206], [-288, -206], [-288, -36], [-320, -36]], k: [2, 3, 3, 3, 3], arrow: 1 },
    { p: [[-190, 190], [-206, 206], [-312, 206]], k: [2, 3, 3], arrow: 1 },
  ],
  exits: [
    [[-560, -150], [-1100, -150]],
    [[-560, 120], [-640, 120], [-640, 360], [-1100, 360]],
    [[560, 150], [1100, 150]],
    [[560, -110], [660, -110], [660, -420], [1100, -420]],
    [[-220, -296], [-220, -720]],
    [[220, 296], [220, 720]],
  ],
  ring: {
    boxes: [
      { c: [-668, -222], w: 104, h: 26 },
      { c: [-676, 228], w: 92, h: 26 },
      { c: [664, 40], w: 100, h: 26 },
      { c: [672, -250], w: 96, h: 26 },
      { c: [660, 262], w: 110, h: 26 },
    ],
    buses: [
      { p: [[-560, -222], [-616, -222]], n: 3, gap: 6 },
      { p: [[-560, 228], [-630, 228]], n: 4, gap: 5 },
      { p: [[560, 40], [614, 40]], n: 3, gap: 6 },
      { p: [[560, 262], [605, 262]], n: 2, gap: 7 },
    ],
  },
  slate: { w: 860, th: 92, rh: 64, rows: [[132, 252, 150, 166]] },
  fs: { hud: 10, small: 7.5, layer: 10, cap: 10, slate: 42 },
};

export const PORTRAIT: SysLayout = {
  ref: [390, 743],
  bar: { aspect: 0, min: 0.06, max: 0.06 },
  markW: 124,
  fit: [190, 360],
  core: [-72, -26, 72, 26],
  sec: {
    arcs: { r: 82, n: 6, duty: 0.8 },
    dash: { r: 89 },
    ring: { r: 96 },
    ticks: { n: 48, r0: 96, r1: 100, l0: 93, l1: 104, every: 6 },
    bastions: { r: 111, s: 7 },
    gap: 44,
    title: "01 · SECURITY",
    tags: [
      { to: [0, 42], l: "SECURITY CONSULTING", align: 1 },
      { to: [0, 53], l: "AWS / CLOUD SECURITY", align: 1 },
    ],
  },
  int: {
    orbits: [
      { r: 121, a: INNER },
      { r: 141, a: OUTER },
    ],
    boundary: { r: 160, r2: 165 },
    gate: { w: 8, h: 15 },
    gap: 58,
    title: "02 · INTELLIGENCE",
    tags: [
      { to: [0, 188], l: "AI STRATEGY · LLM INTEGRATION", align: 1 },
      { to: [0, 200], l: "APACHE ICEBERG / TRINO", align: 1 },
    ],
  },
  pro: {
    board: [182, 346],
    inset: 9,
    gap: 44,
    title: "03 · PRODUCT",
    devices: [
      { kind: "phone", c: [-46, -262], w: 58, h: 118 },
      { kind: "phone", c: [46, -262], w: 58, h: 118 },
      { kind: "web", c: [0, 262], w: 276, h: 92 },
    ],
    tags: [
      { to: [0, -190], l: "iOS / SWIFT / SWIFTUI", align: 1 },
      { to: [0, 322], l: "WEBSITES & WEB APPS", align: 1 },
    ],
  },
  links: [
    { p: [[-72, 0], [-82, 0]], k: [0, 1] },
    { p: [[72, 0], [82, 0]], k: [0, 1] },
    { p: [[81, 81], [107, 107]], k: [1, 2], arrow: 1 },
    { p: [[-81, -81], [-107, -107]], k: [1, 2], arrow: 1 },
    { p: [[81, -81], [107, -107]], k: [1, 2], arrow: 1 },
    { p: [[-81, 81], [-107, 107]], k: [1, 2], arrow: 1 },
    { p: [[-124, -124], [-134, -134], [-134, -262], [-75, -262]], k: [2, 3, 3, 3], arrow: 1 },
    { p: [[124, -124], [134, -134], [134, -262], [75, -262]], k: [2, 3, 3, 3], arrow: 1 },
    { p: [[-124, 124], [-134, 134], [-134, 216]], k: [2, 3, 3], arrow: 1 },
    { p: [[124, 124], [134, 134], [134, 216]], k: [2, 3, 3], arrow: 1 },
  ],
  exits: [
    [[0, -346], [0, -620]],
    [[0, 346], [0, 620]],
    [[-182, -40], [-420, -40]],
    [[182, 60], [420, 60]],
  ],
  ring: { boxes: [], buses: [] },
  slate: { w: 340, th: 58, rh: 46, rows: [[124, 216], [124, 216]] },
  fs: { hud: 9, small: 6.5, layer: 8.5, cap: 8.5, slate: 22 },
};
