/**
 * Clavis Hotel as a white architectural model: its sizes, the two kinds
 * of floor the walkthrough opens (the ground floor's lobby, desk, kitchen and
 * back office; a guest floor's eight rooms off one corridor), and where the
 * camera stops on each. World units are metres, as iso.ts; pure.
 *
 * Two readers share these numbers, which is what keeps them registered: the
 * page (overlays, pointer targets, the camera) and scene.ts, the solids that
 * tools/clavis-model renders into the model's images.
 *
 *   site     a walnut plinth with the forecourt on top
 *   tower    24 × 14, twenty floors of 3, on a podium 36 × 22 × 6, with the
 *            sky bar's glass box on the roof; its façade is a white grid of
 *            floor plates and fins, the glass set back behind it
 *   guest    a corridor along x (y 6–8); N01–N04 on the lit side (y 8–14),
 *   floor    N05–N08 behind it (y 0–6), each room 6 × 6; the lifts at the
 *            corridor's west end
 */
import { P, bounds, box, slab, type Face, type V2 } from "../iso.ts";

export const TOWER = { w: 24, d: 14, floor: 3, floors: 20 } as const;
export const PODIUM = { x: -6, y: -4, w: 36, d: 22, h: 6 } as const;
/** The tower stands on the podium, centred on it. */
export const TOWER_AT = { x: 0, y: 0, z: PODIUM.h } as const;
export const ROOF = { x: 3, y: 2, w: 18, d: 10, h: 3.4 } as const;
/** The façade's grid stands `r` proud of the glass: floor plates `slab` thick, fins `fin` wide at every room's wall. */
export const FACADE = { r: 0.6, slab: 0.4, fin: 0.4 } as const;
/** The plinth the model stands on: the forecourt is its top (z 0), deepest in front of the doors. */
export const SITE = { x: PODIUM.x - 4, y: PODIUM.y - 4, w: PODIUM.w + 11, d: PODIUM.d + 13, h: 1.5 } as const;
/** How far a cut wall stands in an open floor; the two walls nearest the camera stop at `SILL`, so the rooms show. */
export const WALL = 1.5;
export const SILL = 0.42;

/** The z of the base of guest floor n (1–20) in the exterior. */
export const floorZ = (n: number) => TOWER_AT.z + (n - 1) * TOWER.floor;

/** Room N0i's rectangle on a guest floor's plan. */
export function roomRect(i: number): { x: number; y: number; w: number; d: number; side: "lit" | "back" } {
  // N01–N04 west to east on the lit side; N05–N08 east to west behind.
  if (i <= 4) return { x: (i - 1) * 6, y: 8, w: 6, d: 6, side: "lit" };
  return { x: (8 - i) * 6, y: 0, w: 6, d: 6, side: "back" };
}

/** The exterior's whole extent: the plinth, the tower, the roof and its sign, a margin for their glow. */
export function exteriorBox(): { x: number; y: number; w: number; h: number } {
  const roofZ = floorZ(TOWER.floors + 1);
  const faces: Face[] = [
    ...Object.values(box(SITE.x, SITE.y, -SITE.h, SITE.w, SITE.d, SITE.h)),
    ...Object.values(box(TOWER_AT.x, TOWER_AT.y, TOWER_AT.z, TOWER.w, TOWER.d, TOWER.floors * TOWER.floor)),
    ...Object.values(box(ROOF.x, ROOF.y, roofZ, ROOF.w, ROOF.d, ROOF.h + 2.6)),
  ];
  const b = bounds(faces);
  return { x: b.x - 2.5, y: b.y - 2.5, w: b.w + 5, h: b.h + 5 };
}

/**
 * The glass of floor n that the camera sees, room by room (`room` 0 is the
 * corridor's end window): a fin hides the glass for `r` on its far side and
 * the plate above hides the top `r`, so each pane is this plain rectangle.
 */
export function windowPanes(n: number): { room: number; face: Face }[] {
  const { r, slab, fin } = FACADE;
  const z0 = floorZ(n) + slab / 2;
  const z1 = floorZ(n) + TOWER.floor - slab / 2 - r;
  const x1 = TOWER_AT.x + TOWER.w;
  const y1 = TOWER_AT.y + TOWER.d;
  const onY = (a: number, b: number): Face => [P(a + fin / 2, y1, z0), P(b - fin / 2 - r, y1, z0), P(b - fin / 2 - r, y1, z1), P(a + fin / 2, y1, z1)];
  const onX = (a: number, b: number): Face => [P(x1, a + fin / 2, z0), P(x1, b - fin / 2 - r, z0), P(x1, b - fin / 2 - r, z1), P(x1, a + fin / 2, z1)];
  return [
    ...[1, 2, 3, 4].map((i) => ({ room: i, face: onY(TOWER_AT.x + (i - 1) * 6, TOWER_AT.x + i * 6) })),
    { room: 4, face: onX(TOWER_AT.y + 8, TOWER_AT.y + 14) },
    { room: 0, face: onX(TOWER_AT.y + 6, TOWER_AT.y + 8) },
    { room: 5, face: onX(TOWER_AT.y, TOWER_AT.y + 6) },
  ];
}

/** A box's outline as the camera sees it: six corners, clockwise from its near-left foot. */
const hexagon = (x: number, y: number, z: number, w: number, d: number, h: number): Face => [
  P(x, y + d, z),
  P(x + w, y + d, z),
  P(x + w, y, z),
  P(x + w, y, z + h),
  P(x, y, z + h),
  P(x, y + d, z + h),
];

/**
 * What lifts off when a dive opens floor n: the outline, on the exterior, of
 * everything above that floor's sill (for 0, the whole building off its
 * ground floor). It follows the building's own edges, so the trees and the
 * cars beside it stay where they are. `raise` moves the cut up by that much:
 * the part underneath is cut a little higher, so the two overlap.
 */
export function liftOutline(n: number, raise = 0): Face {
  const { r } = FACADE;
  const top = floorZ(TOWER.floors + 1) + ROOF.h + 1;
  const tx = TOWER_AT.x - r;
  const ty = TOWER_AT.y - r;
  const tw = TOWER.w + 2 * r;
  const td = TOWER.d + 2 * r;
  if (n >= 1) {
    const z = floorZ(n) + SILL + raise;
    return hexagon(tx, ty, z, tw, td, top - z);
  }
  // The podium's outline up to where the tower's sides cross its roof's edges, then the tower's.
  const z = SILL + raise;
  const px = PODIUM.x - r;
  const py = PODIUM.y - r;
  const pw = PODIUM.w + 2 * r;
  const pd = PODIUM.d + 2 * r;
  const pz = PODIUM.h + 0.6;
  return [
    P(px, py + pd, z),
    P(px + pw, py + pd, z),
    P(px + pw, py, z),
    P(px + pw, py, pz),
    P(tx + tw - ty + py, py, pz),
    P(tx + tw, ty, top),
    P(tx, ty, top),
    P(tx, ty + td, top),
    P(px, px - tx + ty + td, pz),
    P(px, py + pd, pz),
  ];
}

/** Where an open floor's own drawing sits in the exterior's: its origin, moved to the floor (the ground floor's to the podium's corner). */
export const floorSeat = (n: number): V2 => (n <= 0 ? P(PODIUM.x, PODIUM.y, 0) : P(TOWER_AT.x, TOWER_AT.y, floorZ(n)));

/** A guest floor band's outline on the exterior's two visible faces: the pointer's target for picking it. */
export function floorBandFaces(n: number): Face[] {
  const z0 = floorZ(n);
  const b = box(TOWER_AT.x, TOWER_AT.y, z0, TOWER.w, TOWER.d, TOWER.floor);
  return [b.left, b.right];
}

/* ── The cutaways ── */

/** The ground floor plan, in podium-local units (0..36 × 0..22). */
export const GROUND = {
  w: PODIUM.w,
  d: PODIUM.d,
  desk: { x: 9, y: 13, w: 10, d: 1.3 },
  lifts: { x: 12, y: 5, w: 4, d: 4 },
  lounge: { x: 23, y: 13, w: 11, d: 7 },
  kitchen: { x: 24, y: 0, w: 12, d: 9 },
  office: { x: 0, y: 0, w: 9, d: 8 },
} as const;

export function floorBox(n: number): { x: number; y: number; w: number; h: number } {
  const faces: Face[] =
    n === 0
      ? [...Object.values(box(-2, -2, -0.6, GROUND.w + 4, GROUND.d + 4, 0.6)), slab(0, 0, 2.4, GROUND.w, GROUND.d)]
      : [...Object.values(box(-2, -2, -0.6, TOWER.w + 4, TOWER.d + 4, 0.6)), slab(0, 0, 2.4, TOWER.w, TOWER.d)];
  const b = bounds(faces);
  return { x: b.x - 3, y: b.y - 3, w: b.w + 6, h: b.h + 6 };
}

/**
 * The model's images (public/apps/clavis/model/), rendered by
 * tools/clavis-model from scene.ts: `scale` is pixels per unit of the
 * viewBox, `widths` the files' widths (a small one for phones where there
 * are two). A file is `<name>.webp`, or `<name>-<width>.webp` where there are two.
 */
const sized = (name: string, b: { w: number }, scale: number, two: boolean) => {
  const full = Math.round(b.w * scale);
  return { name, scale, widths: two ? [Math.round(full / 2), full] : [full] } as const;
};
/** The times of day the model is lit for: the hub shows the visitor's own (`skyAt`), the owner's morning is at dawn. */
export type Sky = "night" | "dawn" | "day" | "dusk";
export const SKIES: readonly Sky[] = ["night", "dawn", "day", "dusk"];
/** The time of day at an hour of the clock (0–24): no place and no season, only the visitor's own clock. */
export const skyAt = (hour: number): Sky => (hour < 5.5 || hour >= 20 ? "night" : hour < 7.5 ? "dawn" : hour < 17.5 ? "day" : "dusk");

export const MODEL_IMAGES = {
  exteriorNight: sized("exterior-night", exteriorBox(), 22, false),
  exteriorDawn: sized("exterior-dawn", exteriorBox(), 22, false),
  exteriorDay: sized("exterior-day", exteriorBox(), 22, false),
  exteriorDusk: sized("exterior-dusk", exteriorBox(), 22, false),
  ground: sized("floor-ground", floorBox(0), 56, true),
  guest: sized("floor-guest", floorBox(1), 72, true),
  people3: sized("floor-3-people", floorBox(1), 72, true),
  people12: sized("floor-12-people", floorBox(1), 72, true),
} as const;
export type ModelImage = (typeof MODEL_IMAGES)[keyof typeof MODEL_IMAGES];
/** The model from outside at a time of day; and, cut out of the same view, what comes and goes on its forecourt (`life`) and its trees' leaves (`leaf`). */
export const exteriorImage = (sky: Sky): ModelImage => ({ night: MODEL_IMAGES.exteriorNight, dawn: MODEL_IMAGES.exteriorDawn, day: MODEL_IMAGES.exteriorDay, dusk: MODEL_IMAGES.exteriorDusk })[sky];
export const lifeSrc = (sky: Sky, part: "life" | "leaf") => `/apps/clavis/model/exterior-${sky}-${part}.webp`;
export const modelSrc = (img: ModelImage, width: number = img.widths[img.widths.length - 1]) =>
  `/apps/clavis/model/${img.name}${img.widths.length > 1 ? `-${width}` : ""}.webp`;

/** Where the camera stops in a cutaway: a world point and how close it comes. */
export type Stop = { at: V2; zoom: number };

/**
 * Where the open guest floor's camera stops for the night's two moments on
 * it: over the arrival's room (N0`i`), and at the door of the room the
 * request comes from. The stops on one floor share one zoom: a browser draws
 * a layer for the scale it is shown at, and a stop at another zoom would have
 * it draw the floor again in the first frame of the move there (a dropped
 * frame, measured).
 */
export const roomStop = (i: number): Stop => ({ at: P(roomRect(i).x + 3, roomRect(i).y + 3, 0.6), zoom: 1.55 });
export const doorStop = (i: number): Stop => ({ at: P(roomRect(i).x + 3, roomRect(i).side === "lit" ? 8.8 : 5.2, 0.6), zoom: 1.55 });

/** A guest floor seen whole (a detour from the tower). */
export function floorOverview(): Stop {
  return { at: P(TOWER.w / 2, TOWER.d / 2, 0), zoom: 1.05 };
}

/* ── What comes and goes outside ── */

/** A way across the forecourt: plan positions in metres, each with the part of the loop (0–1) it is reached at; `gone` is out of sight there. */
export type Way = readonly { t: number; at: readonly [number, number]; gone?: boolean }[];
type Mover = { id: string; kind: "car" | "person"; look: readonly string[]; at: readonly [number, number]; seconds: number; delay: number; way: Way };

/**
 * The forecourt's life. In the model's pictures each mover stands at its `at`
 * and is cut out of the view with its shadow (scene.ts tags them; the tool
 * renders them alone); on the page each is a small picture of its own that
 * travels its `way`, over and over. A car's position is its rear corner, a
 * person's the spot they stand on. The places they are cut from are apart on
 * the picture, and clear of the street lamps' posts in front of the lane. Cars come in on the lane by the kerb
 * (y 22.1), stop under the canopy, and leave by the outer lane (y 23.3), past
 * the car that stays parked.
 */
export const LIFE: { movers: readonly Mover[]; trees: readonly (readonly [number, number, number])[] } = {
  movers: [
    {
      id: "taxi",
      kind: "car",
      look: ["taxi"],
      at: [5.5, 22.1],
      seconds: 34,
      delay: -3,
      way: [
        { t: 0, at: [-10, 22.1], gone: true },
        { t: 0.04, at: [-6.5, 22.1] },
        { t: 0.24, at: [4.6, 22.1] },
        { t: 0.5, at: [4.6, 22.1] },
        { t: 0.62, at: [11, 22.5] },
        { t: 0.73, at: [19, 23.3] },
        { t: 0.88, at: [30.5, 23.3] },
        { t: 0.92, at: [34, 23.3], gone: true },
        { t: 1, at: [34, 23.3], gone: true },
      ],
    },
    {
      id: "car",
      kind: "car",
      look: ["carWhite"],
      at: [19.5, 23.3],
      seconds: 23,
      delay: -15,
      way: [
        { t: 0, at: [-10, 23.3], gone: true },
        { t: 0.06, at: [-6.5, 23.3] },
        { t: 0.52, at: [30.5, 23.3] },
        { t: 0.58, at: [34, 23.3], gone: true },
        { t: 1, at: [34, 23.3], gone: true },
      ],
    },
    {
      // Out of the taxi and in through the doors: on the taxi's own clock.
      id: "guest",
      kind: "person",
      look: ["guestBlue", "hairBrown", "skin"],
      at: [-1.5, 20.5],
      seconds: 34,
      delay: -3,
      way: [
        { t: 0, at: [6.1, 21.4], gone: true },
        { t: 0.27, at: [6.1, 21.4], gone: true },
        { t: 0.29, at: [6.3, 21.2] },
        { t: 0.4, at: [10, 20] },
        { t: 0.47, at: [10, 18.6] },
        { t: 0.49, at: [10, 18.2], gone: true },
        { t: 1, at: [10, 18.2], gone: true },
      ],
    },
    {
      id: "leaver",
      kind: "person",
      look: ["guestRose", "hair", "skin"],
      at: [14.5, 20.5],
      seconds: 41,
      delay: -20,
      way: [
        { t: 0, at: [10.9, 18.2], gone: true },
        { t: 0.02, at: [10.9, 18.6] },
        { t: 0.09, at: [11.8, 20.5] },
        { t: 0.5, at: [28.5, 20.5] },
        { t: 0.53, at: [30, 20.5], gone: true },
        { t: 1, at: [30, 20.5], gone: true },
      ],
    },
    {
      id: "stroller",
      kind: "person",
      look: ["guestTan", "hairBrown", "skinDeep"],
      at: [29.5, 20.5],
      seconds: 47,
      delay: -6,
      way: [
        { t: 0, at: [-5.5, 20.5], gone: true },
        { t: 0.03, at: [-4, 20.5] },
        { t: 0.4, at: [8.4, 20.4] },
        { t: 0.47, at: [9.6, 18.6] },
        { t: 0.49, at: [9.6, 18.2], gone: true },
        { t: 1, at: [9.6, 18.2], gone: true },
      ],
    },
  ],
  // Trees at the plinth's corners, clear of the building's outline: x, y, size.
  trees: [
    [-8.4, 25.3, 1],
    [-8.7, 21.4, 0.9],
    [-5.2, 25.7, 0.85],
    [33.4, 25.3, 0.92],
    [35.3, 21.6, 0.84],
    [35.5, 16.8, 0.8],
    [35.5, -1.6, 0.95],
    [35.3, -6.0, 0.85],
  ],
};

/** The part of the exterior's drawing a mover at `at` is cut from: itself, and room for the shadow it casts at any time of day. */
export function moverBox(kind: "car" | "person", at: readonly [number, number]): { x: number; y: number; w: number; h: number } {
  const [x, y] = at;
  const solid = kind === "car" ? box(x, y, 0, 4.3, 1.8, 1.5) : box(x - 0.3, y - 0.2, 0, 0.6, 0.4, 1.8);
  const b = bounds(Object.values(solid));
  const [side, foot] = kind === "car" ? [2.6, 1.7] : [2.2, 1.3];
  return { x: b.x - side, y: b.y - 0.4, w: b.w + 2 * side, h: b.h + 0.4 + foot };
}

/**
 * The forecourt's cut-outs, kept as one small picture a part: what comes and
 * goes (`life`) and the trees' crowns (`leaf`). Each is cut out of the
 * exterior's own render at its full size, as the whole pixels its box covers
 * (`sx`, `sy`, `sw`, `sh`), and laid beside the last (`ax`, `ay`); `scale` is
 * that render's pixels to a unit of the drawing.
 *
 * They were first kept in place, in a picture the size of the exterior:
 * twelve million pixels to decode for thirteen small pieces, which held
 * WebKit's main thread for 97 ms a picture (measured) when the dawn's were
 * asked for in the middle of the night. Together they are a tenth of a
 * megapixel.
 */
export function lifeAtlas(part: "life" | "leaf"): { w: number; h: number; scale: number; cuts: { sx: number; sy: number; sw: number; sh: number; ax: number; ay: number }[] } {
  const vb = exteriorBox();
  const k = MODEL_IMAGES.exteriorNight.scale;
  const [W, H] = [Math.round(vb.w * k), Math.round(vb.h * k)];
  const boxes = part === "life" ? LIFE.movers.map((m) => moverBox(m.kind, m.at)) : LIFE.trees.map((t) => crownBox(t));
  let ax = 0;
  let h = 0;
  const cuts = boxes.map((b) => {
    const [x0, y0] = [(b.x - vb.x) * k, (b.y - vb.y) * k];
    const [sx, sy] = [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0))];
    const cut = { sx, sy, sw: Math.min(W, Math.ceil(x0 + b.w * k)) - sx, sh: Math.min(H, Math.ceil(y0 + b.h * k)) - sy, ax, ay: 0 };
    // Two clear pixels between pieces: one read a little past its edge finds nothing, not its neighbour.
    ax += cut.sw + 2;
    h = Math.max(h, cut.sh);
    return cut;
  });
  return { w: ax - 2, h, scale: k, cuts };
}

/** A tree's crown in the exterior's drawing, and the top of its trunk (which it sways about) as fractions of that box. */
export function crownBox(tree: readonly [number, number, number]): { x: number; y: number; w: number; h: number; pivot: V2 } {
  const [x, y, s] = tree;
  const [cx, cy] = P(x, y, 2.9 * s);
  const r = 2.05 * s;
  const [tx, ty] = P(x, y, 1.7 * s);
  return { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, pivot: [(tx - (cx - r)) / (2 * r), (ty - (cy - r)) / (2 * r)] };
}
