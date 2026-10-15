/**
 * The system the cold open pulls back to reveal: the NIXE mark is the core of
 * a large architecture drawing, and the drawing radiates out from it.
 *
 * It is the same generic, illustrative architecture the hero lens shows
 * (components/sections/HeroSchematic.tsx), with the same node names and
 * annotations, so the film makes no claim the site does not already make:
 * no client, no invented metrics. The outer ring carries no labels at all:
 * it is there to be cropped by the frame, so the drawing reads as bigger
 * than the screen.
 *
 * Units are "end px": screen pixels on the reference viewport at the design
 * scale, measured from the X node at the centre of the screen, y down. The
 * film converts them to mark units once (× 345 / markW), so the drawing keeps
 * its proportions on any screen; text is drawn at fixed sizes. The camera
 * ends the pull-back at `endK` of the design scale, so the frame shows
 * ±ref / 2 / endK end px: that margin is where the outer ring lives.
 *
 * Depth: every element sits on a plane (0 near … 3 far). The planes agree at
 * the end of the pull-back, so the finished drawing is flat and legible, and
 * separate whenever the camera moves, which is what gives the moves their
 * parallax. Links crossing into the core take the near plane at that end.
 */

export type Pt = [number, number];
/** Depth plane: 0 near (the mark), 1 mid (the system), 2 the perimeter, 3 far (the outer ring). */
export type Plane = 0 | 1 | 2 | 3;

export type SysBox = { c: Pt; w: number; h: number; n: string; l: string };
/** A link. `p` runs in the direction of flow; the arrow sits on the last point. */
/** align: label alignment, 0 left, 1 centre, 2 right (default: left beside a vertical link, else centred). */
export type SysLink = { p: Pt[]; l?: string; at?: Pt; align?: 0 | 1 | 2; dash?: 1; arrow?: 1 };
export type SysZone = { r: [number, number, number, number]; l: string; k: Plane };
/** A callout: a leader, then text. align 0 left, 1 centre, 2 right. */
export type SysNote = { p: Pt[]; l: string; at: Pt; align: 0 | 1 | 2 };
/** The outer ring: unlabelled boxes, neighbouring trust boundaries, cable bundles. */
export type SysRing = {
  boxes: { c: Pt; w: number; h: number }[];
  zones: [number, number, number, number][];
  /** A bundle of `n` parallel runs `gap` apart, along an orthogonal polyline. */
  buses: { p: Pt[]; n: number; gap: number }[];
};

export type SysLayout = {
  /** Reference viewport the numbers were drawn on. */
  ref: Pt;
  /** Width of the mark at the design scale, end px. */
  markW: number;
  /** Where the pull-back stops, as a fraction of the design scale. */
  endK: number;
  /**
   * Half-extents of the drawing that must stay on screen, end px. A screen
   * whose aspect differs from `ref` scales to fit these (up to the design
   * scale) rather than to `ref`, so a 16:9 laptop is not shrunk for its height.
   */
  fit: Pt;
  /** The frame around the mark, [x0, y0, x1, y1]. */
  core: [number, number, number, number];
  boxes: SysBox[];
  links: SysLink[];
  zones: SysZone[];
  notes: SysNote[];
  /** Links that run on past the edge of the frame: the system is bigger still. */
  exits: Pt[][];
  ring: SysRing;
  /** Font sizes in CSS px: corner labels, node labels, small annotations. */
  fs: { hud: number; box: number; small: number };
};

export const LANDSCAPE: SysLayout = {
  ref: [1440, 900],
  markW: 186,
  // The frame at the end of the pull-back: ±900 × ±562 end px.
  endK: 0.8,
  fit: [740, 360],
  core: [-132, -46, 94, 46],
  zones: [
    { r: [-162, -72, 124, 72], l: "TRUST BOUNDARY · CORE", k: 0 },
    { r: [204, -98, 536, 98], l: "TRUST BOUNDARY · MODEL TIER", k: 1 },
    { r: [-575, -318, 640, 318], l: "TRUST BOUNDARY · PERIMETER", k: 2 },
  ],
  boxes: [
    { c: [-660, 0], w: 124, h: 30, n: "01", l: "USER" },
    { c: [-470, 0], w: 124, h: 30, n: "02", l: "EDGE · WAF" },
    { c: [-300, 0], w: 128, h: 30, n: "03", l: "IDENTITY · AUTHZ" },
    { c: [0, -204], w: 124, h: 30, n: "04", l: "APP SERVICE" },
    { c: [290, -52], w: 124, h: 30, n: "05", l: "GUARDRAILS" },
    { c: [450, -52], w: 124, h: 30, n: "06", l: "MODEL" },
    { c: [450, 52], w: 124, h: 30, n: "07", l: "RETRIEVAL" },
    { c: [290, 52], w: 124, h: 30, n: "08", l: "VECTOR STORE" },
    { c: [450, -204], w: 124, h: 30, n: "09", l: "EVAL HARNESS" },
    { c: [0, 214], w: 272, h: 30, n: "10", l: "AUDIT LOG · APPEND-ONLY" },
  ],
  links: [
    { p: [[-598, 0], [-532, 0]], arrow: 1, l: "TLS 1.3", at: [-565, -9] },
    { p: [[-408, 0], [-364, 0]], arrow: 1, l: "mTLS", at: [-386, -9] },
    { p: [[-236, 0], [-132, 0]], arrow: 1, l: "SCOPED TOKEN", at: [-186, -9] },
    { p: [[94, -16], [150, -16], [150, -52], [228, -52]], arrow: 1, l: "FILTERED", at: [184, -60] },
    { p: [[352, -52], [388, -52]], arrow: 1 },
    { p: [[450, -37], [450, 37]], arrow: 1, l: "TOP-K", at: [458, 0] },
    { p: [[388, 52], [352, 52]], arrow: 1 },
    { p: [[450, -189], [450, -67]], arrow: 1, dash: 1, l: "GATES RELEASE", at: [458, -150] },
    { p: [[0, -189], [0, -46]], arrow: 1 },
    { p: [[0, 46], [0, 199]], arrow: 1, dash: 1 },
    { p: [[-300, 15], [-300, 214], [-136, 214]], arrow: 1, dash: 1 },
    { p: [[290, 67], [290, 214], [136, 214]], arrow: 1, dash: 1 },
  ],
  notes: [
    // Leaves GUARDRAILS by its right end and crosses the tier's boundary
    // past the end of the tier's own label, never through it.
    { p: [[348, -67], [384, -122], [104, -122]], l: "PROMPT INJECTION → BLOCKED", at: [244, -129], align: 2 },
    { p: [[322, 67], [340, 122], [520, 122]], l: "AES-256 · ENCRYPTED AT REST", at: [342, 115], align: 0 },
    { p: [[-322, -15], [-342, -64], [-470, -64]], l: "LEAST PRIVILEGE", at: [-344, -71], align: 2 },
    { p: [], l: "EVERY DECISION · TRACEABLE", at: [0, 246], align: 1 },
  ],
  exits: [
    [[0, -219], [0, -660]],
    [[0, 229], [0, 660]],
    [[-722, 0], [-1020, 0]],
    [[512, -52], [1020, -52]],
    [[512, -204], [1020, -204]],
    [[512, 52], [600, 52], [600, 300], [1020, 300]],
    [[62, -204], [230, -204], [230, -660]],
  ],
  ring: {
    boxes: [
      { c: [-882, -250], w: 150, h: 30 },
      { c: [-862, 240], w: 124, h: 30 },
      { c: [-380, -556], w: 140, h: 30 },
      { c: [872, -470], w: 150, h: 30 },
      { c: [882, 130], w: 150, h: 30 },
      { c: [-200, 557], w: 180, h: 30 },
      { c: [390, 556], w: 140, h: 30 },
    ],
    zones: [
      [-1400, -440, -760, -70],
      [748, -300, 1400, 30],
      [-560, 438, 120, 1000],
    ],
    buses: [
      { p: [[-575, -150], [-700, -150], [-700, -250], [-807, -250]], n: 3, gap: 7 },
      { p: [[-575, 240], [-800, 240]], n: 4, gap: 6 },
      { p: [[-575, -270], [-1000, -270]], n: 5, gap: 5 },
      { p: [[-380, -318], [-380, -541]], n: 3, gap: 7 },
      { p: [[480, -318], [480, -470], [797, -470]], n: 3, gap: 6 },
      { p: [[640, 130], [807, 130]], n: 4, gap: 6 },
      { p: [[640, 220], [720, 220], [720, 400], [1000, 400]], n: 3, gap: 6 },
      { p: [[-200, 318], [-200, 542]], n: 3, gap: 7 },
      { p: [[390, 318], [390, 541]], n: 4, gap: 6 },
      { p: [[-575, 120], [-740, 120], [-740, 470], [-1000, 470]], n: 3, gap: 6 },
      { p: [[120, -318], [120, -420], [-120, -420], [-120, -660]], n: 2, gap: 8 },
    ],
  },
  fs: { hud: 10, box: 7.5, small: 6.5 },
};

export const PORTRAIT: SysLayout = {
  ref: [390, 844],
  markW: 104,
  // The frame at the end of the pull-back: ±229 × ±496 end px.
  endK: 0.85,
  fit: [190, 370],
  core: [-76, -28, 54, 28],
  zones: [
    { r: [-94, -48, 72, 48], l: "TRUST BOUNDARY · CORE", k: 0 },
    { r: [-128, 104, 128, 222], l: "TRUST BOUNDARY · MODEL TIER", k: 1 },
    { r: [-176, -290, 176, 330], l: "TRUST BOUNDARY · PERIMETER", k: 2 },
  ],
  boxes: [
    { c: [0, -340], w: 112, h: 24, n: "01", l: "USER" },
    { c: [0, -236], w: 112, h: 24, n: "02", l: "EDGE · WAF" },
    { c: [0, -140], w: 112, h: 24, n: "03", l: "IDENTITY · AUTHZ" },
    { c: [-62, 132], w: 106, h: 24, n: "05", l: "GUARDRAILS" },
    { c: [62, 132], w: 106, h: 24, n: "06", l: "MODEL" },
    { c: [62, 196], w: 106, h: 24, n: "07", l: "RETRIEVAL" },
    { c: [-62, 196], w: 106, h: 24, n: "08", l: "VECTOR STORE" },
    { c: [0, 292], w: 184, h: 24, n: "10", l: "AUDIT LOG · APPEND-ONLY" },
  ],
  links: [
    { p: [[0, -328], [0, -248]], arrow: 1, l: "TLS 1.3", at: [8, -306] },
    { p: [[0, -224], [0, -152]], arrow: 1, l: "mTLS", at: [8, -188] },
    { p: [[0, -128], [0, -28]], arrow: 1, l: "SCOPED TOKEN", at: [8, -90] },
    { p: [[-20, 28], [-20, 78], [-62, 78], [-62, 120]], arrow: 1, l: "FILTERED", at: [-27, 62], align: 2 },
    { p: [[-9, 132], [9, 132]], arrow: 1 },
    { p: [[62, 144], [62, 184]], arrow: 1, l: "TOP-K", at: [70, 164] },
    { p: [[9, 196], [-9, 196]], arrow: 1 },
    { p: [[-62, 208], [-62, 280]], arrow: 1, dash: 1 },
    { p: [[20, 28], [20, 78], [150, 78], [150, 292], [92, 292]], arrow: 1, dash: 1 },
  ],
  notes: [
    { p: [[56, -146], [72, -170], [168, -170]], l: "LEAST PRIVILEGE", at: [74, -177], align: 0 },
    { p: [], l: "EVERY DECISION · TRACEABLE", at: [0, 322], align: 1 },
  ],
  exits: [
    [[0, -352], [0, -620]],
    [[0, 304], [0, 620]],
    [[-56, -140], [-150, -140], [-150, -620]],
  ],
  ring: {
    boxes: [
      { c: [-112, -490], w: 100, h: 24 },
      { c: [200, -432], w: 110, h: 24 },
      { c: [-232, -40], w: 90, h: 24 },
      { c: [230, 150], w: 90, h: 24 },
      { c: [-196, 420], w: 110, h: 24 },
      { c: [116, 492], w: 120, h: 24 },
    ],
    zones: [
      [-520, -720, -122, -330],
      [140, 372, 600, 900],
    ],
    buses: [
      { p: [[-112, -290], [-112, -478]], n: 3, gap: 5 },
      { p: [[96, -290], [96, -432], [145, -432]], n: 3, gap: 5 },
      { p: [[116, 330], [116, 480]], n: 3, gap: 5 },
      { p: [[-120, 330], [-120, 420], [-141, 420]], n: 2, gap: 6 },
      { p: [[176, 40], [214, 40], [214, 138]], n: 3, gap: 5 },
      { p: [[-176, 240], [-260, 240]], n: 4, gap: 4 },
      { p: [[-176, -200], [-260, -200]], n: 3, gap: 5 },
    ],
  },
  fs: { hud: 9, box: 7, small: 6 },
};
