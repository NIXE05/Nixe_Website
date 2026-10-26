import {
  easeInOut,
  easeOut,
  figure,
  lerp,
  restExtents,
  seg,
  smooth,
  tmp3,
  unitCircle,
  type Fit,
  type Frame,
  type Painter,
  type View,
} from "./engine";

/**
 * 04 · Websites. A web page built from its drawing, the way a browser builds
 * one, and the page is this site's own front page: the panel's copy tells
 * the visitor they are scrolling the proof, and the address bar says where.
 * The window and its grid come first, then the DOM, lifted box by box into
 * the inspector's 3D view (every element standing on its parent at its own
 * depth), then brought down flat into the page. A cursor presses the call to
 * action, the page loads across the top, and the paint runs down the
 * viewport: the headline inks, the button fills solid, the image's
 * placeholder cross has closed into the X, and the Work plate lights up
 * under the night hero. Wireframe to live.
 *
 * nixe.in's front page, abstracted: the constructed mark (lib/mark.ts) and
 * five links in the nav, the coordinates under it, a three-line headline,
 * the lede, a solid button and an outline one (square, as the site's are),
 * the system on the right with the X at its core, the hero's base rail, then
 * the Work plate: its index and headline, two featured cards with the
 * product in their wells, two smaller cards on their side, and the ask under
 * them, all borderless.
 * Words are runs and blocks, never text, so the drawing stays true when the
 * copy changes. No client, no product, no numbers.
 *
 * Build order (b 0 → 1):
 *   0.00  the window, its toolbar and its address bar
 *   0.06  the twelve-column grid drops into the viewport
 *   0.10  the page tips back like a desk
 *   0.14  the DOM stands up off it: sections, then blocks, then their
 *         content, each drafted at its depth with its sides down to its parent
 *   0.30  the image's placeholder cross; from 0.38 it closes into the X, and
 *         the platforms and the trust dome are drafted round it
 *   0.50  the stack comes down, the page stands up, the camera comes round
 *   0.64  a cursor comes in and presses the call to action (0.78)
 *   0.79  the next page loads across the top; the paint runs down (0.82)
 *
 * Held, the page in the window scrolls when the visitor does (as the plate
 * moves on, so does the page), under a nav that stays put and condenses into
 * a pill the way this site's own does, its progress hairline along the
 * pill's foot. Under the pointer it answers like the browser's inspector; a
 * tap reloads it. X-ray lifts the DOM back up.
 */

/** The page, in its own CSS px: a 1280 × 800 viewport onto a taller
 *  document, under a toolbar BAR tall. */
const VW = 1280;
const VH = 800;
const BAR = 72;
const DOC_H = 1600;
const SCROLL_MAX = DOC_H - VH;
/** World units per page px, and the window's vertical centre in viewport
 *  px (toolbar included), so the window is centred on the origin. */
const PX = 2.4 / VW;
const CY = (VH - BAR) / 2;
/** World z between DOM levels in the inspector's view. */
const DZ = 0.2;
/** How long one element takes to draft, in b. */
const DRAFT = 0.07;

const REST_YAW = -0.22;
const REST_PITCH = 0.1;
const REST_DIST = 5.4;
const ORBIT = 0.24;
/** The inspector's view: the page tipped back like a desk, the camera
 *  turned and a little above it, so the DOM stands up off the page. */
const EX_TILT = 0.95;
const EX_YAW = -0.5;
const EX_PITCH = 0.2;
const LABEL_COL = 150;
const FIG_NUM = "FIG. 04";
const FIG_NAME = "CRAFTED TO THE SCROLL";

/* ─── The page ─── */

/** What an element is, which decides how it reads once the page is live. */
const K_SECTION = 0; // a plate: a faint edge on the night hero, lit by `fill` on the Work plate
const K_BLOCK = 1; // a layout box: invisible once live
const K_CARD = 2; // a surface: lit and borderless once live, as the Work cards are
const K_TEXT = 3; // a text element: only its runs show once live
const K_HEAD = 4; // a headline: its words drafted as outlines, then inked
const K_BUTTON = 5; // square, as the site's are; the solid one fills
const K_CANVAS = 6; // the hero's 3D canvas: a placeholder cross, then the system
const K_ICON = 7; // a small mark: keeps its outline
const K_MARK = 8; // the NIXE mark: its centre-lines, then its ink

/** Outline strength per kind, while it is a drawing and once it is live. */
const A_DRAW = [0.3, 0.45, 0.7, 0.2, 0.2, 0.7, 0.7, 0.7, 0];
const A_LIVE = [0.1, 0, 0, 0, 0, 0.75, 0.04, 0.7, 0];

type El = {
  tag: string;
  /** Rect in document px (y down). The nav's are laid out per frame. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
  /** DOM depth: 1 for a section, up to 4 for a button's label. */
  d: number;
  kind: number;
  /** Where in the build it is drafted. */
  s: number;
  /** The nav: fixed to the viewport, so it never scrolls. */
  fixed: boolean;
  /** Runs of type: x0, x1, y, class (0 body, 1 mono, 2 rule). */
  runs: number[];
  /** A headline's words, as blocks: x0, x1, y0, y1 each. */
  words: number[];
  aDraw: number;
  aLive: number;
  /** How much light the surface holds once live. */
  fill: number;
  /** The solid button: it fills once live. */
  solid: boolean;
  /** Its label, cut out of the fill once live, so it reads dark on light. */
  cut: boolean;
  /** The inspector's tooltip, and the nav's once it is a pill. */
  badge: string;
  badgeC: string;
};

const ELS: El[] = [];
const badgeOf = (e: El) => `${e.tag} · ${Math.round(e.x1 - e.x0)} × ${Math.round(e.y1 - e.y0)}`;
function el(
  tag: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  d: number,
  kind: number,
  s: number,
  o: {
    r?: number;
    runs?: number[];
    words?: number[];
    fixed?: boolean;
    aDraw?: number;
    aLive?: number;
    fill?: number;
    solid?: boolean;
    cut?: boolean;
  } = {},
): El {
  const e: El = {
    tag,
    x0,
    y0,
    x1,
    y1,
    r: o.r ?? 0,
    d,
    kind,
    s,
    fixed: !!o.fixed,
    runs: o.runs ?? [],
    words: o.words ?? [],
    aDraw: o.aDraw ?? A_DRAW[kind],
    aLive: o.aLive ?? A_LIVE[kind],
    fill: o.fill ?? 0,
    solid: !!o.solid,
    cut: !!o.cut,
    badge: "",
    badgeC: "",
  };
  e.badge = e.badgeC = badgeOf(e);
  ELS.push(e);
  return e;
}

// The nav, fixed: the mark and five links, placed per frame by `layoutNav`.
const NAV = el("nav", 0, 0, VW, 68, 1, K_SECTION, 0.15, { fixed: true });
const NAV_MARK = el("a.logo", 0, 0, 52, 15, 2, K_MARK, 0.22, { fixed: true });
const NAV_LINK_W = [36, 70, 62, 44, 62];
const NAV_LINKS = NAV_LINK_W.map((w, i) =>
  el("a", 0, 0, w, 12, 2, K_TEXT, 0.24 + i * 0.012, { fixed: true, runs: [0, 0, 0, 1] }),
);

// The hero, on the night ground: the coordinates under the nav, the copy, the
// system on the right and the base rail.
const HERO = el("section#hero", 0, 0, VW, 760, 1, K_SECTION, 0.15);
el("div", 80, 86, 1200, 98, 2, K_TEXT, 0.27, { runs: [80, 236, 92, 1, 1044, 1200, 92, 1] });
el("div", 80, 184, 640, 520, 2, K_BLOCK, 0.2);
const H1 = el("h1", 80, 196, 636, 360, 3, K_HEAD, 0.27, {
  words: [80, 448, 196, 240, 466, 636, 196, 240, 80, 216, 256, 300, 234, 608, 256, 300, 80, 352, 316, 360],
});
el("p", 80, 390, 560, 430, 3, K_TEXT, 0.3, { runs: [80, 552, 398, 0, 80, 492, 422, 0] });
const CTA = el("a.button", 80, 462, 336, 510, 3, K_BUTTON, 0.33, { solid: true });
el("span", 108, 480, 308, 492, 4, K_TEXT, 0.4, { runs: [108, 308, 486, 1], cut: true });
el("a.button", 348, 462, 500, 510, 3, K_BUTTON, 0.35);
el("span", 376, 480, 472, 492, 4, K_TEXT, 0.41, { runs: [376, 472, 486, 1] });
const CANVAS = el("canvas", 660, 104, 1220, 690, 2, K_CANVAS, 0.23);
el("div", 80, 700, 1200, 736, 2, K_TEXT, 0.29, { runs: [80, 1200, 702, 2, 80, 250, 724, 1, 940, 1200, 724, 1] });

// The Work plate under it, light: its index and headline; two featured cards
// side by side, each an image well with the product standing in it (an app
// window; three phones) over a title and two lines; two smaller cards on their
// side, a thumbnail beside the copy; and the ask, a line and a solid button.
el("section#work", 0, 760, VW, DOC_H, 1, K_SECTION, 0.17, { fill: 0.075, aLive: 0 });
el("span", 80, 808, 186, 820, 2, K_TEXT, 0.29, { runs: [80, 186, 814, 1] });
el("h2", 80, 836, 470, 868, 2, K_HEAD, 0.31, { words: [80, 290, 836, 868, 306, 470, 836, 868] });
for (let i = 0; i < 2; i++) {
  const x = 80 + i * 568;
  el("article", x, 900, x + 552, 1266, 2, K_CARD, 0.22 + i * 0.02, { r: 12, fill: 0.05 });
  el("div", x, 900, x + 552, 1128, 3, K_CARD, 0.3 + i * 0.02, { r: 12, fill: 0.04, aDraw: 0.45 });
  if (i === 0) el("img", x + 64, 936, x + 488, 1128, 4, K_ICON, 0.37, { r: 8 });
  else
    for (const [cx, top] of [
      [x + 166, 958],
      [x + 276, 934],
      [x + 386, 958],
    ])
      el("img", cx - 40, top, cx + 40, top + 170, 4, K_ICON, 0.38 + (cx - x) * 0.0001, { r: 14 });
  el("h3", x + 24, 1156, x + 220, 1168, 3, K_TEXT, 0.34 + i * 0.02, { runs: [x + 24, x + 220, 1162, 1] });
  el("p", x + 24, 1182, x + 512, 1220, 3, K_TEXT, 0.36 + i * 0.02, {
    runs: [x + 24, x + 500, 1190, 0, x + 24, x + 380, 1212, 0],
  });
}
for (let i = 0; i < 2; i++) {
  const x = 80 + i * 568;
  el("article", x, 1290, x + 552, 1430, 2, K_CARD, 0.26 + i * 0.02, { r: 12, fill: 0.05 });
  el("div", x, 1290, x + 200, 1430, 3, K_CARD, 0.32 + i * 0.02, { r: 12, fill: 0.04, aDraw: 0.45 });
  el("img", x + 76, 1336, x + 124, 1384, 4, K_ICON, 0.39 + i * 0.02, { r: 12 });
  el("h3", x + 224, 1318, x + 380, 1330, 3, K_TEXT, 0.35 + i * 0.02, { runs: [x + 224, x + 380, 1324, 1] });
  el("p", x + 224, 1344, x + 528, 1382, 3, K_TEXT, 0.37 + i * 0.02, {
    runs: [x + 224, x + 520, 1352, 0, x + 224, x + 440, 1374, 0],
  });
}
el("div", 80, 1478, 700, 1526, 2, K_TEXT, 0.33, { runs: [80, 560, 1502, 2] });
el("a.button", 1000, 1478, 1200, 1526, 3, K_BUTTON, 0.35, { solid: true });
el("span", 1028, 1496, 1172, 1508, 4, K_TEXT, 0.41, { runs: [1028, 1172, 1502, 1], cut: true });

/** The nav condenses into a floating pill once the page has scrolled, as
 *  this site's does: inset from the viewport's edges, its corners rounded,
 *  a rim of its own, the mark a size smaller. */
function layoutNav(c: number): void {
  const x0 = lerp(0, 16, c);
  const x1 = lerp(VW, VW - 16, c);
  const y0 = lerp(0, 14, c);
  const y1 = lerp(68, 66, c);
  const my = (y0 + y1) / 2;
  NAV.x0 = x0;
  NAV.x1 = x1;
  NAV.y0 = y0;
  NAV.y1 = y1;
  NAV.r = 10 * c;
  NAV.aLive = lerp(0.1, 0.5, c);
  const pad = lerp(40, 14, c);
  const mh = lerp(15, 12.5, c);
  NAV_MARK.x0 = x0 + pad;
  NAV_MARK.x1 = NAV_MARK.x0 + mh * 3.45;
  NAV_MARK.y0 = my - mh / 2;
  NAV_MARK.y1 = my + mh / 2;
  let x = x1 - pad - 20;
  for (let i = NAV_LINKS.length - 1; i >= 0; i--) {
    const L = NAV_LINKS[i];
    L.x1 = x;
    L.x0 = x - NAV_LINK_W[i];
    L.y0 = my - 6;
    L.y1 = my + 6;
    L.runs[0] = L.x0;
    L.runs[1] = L.x1;
    L.runs[2] = my;
    x = L.x0 - 40;
  }
}
// The inspector's tooltips for the nav, as a pill and as a bar.
layoutNav(1);
for (const e of ELS) if (e.fixed) e.badgeC = badgeOf(e);
layoutNav(0);
for (const e of ELS) if (e.fixed) e.badge = badgeOf(e);

/**
 * The constructed mark (lib/mark.ts), in its own units (cap 100): its
 * centre-lines as segments (x0, y0, x1, y1), and its ink as quads clipped to
 * the cap band, which is what squares the N's apexes and the X's ends.
 * Strokes 21 wide; the X's at ∠32.6°. Quads 4 and 5 are the X.
 */
const MARK_SKEL = [
  10.5, 100, 10.5, 0, 10.5, 0, 71.5, 100, 71.5, 100, 71.5, 0,
  126.5, 0, 126.5, 100,
  175.5, 0, 239.5, 100, 239.5, 0, 175.5, 100,
  288.5, 0, 288.5, 100, 278, 9.5, 345, 9.5, 278, 50, 339, 50, 278, 90.5, 345, 90.5,
];
const MARK_INK = [
  0, 0, 21, 0, 21, 100, 0, 100,
  0, 0, 22.8, 0, 82, 100, 59.2, 100,
  61, 0, 82, 0, 82, 100, 61, 100,
  116, 0, 137, 0, 137, 100, 116, 100,
  163, 0, 188, 0, 252, 100, 227, 100,
  227, 0, 252, 0, 188, 100, 163, 100,
  278, 0, 299, 0, 299, 100, 278, 100,
  278, 0, 345, 0, 345, 19, 278, 19,
  278, 40.5, 339, 40.5, 339, 59.5, 278, 59.5,
  278, 81, 345, 81, 345, 100, 278, 100,
];

/* ─── The system: the hero's centrepiece, after its 3D original. Three
       platforms, the trust dome on the top one, and the X at its core. ─── */

const SYS_X = 940;
const NODE_Y = 352;
/** Mark units to page px, for the X: cap 100 → 132 px. */
const X_K = 1.32;
const X_OX = SYS_X - 207.5 * X_K;
const X_OY = NODE_Y - 50 * X_K;
/** The image placeholder's cross, corner to corner inside the canvas, and
 *  the X's centre-lines it closes into, stroke for stroke. */
const CROSS = [672, 116, 1208, 678, 1208, 116, 672, 678];
const XCL = [
  X_OX + 175.5 * X_K, X_OY, X_OX + 239.5 * X_K, X_OY + 100 * X_K,
  X_OX + 239.5 * X_K, X_OY, X_OX + 175.5 * X_K, X_OY + 100 * X_K,
];
/** The platforms as the hero's camera sees them: the top one whole, the two
 *  below it where they show, and the posts between. */
const PLAT_1 = [712, 478, 940, 414, 1168, 478, 940, 542, 712, 478];
const PLAT_2 = [712, 548, 940, 612, 1168, 548];
const PLAT_3 = [712, 618, 940, 682, 1168, 618];
const POSTS = [712, 478, 712, 618, 940, 542, 940, 682, 1168, 478, 1168, 618];
/** The dome over the top platform, and its rim on it. */
const DOME: number[] = [];
for (let i = 0; i <= 20; i++) {
  const a = Math.PI * (1 - i / 20);
  DOME.push(SYS_X + 168 * Math.cos(a), 478 - 248 * Math.sin(a));
}
const RIM: number[] = [];
for (let i = 0; i <= 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  RIM.push(SYS_X - 168 * Math.cos(a), 478 + 46 * Math.sin(a));
}

/** The hero's screen corners, as the site draws them. */
const CORNERS = [
  36, 98, 36, 84, 50, 84,
  1230, 84, 1244, 84, 1244, 98,
  36, 730, 36, 744, 50, 744,
  1230, 744, 1244, 744, 1244, 730,
];
/** The toolbar's back and forward. */
const BACK = [8, -8, 0, 0, 8, 8];
const FWD = [0, -8, 8, 0, 0, 8];
/** A pointer, tip at the origin, in page px. */
const ARROW = [0, 0, 0, 31, 7.5, 24, 12.5, 35, 17.5, 33, 12.5, 22, 22, 22, 0, 0];
/** Where the cursor presses, on the solid button. */
const PRESS = { x: 196, y: 490 };
/** Runs by class (body, mono, rule): stroke width, and strength while a
 *  drawing and once live. */
const W_RUN = [1.2, 1.7, 0.8];
const RUN_DRAW = [0.55, 0.6, 0.3];
const RUN_LIVE = [0.62, 0.8, 0.32];
const GRID_COLS = 12;
const COL_W = (VW - 160 - (GRID_COLS - 1) * 24) / GRID_COLS;

/** Callouts, top to bottom in the label column, each with the document
 *  point its leader runs to and the element that point sits on. */
const CALLOUTS: { text: string; x: number; y: number; on: El | null; s: number }[] = [
  { text: "GRID · 12 COL", x: VW - 80, y: 0, on: null, s: 0.1 },
  { text: "LAYOUT", x: VW, y: 380, on: HERO, s: 0.18 },
  { text: "TYPE", x: 636, y: 218, on: H1, s: 0.3 },
  { text: "3D · WEBGL", x: 1220, y: 400, on: CANVAS, s: 0.36 },
  { text: "CALL TO ACTION", x: 336, y: 486, on: CTA, s: 0.4 },
];

/* ─── Framing ─── */

const YAWS = [REST_YAW - ORBIT / 2, REST_YAW, REST_YAW + ORBIT / 2];
/** The window over the whole hold orbit, at scale 1. */
const EXT = (() => {
  const pts: number[] = [];
  const top = (CY + BAR) * PX;
  const bot = (CY - VH) * PX;
  for (const x of [-VW / 2, VW / 2]) for (const y of [top, bot]) pts.push(x * PX, y, 0);
  return restExtents(YAWS, REST_PITCH, REST_DIST, pts);
})();
/** The lowest the call to action's foot reaches over the orbit, at scale 1.
 *  The fit keeps it above the giant title. */
const CTA_B = restExtents(YAWS, REST_PITCH, REST_DIST, [
  (CTA.x0 - VW / 2) * PX, (CY - CTA.y1) * PX, 0,
  (CTA.x1 - VW / 2) * PX, (CY - CTA.y1) * PX, 0,
]).b;

/**
 * The biggest window that fits [x0, x1] × [y0, y1] with its call to
 * action's foot no lower than yc. `low` puts it as low and as far right as
 * that allows, down into the corner a short title leaves; otherwise it is
 * centred.
 */
function fitWindow(x0: number, x1: number, y0: number, y1: number, yc: number, low: boolean, out: Fit): void {
  const e = EXT;
  const k = Math.max(1, Math.min((x1 - x0) / (e.r - e.l), (y1 - y0) / (e.b - e.t), (yc - y0) / (CTA_B - e.t)));
  out.k = k;
  if (low) {
    out.x = x1 - e.r * k;
    out.y = Math.min(y1 - e.b * k, yc - CTA_B * k);
  } else {
    out.x = (x0 + x1) / 2 - ((e.l + e.r) / 2) * k;
    out.y = Math.min((y0 + y1) / 2 - ((e.t + e.b) / 2) * k, yc - CTA_B * k);
  }
}

/* ─── Scratch ─── */

/** One polyline in viewport px (x, y), stride 2, and a second for clipping. */
const PB = new Float32Array(48 * 2);
const PC = new Float32Array(48 * 2);
let NP = 0;
const C20 = unitCircle(20);
const ARC = 4;
const ARC_C = new Float32Array(ARC + 1);
const ARC_S = new Float32Array(ARC + 1);
for (let i = 0; i <= ARC; i++) {
  ARC_C[i] = Math.cos((i / ARC) * (Math.PI / 2));
  ARC_S[i] = Math.sin((i / ARC) * (Math.PI / 2));
}
const P = tmp3();
const Q = tmp3();
const TIP = tmp3();
const QD = new Float32Array(8);
const FIT: Fit = { k: 1, x: 0, y: 0 };

/** Per-frame state the helpers share. */
let V: View;
/** The page's tilt back about its horizontal axis, as cos and sin. */
let TC = 1;
let TS = 0;
let SCROLL = 0;
let EXPLODE = 1;
let SCAN = Infinity;
let B = 1;
/** A tap's reload, 0 → 1, or -1. */
let RELOAD = -1;
/** The rows content may use: scrolling content passes under a full nav bar,
 *  and only the viewport shows. */
let CLIP_LO = 0;

/** Inspector state: how present the hover readout is, eased by time. */
const INSP = { k: 0, el: -1, lastT: 0 };

/** Viewport px (y down from the viewport's top) at height z off the page →
 *  screen. Tipped back, the page's top recedes and its levels stand up. */
function pt(x: number, y: number, z: number, out: Float32Array): Float32Array {
  const v = (CY - y) * PX;
  return V.pt((x - VW / 2) * PX, v * TC + z * TS, z * TC - v * TS, out);
}

function put(x: number, y: number): void {
  PB[NP * 2] = x;
  PB[NP * 2 + 1] = y;
  NP++;
}

/** A rounded rectangle into PB, clockwise from the left end of its top edge
 *  and closed there, so a plotter draws it the way a hand would. */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number): number {
  NP = 0;
  r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  if (r < 0.5) {
    put(x0, y0);
    put(x1, y0);
    put(x1, y1);
    put(x0, y1);
    put(x0, y0);
    return NP;
  }
  put(x0 + r, y0);
  for (let i = 0; i <= ARC; i++) put(x1 - r + ARC_S[i] * r, y0 + r - ARC_C[i] * r);
  for (let i = 0; i <= ARC; i++) put(x1 - r + ARC_C[i] * r, y1 - r + ARC_S[i] * r);
  for (let i = 0; i <= ARC; i++) put(x0 + r - ARC_S[i] * r, y1 - r + ARC_C[i] * r);
  for (let i = 0; i <= ARC; i++) put(x0 + r - ARC_C[i] * r, y0 + r - ARC_S[i] * r);
  return NP;
}

function ring(cx: number, cy: number, r: number): number {
  NP = 0;
  const n = C20.length / 3;
  for (let i = 0; i < n; i++) put(cx + C20[i * 3 + 1] * r, cy - C20[i * 3] * r);
  return NP;
}

/** A polyline from a flat list, shifted by (dx, dy) and scaled by s. */
function poly(src: number[], dx: number, dy: number, s = 1, from = 0, to = src.length): number {
  NP = 0;
  for (let i = from; i < to; i += 2) put(dx + src[i] * s, dy + src[i + 1] * s);
  return NP;
}

/** The parameter window [T0, T1] of a segment that `clip1` narrows. */
let T0 = 0;
let T1 = 1;
function clip1(a: number, d: number, lo: number, hi: number): boolean {
  if (d === 0) return a >= lo && a <= hi;
  let ta = (lo - a) / d;
  let tb = (hi - a) / d;
  if (ta > tb) {
    const sw = ta;
    ta = tb;
    tb = sw;
  }
  if (ta > T0) T0 = ta;
  if (tb < T1) T1 = tb;
  return T0 < T1;
}

/**
 * Append PB's first n points to the open path at height z, drawing only the
 * first `t` of it by parameter and only the part inside the window: rows lo
 * to hi (the viewport, which content scrolls through) and its columns.
 * Returns true when it stopped part-way with its tip in view, at TIP, for a
 * plotter head.
 */
function trace(p: Painter, n: number, t: number, z: number, lo: number, hi: number): boolean {
  if (t <= 0 || n < 2) return false;
  const f = t >= 1 ? n - 1 : t * (n - 1);
  const whole = Math.floor(f);
  let pen = false;
  let tip = false;
  for (let i = 0; i < n - 1 && i <= whole; i++) {
    const ax = PB[i * 2];
    const ay = PB[i * 2 + 1];
    let bx = PB[i * 2 + 2];
    let by = PB[i * 2 + 3];
    const last = i === whole;
    if (last) {
      const r = f - whole;
      if (r <= 0) break;
      bx = ax + (bx - ax) * r;
      by = ay + (by - ay) * r;
    }
    const dx = bx - ax;
    const dy = by - ay;
    T0 = 0;
    T1 = 1;
    if (!clip1(ay, dy, lo, hi) || !clip1(ax, dx, -1, VW + 1)) {
      pen = false;
      continue;
    }
    if (!pen || T0 > 0) {
      pt(ax + dx * T0, ay + dy * T0, z, P);
      p.mv(P[0], P[1]);
    }
    pt(ax + dx * T1, ay + dy * T1, z, Q);
    p.ln(Q[0], Q[1]);
    pen = T1 >= 1;
    if (last && T1 >= 1) {
      TIP[0] = Q[0];
      TIP[1] = Q[1];
      tip = true;
    }
  }
  return tip;
}

/** Clip PB's polygon (n points) to one side of the line x = v (axis 0) or
 *  y = v (axis 1), keeping where (coord - v) · sgn ≥ 0. */
function clipSide(n: number, axis: number, v: number, sgn: number): number {
  let m = 0;
  for (let i = 0; i < n; i++) {
    const j = i + 1 < n ? i + 1 : 0;
    const ax = PB[i * 2];
    const ay = PB[i * 2 + 1];
    const bx = PB[j * 2];
    const by = PB[j * 2 + 1];
    const da = ((axis ? ay : ax) - v) * sgn;
    const db = ((axis ? by : bx) - v) * sgn;
    if (da >= 0) {
      PC[m * 2] = ax;
      PC[m * 2 + 1] = ay;
      m++;
    }
    if (da >= 0 !== db >= 0) {
      const k = da / (da - db);
      PC[m * 2] = ax + (bx - ax) * k;
      PC[m * 2 + 1] = ay + (by - ay) * k;
      m++;
    }
  }
  for (let i = 0; i < m * 2; i++) PB[i] = PC[i];
  return m;
}

/** PB's polygon clipped to rows [lo, hi] and the window's columns: a fill
 *  must stop where the viewport does, exactly as a line does. */
function clipPB(n: number, lo: number, hi: number): number {
  n = clipSide(n, 1, lo, 1);
  if (n) n = clipSide(n, 1, hi, -1);
  if (n) n = clipSide(n, 0, 0, 1);
  if (n) n = clipSide(n, 0, VW, -1);
  return n;
}

/** Append PB's polygon (n points) to the open path at height z, closed. */
function appendPoly(p: Painter, n: number, z: number): void {
  for (let i = 0; i <= n; i++) {
    const k = i < n ? i : 0;
    pt(PB[k * 2], PB[k * 2 + 1], z, P);
    if (i === 0) p.mv(P[0], P[1]);
    else p.ln(P[0], P[1]);
  }
}

/** A lit surface: a rounded rect, filled where it is in view. */
function fillRect(p: Painter, x0: number, y0: number, x1: number, y1: number, r: number, z: number, lo: number, a: number, hot: boolean): void {
  const n = clipPB(rrect(x0, y0, x1, y1, r), lo, VH);
  if (n < 3) return;
  p.open(false);
  appendPoly(p, n, z);
  p.fill(a, hot);
}

/** Append quads (8 numbers each, in mark units) to the open path, scaled by
 *  s from the mark's origin at (ox, oy) and clipped to the rows in view. */
function appendQuads(p: Painter, q: number[], from: number, to: number, s: number, ox: number, oy: number, z: number, lo: number): void {
  for (let i = from; i < to; i += 8) {
    for (let c = 0; c < 4; c++) {
      PB[c * 2] = ox + q[i + c * 2] * s;
      PB[c * 2 + 1] = oy + q[i + c * 2 + 1] * s;
    }
    const n = clipPB(4, lo, VH);
    if (n >= 3) appendPoly(p, n, z);
  }
}

/** How far into its draft an element is. */
const draftOf = (e: El) => seg(B, e.s, e.s + DRAFT);
/** Its height: drafted on its parent's level, it rises to its own. */
const zOf = (e: El) => DZ * EXPLODE * (e.d - 1 + easeOut(draftOf(e)));
/** Its top edge in viewport px. */
const topOf = (e: El) => (e.fixed ? e.y0 : e.y0 - SCROLL);
/** The paint has reached it: 0 a drawing, 1 live. */
const liveOf = (e: El) => seg(SCAN, topOf(e), topOf(e) + 140);
const loOf = (e: El) => (e.fixed ? 0 : CLIP_LO);
/** A run or a word is typed once its element is drafted, one after another. */
const runT = (e: El, i: number) => seg(B, e.s + 0.02 + i * 0.012, e.s + 0.06 + i * 0.012);

/** Knock the open path's area out of what is already drawn: the nav's pill
 *  is opaque over the content that scrolls under it. */
function knockout(p: Painter, a: number): void {
  for (let i = 0; i < 2; i++) {
    const ctx = i === 0 ? p.c : p.g;
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = a;
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
  }
}

/** Cut the open path's stroke out of what is drawn: the solid button's
 *  label reads dark on its fill, as the site's own does. */
function cut(p: Painter, a: number, w: number): void {
  const c = p.c;
  c.globalCompositeOperation = "destination-out";
  c.globalAlpha = a;
  c.strokeStyle = "#000";
  c.lineWidth = w;
  c.stroke();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = 1;
}

/** Point-in-quad, for the inspector: the element's corners as projected. */
function inQuad(x: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const ax = QD[i * 2];
    const ay = QD[i * 2 + 1];
    const bx = QD[((i + 1) % 4) * 2];
    const by = QD[((i + 1) % 4) * 2 + 1];
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (c !== 0) {
      const s = c > 0 ? 1 : -1;
      if (sign === 0) sign = s;
      else if (s !== sign) return false;
    }
  }
  return true;
}

/** The projected corners of the part of an element that is in view, into
 *  QD; false when none of it is. */
function quadOf(e: El, z: number): boolean {
  const dy = e.fixed ? 0 : -SCROLL;
  const y0 = Math.max(e.y0 + dy, loOf(e));
  const y1 = Math.min(e.y1 + dy, VH);
  const x0 = Math.max(e.x0, 0);
  const x1 = Math.min(e.x1, VW);
  if (y1 <= y0 || x1 <= x0) return false;
  pt(x0, y0, z, P);
  QD[0] = P[0];
  QD[1] = P[1];
  pt(x1, y0, z, P);
  QD[2] = P[0];
  QD[3] = P[1];
  pt(x1, y1, z, P);
  QD[4] = P[0];
  QD[5] = P[1];
  pt(x0, y1, z, P);
  QD[6] = P[0];
  QD[7] = P[1];
  return true;
}

/** The window's corners, for X-ray's box. */
const XB_X = [0, VW, VW, 0];
const XB_Y = [-BAR, -BAR, VH, VH];

/** X-ray: the stack's bounding box and axes, as the other assemblies show
 *  theirs, but in the page's own frame, so they tip back with it. */
function xrayBox(p: Painter): void {
  const zt = DZ * EXPLODE * 4.2;
  p.open(false);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    for (let k = 0; k < 2; k++) {
      const z = k === 0 ? 0 : zt;
      pt(XB_X[i], XB_Y[i], z, P);
      pt(XB_X[j], XB_Y[j], z, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    pt(XB_X[i], XB_Y[i], 0, P);
    pt(XB_X[i], XB_Y[i], zt, Q);
    p.mv(P[0], P[1]);
    p.ln(Q[0], Q[1]);
  }
  p.stroke(0.22, 1, false, 0);
  const ox = VW / 2;
  const oy = (VH - BAR) / 2;
  for (let a = 0; a < 3; a++) {
    pt(ox, oy, 0, P);
    if (a === 0) pt(ox + 360, oy, 0, Q);
    else if (a === 1) pt(ox, oy - 240, 0, Q);
    else pt(ox, oy, zt, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.5, 1, false, 0);
    p.label(a === 0 ? "X" : a === 1 ? "Y" : "Z", Q[0] + 6, Q[1], 0.8, { hot: true });
  }
}

/** A dashed screen-space segment, appended to the open path. */
function dash(p: Painter, ax: number, ay: number, bx: number, by: number): void {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 1) return;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  for (let d = 0; d < len; d += 9) {
    const e = Math.min(len, d + 4.5);
    p.mv(ax + ux * d, ay + uy * d);
    p.ln(ax + ux * e, ay + uy * e);
  }
}

/** The solid button's flash as it is pressed (or as a tap replays it). */
function pressFlash(): number {
  const q = RELOAD >= 0 ? seg(RELOAD, 0, 0.4) : seg(B, 0.775, 0.86);
  return q > 0 && q < 1 ? 0.4 * Math.sin(Math.PI * Math.sqrt(q)) : 0;
}

/* ─── The page's passes ─── */

/** A headline: its guides and its words' outlines while it is a drawing,
 *  its words inked, solid, once the paint reaches it. */
function drawWords(p: Painter, e: El, dt: number, live: number, z: number, lo: number, dy: number): void {
  const w = e.words;
  const ga = 0.24 * dt * (1 - live);
  if (ga > 0.01) {
    // Cap and baseline, once per line, run out past the words.
    p.open(false);
    let lineY = NaN;
    for (let k = 0; k < w.length; k += 4) {
      if (w[k + 2] === lineY) continue;
      lineY = w[k + 2];
      for (let s = 0; s < 2; s++) {
        PB[0] = e.x0 - 12;
        PB[1] = PB[3] = (s === 0 ? w[k + 2] : w[k + 3]) + dy;
        PB[2] = e.x1 + 12;
        trace(p, 2, dt, z, lo, VH);
      }
    }
    p.stroke(ga, 1, false, 0);
  }
  const oa = 0.62 * (1 - live);
  for (let k = 0; k < w.length; k += 4) {
    const wt = runT(e, k / 4);
    if (wt <= 0 || oa <= 0.01) continue;
    const n = rrect(w[k], w[k + 2] + dy, w[k + 1], w[k + 3] + dy, 3);
    p.open(true);
    if (trace(p, n, wt, z, lo, VH)) p.head(TIP[0], TIP[1], 0.75);
    p.stroke(oa, 1.1, false, 0.4);
  }
  if (live > 0) {
    p.open(true);
    for (let k = 0; k < w.length; k += 4) {
      if (runT(e, k / 4) < 1) continue;
      const n = clipPB(rrect(w[k], w[k + 2] + dy, w[k + 1], w[k + 3] + dy, 3), lo, VH);
      if (n >= 3) appendPoly(p, n, z);
    }
    p.fill(0.9 * live, true);
    p.stroke(0.45 * live, 1, true, 1.1);
  }
}

/** The mark: its centre-lines drafted stroke by stroke, then its ink. */
function drawMark(p: Painter, e: El, dt: number, live: number, z: number): void {
  const s = (e.y1 - e.y0) / 100;
  const segs = MARK_SKEL.length / 4;
  const upto = dt * segs;
  const sa = 0.7 * (1 - live);
  if (sa > 0.01) {
    p.open(false);
    for (let i = 0; i < segs && i < upto; i++) {
      const r = Math.min(1, upto - i);
      const o = i * 4;
      const ax = e.x0 + MARK_SKEL[o] * s;
      const ay = e.y0 + MARK_SKEL[o + 1] * s;
      pt(ax, ay, z, P);
      pt(lerp(ax, e.x0 + MARK_SKEL[o + 2] * s, r), lerp(ay, e.y0 + MARK_SKEL[o + 3] * s, r), z, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    p.stroke(sa, 1, false, 0);
  }
  if (live > 0) {
    p.open(false);
    appendQuads(p, MARK_INK, 0, MARK_INK.length, s, e.x0, e.y0, z, -1);
    p.fill(0.95 * live, true);
  }
}

/** Outlines, lit surfaces and inked words, for the content that scrolls or
 *  for the fixed nav. */
function drawEls(p: Painter, fixed: boolean, lv: number): void {
  for (const e of ELS) {
    if (e.fixed !== fixed) continue;
    const dt = draftOf(e);
    if (dt <= 0) continue;
    const live = liveOf(e);
    const z = zOf(e);
    const lo = loOf(e);
    const dy = e.fixed ? 0 : -SCROLL;
    // Lit surfaces first, so their lines sit on them.
    if (e.fill > 0 && live > 0) fillRect(p, e.x0, e.y0 + dy, e.x1, e.y1 + dy, e.r, z, lo, e.fill * live, false);
    if (e.kind === K_MARK) {
      drawMark(p, e, dt, live, z);
      continue;
    }
    if (e.kind === K_HEAD) drawWords(p, e, dt, live, z, lo, dy);
    const oa = lerp(e.aDraw, e.aLive, live);
    if (oa > 0.01) {
      const n = rrect(e.x0, e.y0 + dy, e.x1, e.y1 + dy, e.r);
      const hot = live > 0.5 && e.aLive >= 0.6;
      p.open(true);
      if (trace(p, n, dt, z, lo, VH)) p.head(TIP[0], TIP[1], 0.8);
      p.stroke(oa * (1 - lv * 0.4), e.kind === K_SECTION ? 1 : 1.15, hot, hot ? 0.8 : 0.45);
    }
    // The solid button fills once live, and flashes as it is pressed.
    if (e.solid) {
      const fa = Math.min(1, 0.9 * live + (e === CTA ? pressFlash() : 0));
      if (fa > 0.004) fillRect(p, e.x0, e.y0 + dy, e.x1, e.y1 + dy, e.r, z, lo, fa, true);
    }
  }
}

/** Type: runs batched by class and by whether the paint has reached them;
 *  runs still being drafted are drawn on their own with a head, and a solid
 *  button's label is cut out of its fill. */
function drawRuns(p: Painter, fixed: boolean): void {
  for (let cls = 0; cls < 3; cls++) {
    for (let lit = 0; lit < 2; lit++) {
      p.open(cls < 2);
      let any = false;
      for (const e of ELS) {
        if (e.fixed !== fixed || e.runs.length === 0 || draftOf(e) <= 0) continue;
        const isLit = liveOf(e) > 0.5;
        if ((isLit ? 1 : 0) !== lit || (isLit && e.cut)) continue;
        const z = zOf(e);
        const dy = e.fixed ? 0 : -SCROLL;
        const lo = loOf(e);
        for (let k = 0; k < e.runs.length; k += 4) {
          if (e.runs[k + 3] !== cls || runT(e, k / 4) < 1) continue;
          PB[0] = e.runs[k];
          PB[1] = PB[3] = e.runs[k + 2] + dy;
          PB[2] = e.runs[k + 1];
          trace(p, 2, 1, z, lo, VH);
          any = true;
        }
      }
      if (any) p.stroke(lit ? RUN_LIVE[cls] : RUN_DRAW[cls], W_RUN[cls], lit === 1 && cls < 2, lit ? 0.6 : 0.3);
    }
  }
  for (const e of ELS) {
    if (e.fixed !== fixed || e.runs.length === 0 || draftOf(e) <= 0) continue;
    const z = zOf(e);
    const dy = e.fixed ? 0 : -SCROLL;
    const lo = loOf(e);
    if (e.cut && liveOf(e) > 0.5) {
      p.open(false);
      for (let k = 0; k < e.runs.length; k += 4) {
        PB[0] = e.runs[k];
        PB[1] = PB[3] = e.runs[k + 2] + dy;
        PB[2] = e.runs[k + 1];
        trace(p, 2, 1, z, lo, VH);
      }
      cut(p, p.alpha, W_RUN[1] + 0.6);
      continue;
    }
    for (let k = 0; k < e.runs.length; k += 4) {
      const rt = runT(e, k / 4);
      if (rt <= 0 || rt >= 1) continue;
      PB[0] = e.runs[k];
      PB[1] = PB[3] = e.runs[k + 2] + dy;
      PB[2] = e.runs[k + 1];
      p.open(true);
      if (trace(p, 2, rt, z, lo, VH)) p.head(TIP[0], TIP[1], 0.75);
      p.stroke(0.7, W_RUN[e.runs[k + 3]], false, 0.4);
    }
  }
}

/** One of the system's lines, drafted with a head. */
function sysLine(p: Painter, src: number[], tt: number, z: number, dy: number, live: number): void {
  if (tt <= 0) return;
  const n = poly(src, 0, dy);
  p.open(true);
  if (trace(p, n, tt, z, CLIP_LO, VH)) p.head(TIP[0], TIP[1], 0.8);
  p.stroke(lerp(0.55, 0.85, live), 1.15, live > 0.5, lerp(0.5, 0.9, live));
}

/** The system in the hero's canvas: the placeholder cross closes into the
 *  X, the platforms and the dome are drafted round it, and once the paint
 *  passes, the X is inked and its node lit. */
function drawSystem(p: Painter, t: number): void {
  const z = zOf(CANVAS) + DZ * EXPLODE;
  const dy = -SCROLL;
  const live = seg(SCAN, X_OY + dy, X_OY + dy + 140);
  const xT = seg(B, 0.3, 0.36);
  const m = easeInOut(seg(B, 0.38, 0.48));
  if (xT > 0) {
    for (let s = 0; s < 2; s++) {
      const o = s * 4;
      PB[0] = lerp(CROSS[o], XCL[o], m);
      PB[1] = lerp(CROSS[o + 1], XCL[o + 1], m) + dy;
      PB[2] = lerp(CROSS[o + 2], XCL[o + 2], m);
      PB[3] = lerp(CROSS[o + 3], XCL[o + 3], m) + dy;
      p.open(true);
      if (trace(p, 2, xT, z, CLIP_LO, VH)) p.head(TIP[0], TIP[1], 0.8);
      p.stroke(lerp(0.45, 0.8, m) * (1 - 0.5 * live), lerp(1, 1.3, m), m >= 1, 0.9 * m);
    }
  }
  sysLine(p, PLAT_1, seg(B, 0.4, 0.46), z, dy, live);
  sysLine(p, PLAT_2, seg(B, 0.42, 0.47), z, dy, live);
  sysLine(p, PLAT_3, seg(B, 0.44, 0.49), z, dy, live);
  const postT = seg(B, 0.46, 0.5);
  if (postT > 0) {
    p.open(true);
    for (let i = 0; i < POSTS.length; i += 4) {
      poly(POSTS, 0, dy, 1, i, i + 4);
      trace(p, 2, postT, z, CLIP_LO, VH);
    }
    p.stroke(lerp(0.4, 0.6, live), 1, live > 0.5, 0.5);
  }
  sysLine(p, RIM, seg(B, 0.43, 0.49), z, dy, live);
  sysLine(p, DOME, seg(B, 0.45, 0.53), z, dy, live);
  if (live > 0) {
    p.open(false);
    appendQuads(p, MARK_INK, 32, 48, X_K, X_OX, X_OY + dy, z, CLIP_LO);
    p.fill(0.92 * live, true);
    const ny = NODE_Y + dy;
    if (ny > CLIP_LO && ny < VH) {
      pt(SYS_X, ny, z, P);
      p.bloom(P[0], P[1], V.scale() * 0.32, (0.5 + 0.12 * Math.sin(t * 1.3)) * live);
      p.bloom(P[0], P[1], V.scale() * 1.15, 0.16 * live);
    }
  }
}

export function drawWebsites(f: Frame): void {
  const { p, view, t, b, leave } = f;
  V = view;
  B = b;
  const lv = smooth(leave);
  const xr = f.xray;

  /* ── States ── */
  // The DOM stands in the inspector's view until the render brings it down;
  // X-ray lifts it back up, and leaving takes it further apart.
  const down = xr ? 0 : easeInOut(seg(b, 0.5, 0.66));
  EXPLODE = 1 - down + 1.3 * lv;
  // The page tips back as the DOM starts to rise, and stands up again as it
  // comes down.
  const tilt = EX_TILT * (xr ? 1 : smooth(seg(b, 0.1, 0.28)) * (1 - down));
  TC = Math.cos(tilt);
  TS = Math.sin(tilt);
  // The camera comes round to face the page as it flattens.
  const cam = xr ? 0 : smooth(seg(b, 0.48, 0.72));
  // The page scrolls with the visitor once it is built: as the plate moves
  // on past its rest, so does the page in the window.
  SCROLL = SCROLL_MAX * smooth(seg(f.hold, 0.375, 1.25));
  const condense = smooth(seg(SCROLL, 30, 180));
  layoutNav(condense);
  CLIP_LO = 68 * (1 - condense);
  // A tap reloads the page: the bar runs, then the paint runs down again.
  RELOAD = f.poke < 1.5 && b >= 0.95 && !xr ? f.poke / 1.5 : -1;
  // The paint: a row that runs down the viewport; above it the page is live.
  SCAN = xr ? -Infinity : lerp(-BAR - 60, VH + 180, seg(b, 0.82, 0.94));
  if (RELOAD >= 0) SCAN = Math.min(SCAN, lerp(-BAR - 60, VH + 180, seg(RELOAD, 0.18, 0.86)));

  /* ── Framing. A wide window, so it is kept clear of the figure block in
        the top-right corner, beside it or below it, whichever leaves it
        bigger, and its call to action always stays above the giant title.
        Where the title is short (WEBSITES on a landscape screen ends well
        short of the edge) the window comes down into the corner it leaves:
        its foot runs on behind the word, as every assembly here does, and
        stands in the clear beside it. On a tablet's band it stays above the
        title's dimension line. ── */
  const room = f.compact ? 0 : 26; // the viewport's dimension, over the window
  const xR = f.compact ? f.x1 : f.x1 - LABEL_COL;
  const corner = f.side && f.wordR < f.edge - 160;
  const yBot = corner ? f.y1 : f.side ? Math.min(f.y1, f.bottom + 40) : f.bottom;
  const yCta = f.bottom - 8;
  const figW = Math.max(p.measure(FIG_NAME), p.measure(FIG_NUM), 112) + 18;
  fitWindow(f.x0, Math.min(xR, f.edge - figW), f.y0 + room, yBot, yCta, corner, FIT);
  const kBeside = FIT.k;
  const xBeside = FIT.x;
  const yBeside = FIT.y;
  fitWindow(f.x0, xR, Math.max(f.y0, f.top + 70) + room, yBot, yCta, corner, FIT);
  if (kBeside >= FIT.k) {
    FIT.k = kBeside;
    FIT.x = xBeside;
    FIT.y = yBeside;
  }
  // It arrives close and has pulled back by the time the DOM stands up, so
  // the whole stack is in frame.
  const dist = lerp(REST_DIST * 0.72, REST_DIST, smooth(seg(b, 0.02, 0.45))) - 1.3 * lv;
  const yaw =
    lerp(EX_YAW, REST_YAW, cam) + ORBIT * (f.hold - 0.5) + 0.05 * Math.sin(t * 0.17) + f.px * 0.16;
  const pitch =
    lerp(EX_PITCH, REST_PITCH, cam) - 0.06 * (f.hold - 0.5) + 0.025 * Math.sin(t * 0.23 + 1) + f.py * 0.07;
  view.set(yaw, pitch, dist, FIT.k * REST_DIST, FIT.x, FIT.y);
  view.radius = 1.3;

  /* ── The window: its frame, toolbar, controls and address bar ── */
  const frT = seg(b, 0, 0.08);
  if (frT > 0) {
    let n = rrect(0, -BAR, VW, VH, 16);
    p.open(true);
    if (trace(p, n, frT, 0, -BAR - 1, VH + 1)) p.head(TIP[0], TIP[1]);
    p.stroke(0.7 * (1 - lv * 0.5), 1.25, false, 0.5);
    const barT = seg(b, 0.04, 0.1);
    if (barT > 0) {
      PB[0] = 0;
      PB[1] = 0;
      PB[2] = VW;
      PB[3] = 0;
      p.open(true);
      if (trace(p, 2, barT, 0, -BAR - 1, VH + 1)) p.head(TIP[0], TIP[1], 0.8);
      p.stroke(0.55, 1, false, 0.5);
    }
    const ctlT = seg(b, 0.07, 0.12);
    if (ctlT > 0) {
      for (let i = 0; i < 3; i++) {
        n = ring(28 + i * 22, -BAR / 2, 6.5);
        p.open(false);
        trace(p, n, ctlT, 0, -BAR - 1, VH + 1);
        p.stroke(0.6, 1, false, 0);
      }
      p.open(false);
      n = poly(BACK, 108, -BAR / 2);
      trace(p, n, ctlT, 0, -BAR - 1, VH + 1);
      n = poly(FWD, 132, -BAR / 2);
      trace(p, n, ctlT, 0, -BAR - 1, VH + 1);
      p.stroke(0.45, 1, false, 0);
      n = rrect(440, -BAR / 2 - 18, 840, -BAR / 2 + 18, 18);
      p.open(true);
      if (trace(p, n, ctlT, 0, -BAR - 1, VH + 1)) p.head(TIP[0], TIP[1], 0.7);
      p.stroke(0.6, 1, false, 0.4);
      const ua = smooth(seg(b, 0.1, 0.16)) * (1 - lv);
      if (ua > 0) {
        pt(640, -BAR / 2, 0, P);
        p.label("nixe.in", P[0], P[1], ua * 0.9, { align: "c", size: 9, hot: b > 0.86 });
      }
    }
  }

  /* ── Live: the screen is on ── */
  const liveAll = xr ? 0 : seg(SCAN, -BAR, VH + 180);
  if (liveAll > 0) fillRect(p, 0, 0, VW, VH, 0, 0, 0, 0.015 * liveAll, false);

  /* ── The grid: twelve columns, dropped into the viewport left to right ── */
  // It recedes while the DOM stands on it, and is gone once the page is live.
  const gridA = xr ? 0.4 : lerp(0.3, 0.05, liveAll) * (1 - 0.35 * (tilt / EX_TILT));
  p.open(false);
  let gridAny = false;
  for (let i = 0; i < GRID_COLS; i++) {
    const gt = seg(b, 0.06 + i * 0.007, 0.13 + i * 0.007);
    if (gt <= 0) continue;
    const xa = 80 + i * (COL_W + 24);
    const yb = VH * easeOut(gt);
    for (let s = 0; s < 2; s++) {
      const x = s === 0 ? xa : xa + COL_W;
      pt(x, 0, 0, P);
      pt(x, yb, 0, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    gridAny = true;
  }
  if (gridAny) p.stroke(gridA, 1, false, 0);
  // The columns' fill, the way a layout grid shows them.
  const fillA = (xr ? 0.03 : 0.035 * (1 - liveAll)) * seg(b, 0.1, 0.2);
  if (fillA > 0.003) {
    p.open(false);
    for (let i = 0; i < GRID_COLS; i++) {
      const xa = 80 + i * (COL_W + 24);
      pt(xa, 0, 0, P);
      p.mv(P[0], P[1]);
      pt(xa + COL_W, 0, 0, P);
      p.ln(P[0], P[1]);
      pt(xa + COL_W, VH, 0, P);
      p.ln(P[0], P[1]);
      pt(xa, VH, 0, P);
      p.ln(P[0], P[1]);
    }
    p.fill(fillA);
  }
  for (let i = 0; i < GRID_COLS; i++) {
    const gt = seg(b, 0.06 + i * 0.007, 0.13 + i * 0.007);
    if (gt > 0 && gt < 1) {
      pt(80 + i * (COL_W + 24) + COL_W, VH * easeOut(gt), 0, P);
      p.head(P[0], P[1], 0.7);
    }
  }

  /* ── The inspector's 3D view: each element's sides down to its parent ── */
  if (EXPLODE > 0.02) {
    p.open(false);
    for (const e of ELS) {
      const dt = draftOf(e);
      if (dt <= 0) continue;
      const z1 = zOf(e);
      const z0 = DZ * EXPLODE * (e.d - 1);
      if (z1 - z0 < 0.004) continue;
      const dy = e.fixed ? 0 : -SCROLL;
      const lo = loOf(e);
      const k = e.r * 0.3;
      for (let c = 0; c < 4; c++) {
        const x = c === 0 || c === 3 ? e.x0 + k : e.x1 - k;
        const y = (c < 2 ? e.y0 + k : e.y1 - k) + dy;
        if (y < lo || y > VH || x < 0 || x > VW) continue;
        pt(x, y, z0, P);
        pt(x, y, z1, Q);
        p.mv(P[0], P[1]);
        p.ln(Q[0], Q[1]);
      }
    }
    p.stroke(0.2 * Math.min(1, EXPLODE), 1, false, 0);
  }

  /* ── The page: everything that scrolls first; then the nav's pill, which
        is opaque, is knocked out of it; then the nav over it ── */
  drawEls(p, false, lv);
  drawSystem(p, t);
  drawRuns(p, false);
  // The hero's screen corners, once it is live.
  const ca = 0.55 * liveOf(HERO) * (1 - lv);
  if (ca > 0.01) {
    p.open(false);
    for (let i = 0; i < CORNERS.length; i += 6) {
      const n = poly(CORNERS, 0, -SCROLL, 1, i, i + 6);
      trace(p, n, 1, zOf(HERO), CLIP_LO, VH);
    }
    p.stroke(ca, 1.1, false, 0);
  }
  // The press: a ring on the page under the pointer.
  const rp = RELOAD >= 0 ? seg(RELOAD, 0, 0.5) : seg(b, 0.78, 0.9);
  if (rp > 0 && rp < 1 && !xr && !(RELOAD >= 0 && f.pokeX === f.pokeX)) {
    const n = ring(PRESS.x, PRESS.y - SCROLL, 10 + 70 * easeOut(rp));
    p.open(true);
    trace(p, n, 1, zOf(CTA), CLIP_LO, VH);
    p.stroke((1 - rp) * 0.9, 1.3, true, 1.1);
  }
  if (EXPLODE < 0.05 && condense > 0.02) {
    const n = rrect(NAV.x0, NAV.y0, NAV.x1, NAV.y1, NAV.r);
    p.open(true);
    trace(p, n, 1, zOf(NAV), -1, VH + 1);
    knockout(p, 0.92 * condense * p.alpha);
  }
  drawEls(p, true, lv);
  drawRuns(p, true);
  // The pill's progress hairline: how far down the page is.
  const ha = 0.5 * condense * liveOf(NAV) * (1 - lv);
  if (ha > 0.01) {
    pt(NAV.x0 + 14, NAV.y1 - 1, zOf(NAV), P);
    pt(NAV.x0 + 14 + (NAV.x1 - NAV.x0 - 28) * (SCROLL / SCROLL_MAX), NAV.y1 - 1, zOf(NAV), Q);
    p.line(P[0], P[1], Q[0], Q[1], ha, 1, true, 0.6);
  }

  /* ── The cursor: in from the right, onto the call to action, pressed ── */
  const curIn = seg(b, 0.64, 0.77);
  const curA = xr ? 0 : smooth(seg(b, 0.64, 0.68)) * (1 - lv) * (1 - INSP.k);
  if (curA > 0.01) {
    const u = easeInOut(curIn);
    let cx = lerp(1180, PRESS.x, u);
    let cy = lerp(VH - 60, PRESS.y, u) - 70 * Math.sin(Math.PI * u);
    // Once the page is live the hand moves off the button it pressed and
    // rests beside the pair, drifting a little: below them it would sit on
    // the giant title's dimension line.
    const rest = smooth(seg(b, 0.94, 1));
    cx += rest * (330 + 6 * Math.sin(t * 0.7));
    cy += rest * (-22 + 4 * Math.sin(t * 0.9 + 1));
    const press = seg(b, 0.775, 0.81);
    const s = 1.5 * (1 - 0.16 * Math.sin(Math.PI * press));
    const zc = DZ * EXPLODE * 4.6 + 0.012;
    const n = poly(ARROW, cx, cy, s);
    p.open(true);
    trace(p, n, 1, zc, -BAR, VH + 60);
    p.fill(0.5 * curA, true);
    p.stroke(curA, 1.2, true, 0.9);
  }
  // A tap rings where it landed.
  if (RELOAD >= 0 && f.pokeX === f.pokeX && rp > 0 && rp < 1) {
    p.circle(f.pokeX, f.pokeY, 6 + 60 * easeOut(rp), (1 - rp) * 0.85, 1.2, true, 1);
    p.bloom(f.pokeX, f.pokeY, 40, (1 - rp) * 0.7);
  }
  // The next page loads: a bar runs across under the toolbar.
  const lb = RELOAD >= 0 ? seg(RELOAD, 0.02, 0.3) : seg(b, 0.79, 0.86);
  const lbA = RELOAD >= 0 ? 1 - seg(RELOAD, 0.3, 0.42) : 1 - seg(b, 0.86, 0.9);
  if (lb > 0 && lbA > 0 && !xr) {
    pt(0, 1.5, 0, P);
    pt(VW * easeOut(lb), 1.5, 0, Q);
    p.line(P[0], P[1], Q[0], Q[1], lbA, 1.6, true, 1.2);
    if (lb < 1) p.dot(Q[0], Q[1], 1.8, lbA, true);
  }

  /* ── The inspector: the element under the pointer, with its box, its
        guides out to the viewport, and its tag and size ── */
  const dtI = Math.min(0.1, Math.max(0, t - INSP.lastT));
  INSP.lastT = t;
  let hit = -1;
  if (b >= 0.95 && !xr && lv < 0.05 && RELOAD < 0 && f.mx === f.mx && !f.compact) {
    // Over the nav only the nav answers: what scrolls under it is hidden.
    const overNav = quadOf(NAV, zOf(NAV)) && inQuad(f.mx, f.my);
    let bestD = -1;
    for (let i = 0; i < ELS.length; i++) {
      const e = ELS[i];
      if (e.fixed !== overNav || e.d < bestD) continue;
      if (!quadOf(e, zOf(e)) || !inQuad(f.mx, f.my)) continue;
      bestD = e.d;
      hit = i;
    }
  }
  if (hit >= 0) INSP.el = hit;
  INSP.k = Math.max(0, Math.min(1, INSP.k + (hit >= 0 ? dtI / 0.18 : -dtI / 0.25)));
  if (INSP.k > 0.01 && INSP.el >= 0) {
    const e = ELS[INSP.el];
    const a = smooth(INSP.k);
    const z = zOf(e);
    const dy = e.fixed ? 0 : -SCROLL;
    const lo = loOf(e);
    const n = rrect(e.x0, e.y0 + dy, e.x1, e.y1 + dy, e.r);
    p.open(true);
    trace(p, n, 1, z, lo, VH);
    p.fill(0.07 * a, true);
    p.stroke(0.95 * a, 1.4, true, 1);
    // Guides out to the edges of the viewport, as a layout tool draws them.
    p.open(false);
    const y0 = Math.max(lo, e.y0 + dy);
    const y1 = Math.min(VH, e.y1 + dy);
    for (let s = 0; s < 4; s++) {
      if (s < 2) {
        const y = s === 0 ? y0 : y1;
        pt(0, y, z, P);
        pt(VW, y, z, Q);
      } else {
        const x = Math.max(0, Math.min(VW, s === 2 ? e.x0 : e.x1));
        pt(x, Math.max(0, lo), z, P);
        pt(x, VH, z, Q);
      }
      dash(p, P[0], P[1], Q[0], Q[1]);
    }
    p.stroke(0.4 * a, 1, true, 0);
    pt(Math.max(0, e.x0), y0, z, P);
    const below = P[1] - 16 < f.top + 4;
    if (below) pt(Math.max(0, e.x0), y1, z, P);
    p.label(e.fixed && condense > 0.5 ? e.badgeC : e.badge, P[0], P[1] + (below ? 14 : -13), a, { hot: true, size: 9 });
  }

  /* ── Callouts: a leader from each layer to its slot in the column ── */
  if (!f.compact) {
    const slotTop = f.top + 92;
    const slotGap = Math.max(24, Math.min(40, (f.bottom - slotTop) / 7));
    for (let i = 0; i < CALLOUTS.length; i++) {
      const c = CALLOUTS[i];
      let la = smooth(seg(b, c.s, c.s + 0.08)) * (1 - lv);
      if (la <= 0) continue;
      let z = 0;
      let y = c.y;
      if (c.on) {
        z = zOf(c.on);
        if (!c.on.fixed) {
          y -= SCROLL;
          // A leader whose element has scrolled out of the window, or under
          // the nav, goes too.
          la *= seg(y, NAV.y1 - 1, NAV.y1 + 40) * (1 - seg(y, VH - 40, VH + 1));
        }
      }
      if (i === 0) la *= xr ? 1 : lerp(1, 0.55, liveAll);
      if (la <= 0.01) continue;
      pt(c.x, y, z, P);
      const slotY = slotTop + i * slotGap;
      const tw = p.measure(c.text);
      const lx = f.edge - tw;
      p.open(false);
      p.mv(P[0], P[1]);
      p.ln(lx - 30, slotY);
      p.ln(lx - 10, slotY);
      p.stroke(0.36 * la, 1, false, 0);
      p.dot(P[0], P[1], 1.8, la, true);
      const cta = i === CALLOUTS.length - 1;
      p.label(c.text, lx, slotY, la * (cta ? 1 : 0.85), { hot: cta && liveOf(CTA) > 0.5 });
    }
  }

  /* ── The viewport's size, dimensioned over the window once it is live
        (not in X-ray, where the window is tipped back and the line would
        cross the page) ── */
  const dimT = easeOut(seg(b, 0.84, 0.97)) * (1 - lv) * (f.compact || xr ? 0 : 1);
  if (dimT > 0) {
    pt(0, -BAR, 0, P);
    pt(VW, -BAR, 0, Q);
    const ax0 = P[0];
    const ay0 = P[1] - 14;
    const bx0 = Q[0];
    const by0 = Q[1] - 14;
    const mx = (ax0 + bx0) / 2;
    const my = (ay0 + by0) / 2;
    const ax = lerp(mx, ax0, dimT);
    const ay = lerp(my, ay0, dimT);
    const bx = lerp(mx, bx0, dimT);
    const by = lerp(my, by0, dimT);
    p.open(false);
    p.mv(ax, ay);
    p.ln(bx, by);
    p.mv(ax0, ay0 - 5);
    p.ln(ax0, ay0 + 5);
    p.mv(bx0, by0 - 5);
    p.ln(bx0, by0 + 5);
    p.stroke(0.55, 1, false, 0);
    if (dimT < 1) {
      p.head(ax, ay, 0.8);
      p.head(bx, by, 0.8);
    }
    p.label("VIEWPORT · 1280 × 800", mx, my, dimT * 0.9, { align: "c", size: 9 });
  }

  if (xr) xrayBox(p);
  figure(f, FIG_NUM, FIG_NAME, seg(b, 0, 0.1) * (1 - lv));
}
