/**
 * The system the cold open pulls back to reveal: the NIXE mark is the core of
 * a large architecture drawing, and the drawing radiates out from it.
 *
 * It is the same generic, illustrative architecture the hero lens shows
 * (components/sections/HeroSchematic.tsx), with the same node names and
 * annotations, so the film makes no claim the site does not already make:
 * no client, no invented metrics.
 *
 * Units are "end px": screen pixels at the end of the pull-back on the
 * reference viewport, measured from the X node at the centre of the screen,
 * y down. The film converts them to mark units once (× 345 / markW), so the
 * drawing keeps its proportions on any screen; text is drawn at fixed sizes.
 */

export type Pt = [number, number];

export type SysBox = { c: Pt; w: number; h: number; n: string; l: string };
/** A link. `p` runs in the direction of flow; the arrow sits on the last point. */
/** align: label alignment, 0 left, 1 centre, 2 right (default: left beside a vertical link, else centred). */
export type SysLink = { p: Pt[]; l?: string; at?: Pt; align?: 0 | 1 | 2; dash?: 1; arrow?: 1 };
export type SysZone = { r: [number, number, number, number]; l: string };
/** A callout: a leader, then text. align 0 left, 1 centre, 2 right. */
export type SysNote = { p: Pt[]; l: string; at: Pt; align: 0 | 1 | 2 };

export type SysLayout = {
  /** Reference viewport the numbers were drawn on. */
  ref: Pt;
  /** Width of the mark at the end of the pull-back, end px. */
  markW: number;
  /** The frame around the mark, [x0, y0, x1, y1]. */
  core: [number, number, number, number];
  boxes: SysBox[];
  links: SysLink[];
  zones: SysZone[];
  notes: SysNote[];
  /** Links that run on past the edge of the frame: the system is bigger still. */
  exits: Pt[][];
  /** Font sizes in CSS px: corner labels, node labels, small annotations. */
  fs: { hud: number; box: number; small: number };
};

export const LANDSCAPE: SysLayout = {
  ref: [1440, 900],
  markW: 186,
  core: [-132, -46, 94, 46],
  zones: [
    { r: [-162, -72, 124, 72], l: "TRUST BOUNDARY · CORE" },
    { r: [204, -98, 536, 98], l: "TRUST BOUNDARY · MODEL TIER" },
    { r: [-575, -318, 640, 318], l: "TRUST BOUNDARY · PERIMETER" },
  ],
  boxes: [
    { c: [-650, 0], w: 124, h: 30, n: "01", l: "USER" },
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
    { p: [[-588, 0], [-532, 0]], arrow: 1, l: "TLS 1.3", at: [-551, -9] },
    { p: [[-408, 0], [-364, 0]], arrow: 1, l: "mTLS", at: [-386, -9] },
    { p: [[-236, 0], [-132, 0]], arrow: 1, l: "SCOPED TOKEN", at: [-196, -9] },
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
    { p: [[262, -67], [244, -122], [104, -122]], l: "PROMPT INJECTION → BLOCKED", at: [244, -129], align: 2 },
    { p: [[322, 67], [340, 122], [520, 122]], l: "AES-256 · ENCRYPTED AT REST", at: [342, 115], align: 0 },
    { p: [[-322, -15], [-342, -64], [-470, -64]], l: "LEAST PRIVILEGE", at: [-344, -71], align: 2 },
    { p: [], l: "EVERY DECISION · TRACEABLE", at: [0, 246], align: 1 },
  ],
  exits: [
    [[0, -219], [0, -480]],
    [[0, 229], [0, 480]],
    [[-712, 0], [-780, 0]],
    [[512, -52], [780, -52]],
    [[512, -204], [780, -204]],
    [[512, 52], [600, 52], [600, 300], [780, 300]],
    [[62, -204], [230, -204], [230, -480]],
    [[-650, 15], [-650, 380], [-780, 380]],
  ],
  fs: { hud: 10, box: 7.5, small: 6.5 },
};

export const PORTRAIT: SysLayout = {
  ref: [390, 844],
  markW: 104,
  core: [-76, -28, 54, 28],
  zones: [
    { r: [-94, -48, 72, 48], l: "TRUST BOUNDARY · CORE" },
    { r: [-128, 104, 128, 222], l: "TRUST BOUNDARY · MODEL TIER" },
    { r: [-176, -290, 176, 330], l: "TRUST BOUNDARY · PERIMETER" },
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
    [[0, -352], [0, -480]],
    [[0, 304], [0, 480]],
    [[-56, -140], [-150, -140], [-150, -480]],
  ],
  fs: { hud: 9, box: 7, small: 6 },
};
