import { clamp01, easeInOut, easeOut, lerp, seg, smooth, type View } from "@/components/services/scene/engine";

import { ADVANCES, BILL_ITEMS, DEPOSIT, EXPENSES, NET, RENT, TOTAL_BILL, rupees } from "./booking";
import type { Painter } from "./painter";

/**
 * THE HALL. A marriage hall's plan, plotted as luminous line art on the
 * night ground, and one booking flowing through it as the visitor scrolls:
 * the date is held, the advances land in the office, the evening happens
 * and the hall lights up, the bill is itemised from where each line was
 * used, and the books close on the margin.
 *
 * Sources: see ./booking.ts for every figure and word. The building is a
 * GENERIC marriage hall (entrance, hall floor with seating, stage, dining,
 * kitchen, rooms, office, and the services the bill names: AC, generator,
 * EB and water), drawn in code and labelled illustrative. It is not the
 * client's hall and carries no dimensions.
 *
 * World units are metres, roughly. x runs east, z south (toward the
 * camera), y up; the plan lies on y = 0. Walls are cut at sill height, the
 * way an architect's model is, so the rooms read from above.
 */

/* ─── Geometry ──────────────────────────────────────────────────────── */

type Shape = {
  pts: Float32Array;
  n: number;
  /** Cumulative world length at each vertex, and the total. */
  cum: Float32Array;
  len: number;
  /** Mean z, for depth cueing. */
  cz: number;
};

function shape(points: number[][]): Shape {
  const n = points.length;
  const pts = new Float32Array(n * 3);
  const cum = new Float32Array(n);
  let len = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    pts[i * 3] = points[i][0];
    pts[i * 3 + 1] = points[i][1];
    pts[i * 3 + 2] = points[i][2];
    cz += points[i][2];
    if (i > 0) {
      const dx = points[i][0] - points[i - 1][0];
      const dy = points[i][1] - points[i - 1][1];
      const dz = points[i][2] - points[i - 1][2];
      len += Math.hypot(dx, dy, dz);
    }
    cum[i] = len;
  }
  return { pts, n, cum, len: Math.max(1e-6, len), cz: cz / n };
}

/** A rectangle on the plane y, closed. */
const rect = (x0: number, z0: number, x1: number, z1: number, y = 0) =>
  shape([
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
    [x0, y, z0],
  ]);

/** A circle on the plane y. */
function ring(cx: number, cz: number, r: number, y = 0, seg = 24): Shape {
  const pts: number[][] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
  }
  return shape(pts);
}

/** An arc on the plane y (a door's swing). */
function arc(cx: number, cz: number, r: number, a0: number, a1: number, y = 0, seg = 10): Shape {
  const pts: number[][] = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + ((a1 - a0) * i) / seg;
    pts.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
  }
  return shape(pts);
}

const line = (a: number[], b: number[]) => shape([a, b]);

/** A box's twelve edges as four shapes (bottom, top, and the uprights). */
function box(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): Shape[] {
  return [
    rect(x0, z0, x1, z1, y0),
    rect(x0, z0, x1, z1, y1),
    shape([
      [x0, y0, z0],
      [x0, y1, z0],
    ]),
    shape([
      [x1, y0, z0],
      [x1, y1, z0],
    ]),
    shape([
      [x1, y0, z1],
      [x1, y1, z1],
    ]),
    shape([
      [x0, y0, z1],
      [x0, y1, z1],
    ]),
  ];
}

/* Walls: centre-line runs (x, z), split at every door, with a thickness. */

const H = 1.15;

type Wall = {
  /** Its two faces, at the floor and at the cut. */
  faces: Shape[];
  tops: Shape[];
  /** End caps and uprights at corners and jambs. */
  caps: Shape[];
  ups: Shape[];
  s: number;
  e: number;
};

function offsetRun(run: number[][], d: number): number[][] {
  const n = run.length;
  const nx: number[] = [];
  const nz: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = run[i + 1][0] - run[i][0];
    const dz = run[i + 1][1] - run[i][1];
    const l = Math.hypot(dx, dz) || 1;
    nx.push(-dz / l);
    nz.push(dx / l);
  }
  const out: number[][] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) out.push([run[0][0] + nx[0] * d, run[0][1] + nz[0] * d]);
    else if (i === n - 1) out.push([run[i][0] + nx[i - 1] * d, run[i][1] + nz[i - 1] * d]);
    else {
      let mx = nx[i - 1] + nx[i];
      let mz = nz[i - 1] + nz[i];
      const ml = Math.hypot(mx, mz) || 1;
      mx /= ml;
      mz /= ml;
      const k = d / (mx * nx[i] + mz * nz[i] || 1);
      out.push([run[i][0] + mx * k, run[i][1] + mz * k]);
    }
  }
  return out;
}

function wall(run: number[][], t: number, s: number, e: number): Wall {
  const a = offsetRun(run, t / 2);
  const b = offsetRun(run, -t / 2);
  const at = (pts: number[][], y: number) => shape(pts.map(([x, z]) => [x, y, z]));
  const caps = [
    shape([
      [a[0][0], H, a[0][1]],
      [b[0][0], H, b[0][1]],
    ]),
    shape([
      [a[a.length - 1][0], H, a[a.length - 1][1]],
      [b[b.length - 1][0], H, b[b.length - 1][1]],
    ]),
  ];
  const ups: Shape[] = [];
  for (const side of [a, b]) {
    for (const [x, z] of side) {
      ups.push(
        shape([
          [x, 0, z],
          [x, H, z],
        ]),
      );
    }
  }
  return { faces: [at(a, 0), at(b, 0)], tops: [at(a, H), at(b, H)], caps, ups, s, e };
}

// The shell: one rectangle, 32 × 22, broken by the entrance, the kitchen's
// service door and the yard door.
const EXT = 0.36;
const INT = 0.2;
const WALLS: Wall[] = [];
{
  const runs: [number[][], number][] = [
    // Exterior, drafted as one sweep from the entrance's west jamb round.
    [[[-2.2, 10], [-14, 10], [-14, -12], [18, -12], [18, 6]], EXT],
    [[[18, 7.2], [18, 10], [15.8, 10]], EXT],
    [[[14.6, 10], [2.2, 10]], EXT],
    // The main hall's flanks.
    [[[-8, -12], [-8, -10.4]], INT],
    [[[-8, -9.4], [-8, -5.6]], INT],
    [[[-8, -4.6], [-8, -0.5]], INT],
    [[[-8, 0.5], [-8, 7.6]], INT],
    [[[-8, 8.6], [-8, 10]], INT],
    [[[8, -12], [8, -4.6]], INT],
    [[[8, -2.6], [8, 10]], INT],
    // The west wing: two rooms, a store, the office.
    [[[-14, -7.5], [-8, -7.5]], INT],
    [[[-14, -3], [-8, -3]], INT],
    [[[-14, 3], [-8, 3]], INT],
    // Dining | kitchen, with the serving opening.
    [[[8, 1], [12, 1]], INT],
    [[[14, 1], [18, 1]], INT],
  ];
  const lens = runs.map(([r]) => {
    let l = 0;
    for (let i = 1; i < r.length; i++) l += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
    return l;
  });
  const total = lens.reduce((s, l) => s + l, 0);
  // The shell over the first half of the drafting window, the partitions
  // over the second, each in proportion to its length.
  let acc = 0;
  runs.forEach(([r, t], i) => {
    const s = 0.06 + (acc / total) * 0.3;
    acc += lens[i];
    const e = 0.06 + (acc / total) * 0.3 + 0.03;
    WALLS.push(wall(r, t, s, e));
  });
}

/**
 * Doors: a swing arc and a leaf. The arc runs from the closed angle `a0` to
 * the open one `a1`; leaves are drawn open, as a plan draws them, except the
 * entrance pair, which stand closed until the evening opens them.
 */
type Door = { swing: Shape; hx: number; hz: number; r: number; a0: number; a1: number; evening: boolean };
const DOORS: Door[] = [];
{
  const add = (hx: number, hz: number, r: number, a0: number, a1: number, evening = false) => {
    DOORS.push({ swing: arc(hx, hz, r, a0, a1), hx, hz, r, a0, a1, evening });
  };
  const PI = Math.PI;
  // The entrance: a pair, swinging into the hall.
  add(-2.2, 9.82, 2.2, 0, -PI / 2, true);
  add(2.2, 9.82, 2.2, PI, PI * 1.5, true);
  // Rooms, store and office, opening into themselves off the hall's flank.
  add(-8.1, -10.4, 1, PI / 2, PI);
  add(-8.1, -5.6, 1, PI / 2, PI);
  add(-8.1, -0.5, 1, PI / 2, PI);
  add(-8.1, 7.6, 1, PI / 2, PI);
  // Dining, a pair off the hall's east flank.
  add(8.1, -4.6, 1, PI / 2, 0);
  add(8.1, -2.6, 1, PI * 1.5, PI * 2);
  // The kitchen's service door and its yard door.
  add(14.6, 9.82, 1.2, 0, -PI / 2);
  add(17.82, 7.2, 1.2, PI * 1.5, PI);
}

/* The hall floor: two blocks of chairs facing the stage across a centre
   aisle. Chair centres, row by row from the stage back. */
const ROWS = 13;
const PER = 8;
const CHAIRS = new Float32Array(ROWS * PER * 2 * 2);
for (let r = 0; r < ROWS; r++) {
  const z = -6.2 + r * 1.05;
  for (let c = 0; c < PER; c++) {
    const x = 1.75 + c * 0.7;
    const o = (r * PER * 2 + c * 2) * 2;
    CHAIRS[o] = -x;
    CHAIRS[o + 1] = z;
    CHAIRS[o + 2] = x;
    CHAIRS[o + 3] = z;
  }
}
const N_CHAIRS = ROWS * PER * 2;
const CHAIR = 0.22;

/* Furniture and fittings, each with its moment in the plot. */
type Part = { shapes: Shape[]; s: number; e: number; a: number; w?: number; key?: string };
const STAGE_Y = 0.6;
const PARTS: Part[] = [
  // The stage: a platform, its steps, a backdrop, and a canopy over the
  // couple's seats.
  {
    key: "stage",
    shapes: [
      ...box(-5, -11.82, 5, -8.6, 0, STAGE_Y),
      rect(-1.6, -8.6, 1.6, -8.2, 0.45),
      rect(-1.6, -8.2, 1.6, -7.8, 0.3),
      rect(-1.6, -7.8, 1.6, -7.4, 0.15),
      shape([
        [-4.6, STAGE_Y, -11.7],
        [-4.6, 2.3, -11.7],
        [4.6, 2.3, -11.7],
        [4.6, STAGE_Y, -11.7],
      ]),
      ...[-2.2, 2.2].flatMap((x) =>
        [-11.1, -9.3].map((z) =>
          shape([
            [x, STAGE_Y, z],
            [x, 2.7, z],
          ]),
        ),
      ),
      rect(-2.2, -11.1, 2.2, -9.3, 2.7),
      rect(-1.3, -10.6, 1.3, -9.9, STAGE_Y),
    ],
    s: 0.44,
    e: 0.58,
    a: 0.78,
    w: 1.15,
  },
  // Dining: three long tables, seats down both sides.
  {
    key: "dining",
    shapes: [10.4, 13, 15.6].flatMap((x) => {
      const ticks: Shape[] = [rect(x - 0.45, -10.6, x + 0.45, -1)];
      const pts: number[][] = [];
      for (let z = -10.2; z <= -1.3; z += 0.8) {
        pts.push([x - 0.62, 0, z], [x - 0.9, 0, z]);
      }
      for (let i = 0; i < pts.length; i += 2) ticks.push(shape([pts[i], pts[i + 1]]));
      const pts2: number[][] = [];
      for (let z = -10.2; z <= -1.3; z += 0.8) pts2.push([x + 0.62, 0, z], [x + 0.9, 0, z]);
      for (let i = 0; i < pts2.length; i += 2) ticks.push(shape([pts2[i], pts2[i + 1]]));
      return ticks;
    }),
    s: 0.6,
    e: 0.72,
    a: 0.5,
  },
  // Kitchen: the range on the east wall, two big vessels, a prep table and
  // the wash.
  {
    key: "kitchen",
    shapes: [
      ...box(16.8, 2, 17.7, 9.2, 0, 0.85),
      ring(11, 3.6, 0.6, 0.02, 18),
      ring(11, 5.2, 0.6, 0.02, 18),
      ring(11, 3.6, 0.45, 0.02, 14),
      ring(11, 5.2, 0.45, 0.02, 14),
      rect(12.6, 6.4, 15.6, 7.5),
      rect(9, 8.9, 11.2, 9.65),
      rect(9.2, 9.0, 10, 9.55),
      rect(10.2, 9.0, 11, 9.55),
    ],
    s: 0.62,
    e: 0.74,
    a: 0.52,
  },
  // Rooms: a bed and a wardrobe each.
  {
    key: "rooms",
    shapes: [
      rect(-13.6, -11.4, -11.4, -9.6),
      line([-13.3, 0, -11.4], [-13.3, 0, -9.6]),
      rect(-9.6, -11.6, -8.5, -9.4),
      rect(-13.6, -6.9, -11.4, -5.1),
      line([-13.3, 0, -6.9], [-13.3, 0, -5.1]),
      rect(-9.6, -6.9, -8.5, -4.9),
    ],
    s: 0.66,
    e: 0.76,
    a: 0.46,
  },
  // Store: shelving.
  {
    key: "store",
    shapes: [rect(-13.7, -2.5, -12.9, 2.5), rect(-11.2, -2.5, -10.4, 2.5)],
    s: 0.68,
    e: 0.77,
    a: 0.32,
  },
  // Office: the desk, its chair, a cabinet.
  {
    key: "office",
    shapes: [rect(-12.6, 5.9, -10.2, 6.9), rect(-11.7, 7.3, -11.1, 7.9), rect(-13.75, 3.5, -13.25, 6.2)],
    s: 0.68,
    e: 0.78,
    a: 0.6,
  },
  // The portico: a canopy (overhead, dashed in the drawing) on two posts,
  // and the steps.
  {
    key: "portico",
    shapes: [
      line([-3.2, 0, 10.75], [3.2, 0, 10.75]),
      line([-3.2, 0, 11.5], [3.2, 0, 11.5]),
      line([-3.2, 0, 12.25], [3.2, 0, 12.25]),
      line([-3.2, 0, 10.2], [-3.2, 0, 12.25]),
      line([3.2, 0, 10.2], [3.2, 0, 12.25]),
      line([-3.5, 0, 13], [-3.5, 2.3, 13]),
      line([3.5, 0, 13], [3.5, 2.3, 13]),
      shape([
        [-3.5, 2.3, 10.2],
        [-3.5, 2.3, 13],
        [3.5, 2.3, 13],
        [3.5, 2.3, 10.2],
      ]),
    ],
    s: 0.4,
    e: 0.5,
    a: 0.5,
  },
];

/* Services: what the bill names, where it lives. */
const AC_Z = [-6, -1, 4];
const AC: Shape[] = AC_Z.flatMap((z) => [
  ...box(-7.82, z - 0.6, -7.42, z + 0.6, H - 0.02, H + 0.28),
  ...box(7.42, z - 0.6, 7.82, z + 0.6, H - 0.02, H + 0.28),
]);
const GEN = [...box(19.6, 4.8, 22.6, 8.2, 0, 1.4), line([19.6, 1.4, 4.8], [22.6, 1.4, 8.2]), line([22.6, 1.4, 4.8], [19.6, 1.4, 8.2]), line([22.1, 1.4, 5.3], [22.1, 2.3, 5.3])];
const WATER = [ring(21, -2, 1.45, 0, 28), ring(21, -2, 1.18, 0, 28), rect(20.6, -2.4, 21.4, -1.6)];
const EB = [...box(6.25, 10.2, 6.95, 10.5, 0.55, 1.25)];
const EB_LINE = line([6.6, 0, 15.2], [6.6, 0, 10.5]);
const LIGHTS: number[][] = [];
for (const z of [6, 2, -2, -6]) for (const x of [-5.4, -1.8, 1.8, 5.4]) LIGHTS.push([x, 2.9, z]);

/* The structural grid: lettered west to east, numbered north to south. */
const GRID_X = [
  [-14, "A"],
  [-8, "B"],
  [0, "C"],
  [8, "D"],
  [18, "E"],
] as const;
const GRID_Z = [
  [-12, "1"],
  [-3, "2"],
  [1, "3"],
  [10, "4"],
] as const;
// The far bubbles sit a unit nearer than a plan would put them: any further
// and the far corner's ran up under the header rail.
const GRID_LX = GRID_X.map(([x]) => line([x, 0, -13.6], [x, 0, 12.4]));
const GRID_LZ = GRID_Z.map(([z]) => line([-16.6, 0, z], [24.6, 0, z]));

/* Where things are, for labels, packets and leaders. */
const AT = {
  hallLabel: [0, 0, 8.1],
  stage: [0, STAGE_Y, -10.2],
  stageLabel: [0, STAGE_Y, -8.95],
  entrance: [0, 0, 14.1],
  dining: [13, 0, -11.35],
  kitchen: [13.6, 0, 2.2],
  rooms: [-11, 0, -8.3],
  office: [-11, 0, 4.1],
  desk: [-11.4, 0.05, 6.4],
  gen: [21.1, 1.4, 6.5],
  genLabel: [21.1, 0, 9.2],
  water: [21, 0, -4.25],
  waterAt: [22.45, 0, -2],
  eb: [6.6, 1.25, 10.35],
  ebLabel: [7.4, 0, 12.6],
  acEast: [7.82, H + 0.28, -6],
  hallCorner: [7.5, 0, -11.4],
  floor: [7.6, 0, 3.5],
  kitchenAt: [16.8, 0.85, 4.5],
  officeAt: [-10.2, 0.05, 6.4],
  stackAt: [-13.6, 0, 11.6],
} as const;

/* Every string the frame prints, built once (no formatting per frame). */
const ADV_LABEL = ADVANCES.map((a) => `ADV ${a.n} · ${a.method.toUpperCase()} · ${rupees(a.amount)}`);
const ADV_NAME = ADVANCES.map((a) => `ADV ${a.n} · ${a.method.toUpperCase()}`);
const ADV_AMT = ADVANCES.map((a) => rupees(a.amount));
const ADV_SUM = [0, 1, 2, 3].map((n) => rupees(ADVANCES.slice(0, n).reduce((s, x) => s + x.amount, 0)));
const ADV_COUNT = [0, 1, 2, 3].map((n) => `ADVANCES · ${n} OF 3`);
/* `short` is the row's name on a narrow schedule (a tablet held upright),
   where the long one ran into its own amount. */
const BILL_ROWS = [
  { name: "HALL RENT · ON THE BOOKING", short: "HALL RENT", amt: rupees(RENT), src: AT.hallCorner, also: null },
  { name: `AC · ${BILL_ITEMS[0].unit.toUpperCase()}`, short: "", amt: rupees(BILL_ITEMS[0].amount), src: AT.acEast, also: null },
  { name: `GENERATOR · ${BILL_ITEMS[1].unit.toUpperCase()}`, short: "", amt: rupees(BILL_ITEMS[1].amount), src: AT.gen, also: null },
  { name: "CLEANING", short: "", amt: rupees(BILL_ITEMS[2].amount), src: AT.floor, also: null },
  { name: "EB AND WATER", short: "", amt: rupees(BILL_ITEMS[3].amount), src: AT.waterAt, also: AT.eb },
];
const DEPOSIT_NAME = "DEPOSIT · BANK ACCOUNT";
const DEPOSIT_SHORT = "BANK DEPOSIT";
/** Below this schedule width the long names give way to the short ones. */
const SCHEDULE_FULL = 248;
const TOTAL_TXT = rupees(TOTAL_BILL);
const DEPOSIT_TXT = `+${rupees(DEPOSIT)}`;
const EXP_NAME = EXPENSES.map((e) => e.label.toUpperCase());
const EXP_AMT = EXPENSES.map((e) => `−${rupees(e.amount)}`);
const NET_TXT = rupees(NET);
const NAMES: [readonly number[], string, boolean][] = [
  [AT.hallLabel, "MAIN HALL", false],
  [AT.stageLabel, "STAGE", false],
  [AT.entrance, "ENTRANCE", false],
  [AT.dining, "DINING", false],
  [AT.kitchen, "KITCHEN", false],
  [AT.rooms, "ROOMS", false],
  [AT.office, "OFFICE", false],
  [AT.genLabel, "GENERATOR", true],
  [AT.water, "WATER", false],
  [AT.ebLabel, "EB", false],
];

/* Packet paths, in the plan. Cash and the cheque come in by the entrance;
   the online advance arrives through the wall from off the sheet. */
const PATH_DOOR = shape([
  [0.6, 0.05, 15.4],
  [0.6, 0.05, 10],
  [-3.4, 0.05, 8.8],
  [-8, 0.05, 8.1],
  [-10.2, 0.05, 7.1],
  [-11.4, 0.05, 6.4],
]);
const PATH_ONLINE = shape([
  [-26, 0.05, 4.6],
  [-14, 0.05, 5.6],
  [-11.4, 0.05, 6.4],
]);
const PATH_DEPOSIT = shape([
  [-11.4, 0.05, 6.4],
  [-8.6, 0.05, 8.9],
  [7, 0.05, 8.9],
  [7.6, 0.05, 9.4],
]);

/* The held hall: a dashed perimeter just inside the walls. */
const HELD = rect(-7.45, -11.4, 7.45, 9.4, 0.02);
/* The shell's outer face, traced once when the books close. */
const SHELL = rect(-14.18, -12.18, 18.18, 10.18, H);

/* The extent the camera frames: the building, its portico and yard. */
const BOUNDS = [
  [-14.2, 0, -12.3],
  [22.8, 0, -12.3],
  [22.8, 0, 13.2],
  [-14.2, 0, 13.2],
  [-14.2, 1.4, -12.3],
  [22.8, 1.4, -12.3],
  [22.8, 1.4, 13.2],
  [-14.2, 1.4, 13.2],
];

/* ─── Camera ─────────────────────────────────────────────────────────── */

export type Cam = { yaw: number; pitch: number; zoom: number; fx: number; fz: number; w: number };

/** One framing per chapter. `w` is how far the focus point, rather than the
 *  whole building, is centred in the frame. */
export const CAMS: Cam[] = [
  { yaw: -0.3, pitch: 0.98, zoom: 1.04, fx: 4, fz: 0.5, w: 0 },
  { yaw: -0.4, pitch: 0.9, zoom: 1.14, fx: -5.4, fz: 5.2, w: 0.62 },
  // The evening: lower and closer, on the lit floor and the stage.
  { yaw: -0.1, pitch: 0.74, zoom: 1.3, fx: 0, fz: -1.4, w: 0.78 },
  { yaw: -0.24, pitch: 1.0, zoom: 1, fx: 4, fz: 0.5, w: 0 },
  { yaw: -0.32, pitch: 1.04, zoom: 0.97, fx: 4, fz: 0.5, w: 0.1 },
];

/** The camera at chapter coordinate `u`: it holds through each chapter and
 *  moves while the next one's copy cuts in. */
export function camAt(u: number, out: Cam, cams: Cam[] = CAMS): Cam {
  const last = cams.length - 1;
  const v = Math.min(last, Math.max(0, u));
  const i = Math.min(last - 1, Math.floor(v));
  const f = smooth(seg(v - i, 0.4, 0.92));
  const a = cams[i];
  const b = cams[i + 1];
  out.yaw = lerp(a.yaw, b.yaw, f);
  out.pitch = lerp(a.pitch, b.pitch, f);
  out.zoom = lerp(a.zoom, b.zoom, f);
  out.fx = lerp(a.fx, b.fx, f);
  out.fz = lerp(a.fz, b.fz, f);
  out.w = lerp(a.w, b.w, f);
  return out;
}

const DIST = 64;
const Q = new Float32Array(3);

/** Point the view at the region, framed by `cam`. */
function frame(view: View, cam: Cam, x0: number, x1: number, y0: number, y1: number, px: number, py: number): number {
  const yaw = cam.yaw + px * 0.05;
  const pitch = cam.pitch + py * 0.035;
  view.set(yaw, pitch, DIST, DIST, 0, 0);
  let l = Infinity;
  let r = -Infinity;
  let t = Infinity;
  let b = -Infinity;
  for (const p of BOUNDS) {
    view.pt(p[0], p[1], p[2], Q);
    if (Q[0] < l) l = Q[0];
    if (Q[0] > r) r = Q[0];
    if (Q[1] < t) t = Q[1];
    if (Q[1] > b) b = Q[1];
  }
  view.pt(cam.fx, 0, cam.fz, Q);
  const fx = Q[0];
  const fy = Q[1];
  const k = Math.min((x1 - x0) / (r - l), (y1 - y0) / (b - t)) * cam.zoom;
  const cx = lerp((l + r) / 2, fx, cam.w);
  const cy = lerp((t + b) / 2, fy, cam.w);
  view.set(yaw, pitch, DIST, DIST * k, (x0 + x1) / 2 - cx * k, (y0 + y1) / 2 - cy * k);
  view.radius = 24;
  return k;
}

/* ─── Drawing helpers ────────────────────────────────────────────────── */

const W = new Float32Array(64 * 3);
const S = new Float32Array(64 * 3);
const TIP = new Float32Array(2);
const DOTS = new Float32Array(N_CHAIRS * 2);
const LAMPS = new Float32Array(N_CHAIRS * 2);
const P = new Float32Array(3);
const R = new Float32Array(3);

/** Depth cue by the shape's mean z: the far end of the hall recedes. */
const cue = (z: number) => 0.74 + 0.26 * clamp01((z + 12) / 25);

/**
 * Project `sh` (its y scaled by `ys`) and stroke the first `t` of its length.
 * Returns true if it stopped part-way, with the tip in TIP.
 */
function draw(p: Painter, view: View, sh: Shape, t: number, a: number, w = 1.1, hot = false, glow = 0.8, ys = 1): boolean {
  if (t <= 0 || a <= 0.003) return false;
  const n = sh.n;
  for (let i = 0; i < n; i++) {
    W[i * 3] = sh.pts[i * 3];
    W[i * 3 + 1] = sh.pts[i * 3 + 1] * ys;
    W[i * 3 + 2] = sh.pts[i * 3 + 2];
  }
  view.project(W, n, S);
  const stop = t >= 1 ? sh.len : t * sh.len;
  p.open(glow > 0);
  p.mv(S[0], S[1]);
  let partial = false;
  for (let i = 1; i < n; i++) {
    if (sh.cum[i] <= stop) {
      p.ln(S[i * 3], S[i * 3 + 1]);
      continue;
    }
    const k = (stop - sh.cum[i - 1]) / Math.max(1e-6, sh.cum[i] - sh.cum[i - 1]);
    const x = S[(i - 1) * 3] + (S[i * 3] - S[(i - 1) * 3]) * k;
    const y = S[(i - 1) * 3 + 1] + (S[i * 3 + 1] - S[(i - 1) * 3 + 1]) * k;
    p.ln(x, y);
    TIP[0] = x;
    TIP[1] = y;
    partial = true;
    break;
  }
  p.stroke(a * cue(sh.cz), w, hot, glow);
  return partial;
}

/** A dashed version of `draw`, for things overhead and things only held. */
function dashed(p: Painter, view: View, sh: Shape, t: number, a: number, w = 1, hot = false, dash = 0.55, gap = 0.4, glow = 0.5): void {
  if (t <= 0 || a <= 0.003) return;
  const n = sh.n;
  for (let i = 0; i < n; i++) {
    W[i * 3] = sh.pts[i * 3];
    W[i * 3 + 1] = sh.pts[i * 3 + 1];
    W[i * 3 + 2] = sh.pts[i * 3 + 2];
  }
  view.project(W, n, S);
  const stop = Math.min(1, t) * sh.len;
  p.open(glow > 0);
  const period = dash + gap;
  for (let i = 1; i < n; i++) {
    const c0 = sh.cum[i - 1];
    const c1 = Math.min(sh.cum[i], stop);
    if (c1 <= c0) break;
    const L = sh.cum[i] - c0 || 1;
    for (let d = Math.floor(c0 / period) * period; d < c1; d += period) {
      const a0 = Math.max(c0, d);
      const a1 = Math.min(c1, d + dash);
      if (a1 <= a0) continue;
      const k0 = (a0 - c0) / L;
      const k1 = (a1 - c0) / L;
      const ax = S[(i - 1) * 3] + (S[i * 3] - S[(i - 1) * 3]) * k0;
      const ay = S[(i - 1) * 3 + 1] + (S[i * 3 + 1] - S[(i - 1) * 3 + 1]) * k0;
      const bx = S[(i - 1) * 3] + (S[i * 3] - S[(i - 1) * 3]) * k1;
      const by = S[(i - 1) * 3 + 1] + (S[i * 3 + 1] - S[(i - 1) * 3 + 1]) * k1;
      p.mv(ax, ay);
      p.ln(bx, by);
    }
  }
  p.stroke(a, w, hot, glow);
}

/** A point along a shape at fraction t of its length, in world space. */
function along(sh: Shape, t: number, out: Float32Array): Float32Array {
  const d = clamp01(t) * sh.len;
  for (let i = 1; i < sh.n; i++) {
    if (sh.cum[i] >= d || i === sh.n - 1) {
      const k = clamp01((d - sh.cum[i - 1]) / Math.max(1e-6, sh.cum[i] - sh.cum[i - 1]));
      out[0] = sh.pts[(i - 1) * 3] + (sh.pts[i * 3] - sh.pts[(i - 1) * 3]) * k;
      out[1] = sh.pts[(i - 1) * 3 + 1] + (sh.pts[i * 3 + 1] - sh.pts[(i - 1) * 3 + 1]) * k;
      out[2] = sh.pts[(i - 1) * 3 + 2] + (sh.pts[i * 3 + 2] - sh.pts[(i - 1) * 3 + 2]) * k;
      return out;
    }
  }
  out[0] = sh.pts[0];
  out[1] = sh.pts[1];
  out[2] = sh.pts[2];
  return out;
}

function at(view: View, v: ArrayLike<number>, out: Float32Array = P): Float32Array {
  return view.pt(v[0], v[1], v[2], out);
}

/** A leader from (ax, ay) to a label at (lx, ly): out, across, along. Drawn
 *  progressively; a head rides its tip until it lands. */
function leader(p: Painter, ax: number, ay: number, lx: number, ly: number, t: number, a: number, hot = false): void {
  if (t <= 0) return;
  const ex = lx - 26;
  // Two legs, by length.
  const l1 = Math.hypot(ex - ax, ly - ay);
  const l2 = Math.abs(lx - 8 - ex);
  const d = t * (l1 + l2);
  p.open(false);
  p.mv(ax, ay);
  let tx: number;
  let ty: number;
  if (d <= l1) {
    const k = d / (l1 || 1);
    tx = ax + (ex - ax) * k;
    ty = ay + (ly - ay) * k;
    p.ln(tx, ty);
  } else {
    p.ln(ex, ly);
    tx = ex + Math.min(l2, d - l1) * Math.sign(lx - 8 - ex || 1);
    ty = ly;
    p.ln(tx, ty);
  }
  p.stroke(0.5 * a, 1, hot, 0);
  p.dot(ax, ay, 1.8, a * 0.9, true);
  if (t < 1) p.head(tx, ty, 0.85 * a);
}

/* ─── The frame ──────────────────────────────────────────────────────── */

export type Beats = {
  /** The plan being drafted (the plate arriving). */
  plot: number;
  /** The date held. */
  held: number;
  /** The three advances landing. */
  adv: number;
  /** The evening. */
  event: number;
  /** The bill, item by item. */
  bill: number;
  /** Deposit, expenses, the margin. */
  books: number;
};

export type HallFrame = {
  p: Painter;
  view: View;
  /** Seconds, for the evening's flicker. */
  t: number;
  w: number;
  h: number;
  /** The box the plan is framed in. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** The schedule column (the drawing's own bill), right-aligned at `edge`;
   *  `colTop` is where its first row goes. Hidden in compact layouts. */
  edge: number;
  colX: number;
  colTop: number;
  /** The figure block's top. */
  top: number;
  cam: Cam;
  beats: Beats;
  px: number;
  py: number;
  /** The pointer in drawing coordinates; NaN when there is none. Where it
   *  rests over the plan it is a lamp: the floor under it lights. */
  mx: number;
  my: number;
  /** Edges of the canvas to feather (NaN for none), in drawing px. */
  fadeL: number;
  fadeB: number;
  xray: boolean;
  /** Small canvases: no schedule, fewer labels. */
  compact: boolean;
  reduced: boolean;
  /** Figure number for the title block. */
  fig: string;
};

const ROW = 23;

export function drawHall(f: HallFrame): void {
  const { p, view, beats } = f;
  const k = frame(view, f.cam, f.x0, f.x1, f.y0, f.y1, f.reduced ? 0 : f.px, f.reduced ? 0 : f.py);
  /** Screen px per world unit at the plan's centre, for screen-space sizes. */
  const ppu = k;

  const plot = beats.plot;
  const held = beats.held;
  const adv = beats.adv;
  const ev = beats.event;
  const bill = beats.bill;
  const books = beats.books;

  // The evening's light: up with the event, and settling to an ember once
  // the bill takes the stage, gone as the books close.
  const lit = smooth(seg(ev, 0.04, 0.7)) * (1 - 0.72 * smooth(seg(bill, 0, 0.35))) * (1 - smooth(seg(books, 0.6, 1)));
  const xr = f.xray;
  // Lights belong to the finished system; X-ray shows where they are.
  const glowK = xr ? 0 : lit;
  const boost = 1 + 0.35 * glowK;

  /* ── The structural grid ── */
  const gT = seg(plot, 0, 0.14);
  if (gT > 0) {
    const ga = (xr ? 0.42 : 0.2) * (1 - 0.35 * glowK);
    for (let gi = 0; gi < GRID_X.length; gi++) {
      const [x, name] = GRID_X[gi];
      dashed(p, view, GRID_LX[gi], gT, ga, 1, false, 1.4, 0.5, 0);
      const bt = seg(plot, 0.08, 0.16);
      if (bt > 0) {
        view.pt(x, 0, -14.4, P);
        p.circle(P[0], P[1], Math.max(6, 0.75 * ppu), (xr ? 0.7 : 0.42) * bt, 1, false, 0);
        p.label(name, P[0], P[1], (xr ? 1 : 0.7) * bt, { align: "c", size: 9 });
      }
    }
    for (let gi = 0; gi < GRID_Z.length; gi++) {
      const [z, name] = GRID_Z[gi];
      dashed(p, view, GRID_LZ[gi], gT, ga, 1, false, 1.4, 0.5, 0);
      const bt = seg(plot, 0.08, 0.16);
      if (bt > 0) {
        view.pt(-17.4, 0, z, P);
        p.circle(P[0], P[1], Math.max(6, 0.75 * ppu), (xr ? 0.7 : 0.42) * bt, 1, false, 0);
        p.label(name, P[0], P[1], (xr ? 1 : 0.7) * bt, { align: "c", size: 9 });
      }
    }
  }

  /* ── A faint warm floor where the evening is, and the held hall ── */
  if (glowK > 0.01 || held > 0) {
    const n = HELD.n;
    for (let i = 0; i < n; i++) {
      W[i * 3] = HELD.pts[i * 3];
      W[i * 3 + 1] = 0;
      W[i * 3 + 2] = HELD.pts[i * 3 + 2];
    }
    view.project(W, n, S);
    p.open(true);
    p.mv(S[0], S[1]);
    for (let i = 1; i < n; i++) p.ln(S[i * 3], S[i * 3 + 1]);
    const floorA = 0.022 * smooth(seg(held, 0.5, 1)) * (1 - glowK) + 0.075 * glowK;
    if (!xr) p.fillGlow(floorA, false);
  }

  /* ── Walls: drafted, then raised to the cut ── */
  const ext = easeInOut(seg(plot, 0.38, 0.52));
  const wallA = 0.66 * boost;
  for (const wl of WALLS) {
    const t = seg(plot, wl.s, wl.e);
    if (t <= 0) continue;
    // The floor line, drafted with a head at its tip; once the walls rise
    // it stays as a faint footing.
    for (let i = 0; i < 2; i++) {
      const a = lerp(0.6, 0.16, ext) * boost;
      if (draw(p, view, wl.faces[i], t, a, 1, false, lerp(0.55, 0, ext)) && i === 0) {
        p.head(TIP[0], TIP[1], 0.9);
      }
    }
    if (ext > 0) {
      for (const top of wl.tops) draw(p, view, top, 1, wallA, 1.1, false, 0.32, ext);
      for (const c of wl.caps) draw(p, view, c, 1, wallA * 0.75, 1, false, 0.2, ext);
      for (const u of wl.ups) draw(p, view, u, ext, 0.2 * boost, 1, false, 0, 1);
    }
  }

  /* ── Doors ── */
  const doorT = seg(plot, 0.48, 0.58);
  if (doorT > 0) {
    // The evening opens the entrance.
    const openK = xr ? 1 : smooth(seg(ev, 0, 0.14));
    for (const d of DOORS) {
      draw(p, view, d.swing, doorT, 0.3, 1, false, 0);
      const ang = d.evening ? lerp(d.a0, d.a1, openK) : d.a1;
      view.pt(d.hx, 0, d.hz, P);
      view.pt(d.hx + Math.cos(ang) * d.r, 0, d.hz + Math.sin(ang) * d.r, R);
      const hot = d.evening && openK > 0.5 && glowK > 0.3;
      p.line(P[0], P[1], lerp(P[0], R[0], doorT), lerp(P[1], R[1], doorT), (d.evening ? 0.75 : 0.55) * boost, 1.1, hot, 0.5);
    }
  }

  /* ── Furniture ── */
  for (const part of PARTS) {
    const t = seg(plot, part.s, part.e);
    if (t <= 0) continue;
    let a = part.a * boost;
    let hot = false;
    if (part.key === "stage") {
      hot = glowK > 0.45;
      a *= 1 + 0.4 * glowK;
    }
    if (part.key === "dining" || part.key === "kitchen") a *= 1 + 0.5 * glowK;
    const isPortico = part.key === "portico";
    for (let i = 0; i < part.shapes.length; i++) {
      const sh = part.shapes[i];
      if (isPortico && i === part.shapes.length - 1) {
        dashed(p, view, sh, t, a * 0.8, 1, false, 0.5, 0.35, 0.3);
        continue;
      }
      draw(p, view, sh, t, a, part.w ?? 1.05, hot, hot ? 0.8 : 0.3);
    }
  }

  /* ── The hall floor: chairs, row by row from the stage back ── */
  let nLit = 0;
  let nLamp = 0;
  const lamp = !xr && !f.reduced && f.mx === f.mx && plot >= 1 && f.mx > f.x0 - 40 && f.mx < f.x1 + 40 && f.my > f.y0 - 20 && f.my < f.y1 + 20;
  const LAMP_R = 74;
  {
    const zw = lerp(11, -9.5, easeOut(seg(ev, 0.06, 0.62)));
    for (let r = 0; r < ROWS; r++) {
      const rt = seg(plot, 0.52 + r * 0.012, 0.56 + r * 0.012);
      if (rt <= 0) continue;
      p.open(false);
      const z = CHAIRS[(r * PER * 2) * 2 + 1];
      for (let c = 0; c < PER * 2; c++) {
        const o = (r * PER * 2 + c) * 2;
        const x = CHAIRS[o];
        view.pt(x - CHAIR, 0, z - CHAIR, P);
        p.mv(P[0], P[1]);
        view.pt(x + CHAIR, 0, z - CHAIR, P);
        p.ln(P[0], P[1]);
        view.pt(x + CHAIR, 0, z + CHAIR, P);
        p.ln(P[0], P[1]);
        view.pt(x - CHAIR, 0, z + CHAIR, P);
        p.ln(P[0], P[1]);
        view.pt(x - CHAIR, 0, z - CHAIR, P);
        p.ln(P[0], P[1]);
        // The backrest, on the side away from the stage.
        view.pt(x - CHAIR, 0, z + CHAIR + 0.12, P);
        p.mv(P[0], P[1]);
        view.pt(x + CHAIR, 0, z + CHAIR + 0.12, P);
        p.ln(P[0], P[1]);
        // Lit: everyone who has come in from the entrance so far.
        if (glowK > 0.01 && z > zw) {
          view.pt(x, 0, z, R);
          DOTS[nLit * 2] = R[0];
          DOTS[nLit * 2 + 1] = R[1];
          nLit++;
        } else if (lamp) {
          // Under the pointer's lamp, the seats it falls on.
          view.pt(x, 0, z, R);
          const dx = R[0] - f.mx;
          const dy = R[1] - f.my;
          if (dx * dx + dy * dy < LAMP_R * LAMP_R) {
            LAMPS[nLamp * 2] = R[0];
            LAMPS[nLamp * 2 + 1] = R[1];
            nLamp++;
          }
        }
      }
      p.stroke(0.42 * rt * cue(z) * boost, 1, false, 0);
    }
  }
  if (nLit > 0) p.dots(DOTS, nLit, Math.max(1.1, 0.13 * ppu), 0.85 * glowK, true, Math.max(3, 0.36 * ppu));
  if (lamp) {
    // A pool of light where the pointer rests, and the seats it catches.
    p.bloom(f.mx, f.my, LAMP_R * 1.5, 0.16 * (1 - glowK));
    if (nLamp > 0) p.dots(LAMPS, nLamp, Math.max(1, 0.11 * ppu), 0.55 * (1 - glowK), true, Math.max(2.5, 0.3 * ppu));
  }

  /* ── Services: AC on the hall's flanks, the generator, water, EB ── */
  const svcT = seg(plot, 0.7, 0.84);
  // During the bill each source lights in turn.
  const billStep = bill * 6;
  const lightUp = (j: number) => (bill > 0 ? clamp01(billStep - j) * (1 - 0.6 * clamp01(billStep - j - 1.6)) : 0);
  const acHot = lightUp(1);
  const genHot = lightUp(2);
  const ebHot = lightUp(4);
  if (svcT > 0) {
    // A source in use is drawn hot, but held under white: it should read as
    // lit, not as blown out.
    const aA = (0.55 + 0.15 * acHot) * boost;
    for (const sh of AC) draw(p, view, sh, svcT, aA, 1, acHot > 0.5, 0.25 + 0.45 * acHot);
    const gA = (0.55 + 0.2 * genHot) * boost;
    for (const sh of GEN) draw(p, view, sh, svcT, gA, 1.05, genHot > 0.5, 0.25 + 0.45 * genHot);
    const wA = (0.5 + 0.2 * ebHot) * boost;
    for (const sh of WATER) draw(p, view, sh, svcT, wA, 1, ebHot > 0.5, 0.2 + 0.45 * ebHot);
    for (const sh of EB) draw(p, view, sh, svcT, wA, 1, ebHot > 0.5, 0.2 + 0.45 * ebHot);
    dashed(p, view, EB_LINE, svcT, 0.4 + 0.4 * ebHot, 1, ebHot > 0.5, 0.45, 0.3, 0.3);
    // AC in use: the air it moves, as a few hot ticks off each unit.
    if (acHot > 0.05 || glowK > 0.2) {
      const fa = Math.max(acHot, glowK * 0.6);
      p.open(false);
      for (const z of AC_Z) {
        for (const sx of [-1, 1]) {
          for (let j = 0; j < 3; j++) {
            const d = 0.7 + j * 0.55 + ((f.t * 0.9 + j * 0.33) % 0.55);
            view.pt(sx * (7.4 - d), H, z - 0.35, P);
            view.pt(sx * (7.4 - d - 0.3), H, z - 0.35, R);
            p.mv(P[0], P[1]);
            p.ln(R[0], R[1]);
            view.pt(sx * (7.4 - d), H, z + 0.35, P);
            view.pt(sx * (7.4 - d - 0.3), H, z + 0.35, R);
            p.mv(P[0], P[1]);
            p.ln(R[0], R[1]);
          }
        }
      }
      p.stroke(0.55 * fa, 1, true, 0.6);
    }
  }

  /* ── The evening: ceiling lights, the stage, the kitchen's fires ── */
  if (glowK > 0.01) {
    for (let i = 0; i < LIGHTS.length; i++) {
      const order = 1 - (LIGHTS[i][2] + 6) / 12;
      const la = smooth(seg(ev, 0.12 + order * 0.32, 0.3 + order * 0.32)) * glowK;
      if (la <= 0) continue;
      at(view, LIGHTS[i]);
      p.bloom(P[0], P[1], Math.max(22, 2.2 * ppu), 0.38 * la);
      p.dot(P[0], P[1], 1.4, 0.9 * la, true);
    }
    const sa = smooth(seg(ev, 0.5, 0.86)) * glowK;
    if (sa > 0) {
      at(view, AT.stage);
      p.bloom(P[0], P[1], Math.max(60, 6.5 * ppu), 0.55 * sa);
      p.bloom(P[0], P[1], Math.max(24, 2.4 * ppu), 0.5 * sa);
    }
    // The kitchen's burners and vessels, flickering.
    const ka = smooth(seg(ev, 0.3, 0.7)) * glowK;
    if (ka > 0) {
      for (let i = 0; i < 6; i++) {
        const bx = 17.1 + (i % 2) * 0.4;
        const bz = 3.0 + Math.floor(i / 2) * 0.95;
        view.pt(bx, 0.86, bz, P);
        const fl = f.reduced ? 0.8 : 0.65 + 0.35 * Math.sin(f.t * (7 + i) + i * 1.7);
        p.dot(P[0], P[1], 1.6, ka * fl, true);
        p.bloom(P[0], P[1], Math.max(10, 0.8 * ppu), 0.45 * ka * fl);
      }
      for (const z of [3.6, 5.2]) {
        view.pt(11, 0.05, z, P);
        p.bloom(P[0], P[1], Math.max(16, 1.3 * ppu), 0.4 * ka);
      }
      // The tables, laid and lit.
      for (const x of [10.4, 13, 15.6]) {
        view.pt(x, 0, -5.8, P);
        p.bloom(P[0], P[1], Math.max(30, 3 * ppu), 0.2 * ka);
      }
    }
  }
  if (xr && seg(ev, 0, 1) > 0) {
    // Where the lights hang, as the drawing marks them.
    p.open(false);
    for (const L of LIGHTS) {
      at(view, L);
      p.mv(P[0] - 4, P[1]);
      p.ln(P[0] + 4, P[1]);
      p.mv(P[0], P[1] - 4);
      p.ln(P[0], P[1] + 4);
    }
    p.stroke(0.6, 1, false, 0);
  }

  /* ── Room names ── */
  const nameA = smooth(seg(plot, 0.76, 0.9)) * (1 - 0.35 * glowK);
  if (nameA > 0) {
    for (const [v, name, wide] of NAMES) {
      if (wide && f.compact) continue;
      at(view, v);
      p.label(name, P[0], P[1], nameA * 0.82, { align: "c", size: f.compact ? 8 : 9 });
    }
  }

  /* ── 01 · Held: the hall taken for the date ── */
  if (held > 0) {
    const ht = easeOut(seg(held, 0, 0.75));
    // Held, the hall keeps its dashed boundary until the evening fills it.
    dashed(p, view, HELD, ht, 0.8 * (1 - 0.45 * seg(adv, 0, 0.3)) * (1 - smooth(seg(ev, 0, 0.4))), 1.2, true, 0.6, 0.35, 0.6);
    if (ht < 1) {
      along(HELD, ht, R);
      at(view, R);
      p.head(P[0], P[1], 0.9);
    }
    const sa = smooth(seg(held, 0.55, 1)) * (1 - 0.6 * smooth(seg(adv, 0, 0.4))) * (1 - smooth(seg(ev, 0, 0.3)));
    if (sa > 0) {
      // The date, stamped at the door, with its month beside it.
      at(view, AT.entrance);
      const text = "HELD · SAT 14 NOV 2026 · EVENING";
      const lw = p.measure(text, f.compact ? 8 : 9);
      const y = P[1] + 18;
      p.label(text, P[0], y, sa, { align: "c", hot: true, size: f.compact ? 8 : 9 });
      if (!f.compact) calendar(p, P[0] - lw / 2 - 86, y - 22, sa, held);
    }
  }

  /* ── 02 · Advances: in at the door, or through the wall, to the desk ── */
  let landed = 0;
  if (adv > 0) {
    const fade = 1 - smooth(seg(ev, 0, 0.35));
    for (let i = 0; i < 3; i++) {
      const tk = seg(adv, i * 0.31, i * 0.31 + 0.38);
      if (tk <= 0) continue;
      const path = i === 2 ? PATH_ONLINE : PATH_DOOR;
      const e = easeInOut(tk);
      if (tk < 1) {
        // The trail behind it, and the packet.
        if (i === 2) dashed(p, view, path, e, 0.7 * fade, 1.1, true, 0.5, 0.3, 0.7);
        else if (draw(p, view, path, e, 0.6 * fade, 1.1, true, 0.7)) {
          /* tip in TIP */
        }
        along(path, e, R);
        at(view, R);
        p.bloom(P[0], P[1], 18, 0.8 * fade);
        p.dot(P[0], P[1], 2.4, fade, true);
        p.label(ADV_LABEL[i], P[0] + 12, P[1] - 14, fade, { hot: true, size: f.compact ? 8 : 9 });
      } else {
        landed++;
      }
    }
    // Each one that has landed rings the desk once, and joins the list.
    at(view, AT.desk);
    const dx = P[0];
    const dy = P[1];
    for (let i = 0; i < 3; i++) {
      const tk = seg(adv, i * 0.31, i * 0.31 + 0.38);
      if (tk < 1) continue;
      const since = seg(adv, i * 0.31 + 0.38, i * 0.31 + 0.5);
      if (since < 1 && !f.reduced) p.circle(dx, dy, 4 + 26 * easeOut(since), (1 - since) * 0.9 * fade, 1.2, true, 1);
    }
    if (landed > 0 && fade > 0.02) {
      const ls = f.compact ? 8 : 9;
      // The list is as wide as its longest name and its widest figure, with
      // a gutter between. A fixed width let the sum's knock-out bite the end
      // off "ADVANCES · 3 OF 3", and "CHEQUE" ran into its own amount.
      let nameW = p.measure(ADV_COUNT[3], ls);
      for (const t of ADV_NAME) nameW = Math.max(nameW, p.measure(t, ls));
      const lw = f.compact ? nameW : nameW + 18 + p.measure(ADV_SUM[3], 9);
      // It hangs off the building's south-west corner, and stops short of
      // the main hall's name: on a smaller stage the plan draws closer
      // together than the list does, so it steps west by the overlap.
      at(view, AT.hallLabel);
      const hallX = P[0] - p.measure("MAIN HALL", ls) / 2 - 16;
      const hallY = P[1];
      at(view, AT.stackAt);
      const sy = P[1];
      let sx = P[0];
      // Tested against the list's full height, so it never jumps as a row lands.
      if (hallY > sy - 14 && hallY < sy + 3 * 16 + 14) sx = Math.min(sx, hallX - lw);
      for (let i = 0; i < landed; i++) {
        p.label(ADV_NAME[i], sx, sy + i * 16, 0.85 * fade, { size: ls });
        if (!f.compact) p.label(ADV_AMT[i], sx + lw, sy + i * 16, fade, { align: "r", hot: true, size: 9 });
      }
      p.line(sx, sy + landed * 16 - 6, sx + lw, sy + landed * 16 - 6, 0.45 * fade, 1, false, 0);
      p.label(ADV_COUNT[landed], sx, sy + landed * 16 + 4, fade, { hot: landed === 3, size: ls });
      if (!f.compact) p.label(ADV_SUM[landed], sx + lw, sy + landed * 16 + 4, fade, { align: "r", hot: true, size: 9 });
    }
    if (landed > 0) {
      p.bloom(dx, dy, 26, 0.5 * fade * (0.6 + 0.4 * landed / 3));
    }
  }

  /* ── 03 · The evening, done ── */
  const doneA = smooth(seg(ev, 0.86, 1)) * (1 - smooth(seg(bill, 0.1, 0.4)));
  if (doneA > 0) {
    at(view, AT.stage);
    const label = "SAT 14 NOV 2026 · COMPLETED";
    const lw = p.measure(label, 9);
    const x = P[0] - lw / 2;
    const y = P[1] - (f.compact ? 30 : 46);
    p.label(label, x, y, doneA, { hot: true, size: 9 });
    p.open(false);
    p.mv(x - 8, y - 10);
    p.ln(x + lw + 8, y - 10);
    p.ln(x + lw + 8, y + 10);
    p.ln(x - 8, y + 10);
    p.ln(x - 8, y - 10);
    p.stroke(0.7 * doneA, 1, true, 0.5);
  }

  /* ── 04 · The bill: each line led off the thing that used it ── */
  const showCol = !f.compact;
  const narrow = f.edge - f.colX < SCHEDULE_FULL;
  if (bill > 0) {
    const colA = 1 - 0.45 * smooth(seg(books, 0, 0.3));
    const x0 = f.colX;
    const x1 = f.edge;
    let y = f.colTop;
    if (showCol) {
      p.label("BILL · SAT 14 NOV 2026", x0, y, smooth(seg(bill, 0, 0.08)) * colA, { size: 9 });
      p.line(x0, y + 11, x1, y + 11, 0.3 * colA, 1, false, 0);
    }
    y += ROW + 4;
    // When the books open, the bill's lines fold into its total, which
    // becomes the first line of the books.
    const fold = smooth(seg(books, 0, 0.24));
    for (let j = 0; j < BILL_ROWS.length; j++) {
      const st = seg(billStep, j, j + 1);
      if (st <= 0) break;
      const row = BILL_ROWS[j];
      const lt = easeInOut(seg(st, 0, 0.6));
      const la = smooth(seg(st, 0.45, 0.8)) * (1 - fold);
      const active = st < 1 || billStep < j + 1.6;
      if (showCol) {
        if (fold < 1) {
          at(view, row.src);
          leader(p, P[0], P[1], x0, y, lt, (active ? 1 : 0.45) * colA * (1 - fold), active);
          if (row.also) {
            at(view, row.also);
            leader(p, P[0], P[1], x0, y, lt, (active ? 0.8 : 0.35) * colA * (1 - fold), active);
          }
        }
        p.label(narrow && row.short ? row.short : row.name, x0, y, la * colA * (active ? 1 : 0.8), { hot: active, size: 9 });
        p.label(row.amt, x1, y, la * colA, { align: "r", hot: true, size: 9 });
      } else {
        at(view, row.src);
        p.dot(P[0], P[1], 2, la * (active ? 1 : 0.5), true);
      }
      y += ROW * (1 - fold);
    }
    // Cleaning: a sweep crosses the floor.
    const cs = seg(billStep, 3, 3.9);
    if (cs > 0 && cs < 1) {
      const z = lerp(9.4, -11.2, easeInOut(cs));
      view.pt(-7.4, 0.02, z, P);
      view.pt(7.4, 0.02, z, R);
      p.line(P[0], P[1], R[0], R[1], 0.8 * Math.sin(cs * Math.PI), 1.3, true, 1.2);
    }
    // The total, and the bill goes out as a PDF.
    const tt = seg(billStep, 5, 6);
    if (tt > 0 && showCol) {
      y += 2 + 4 * fold;
      const ta = smooth(seg(tt, 0, 0.6)) * lerp(colA, 1, fold);
      p.line(x0, y - 12, lerp(x0, x1, easeOut(seg(tt, 0, 0.5))), y - 12, 0.6 * colA * (1 - fold), 1, true, 0.3);
      p.label("TOTAL BILL", x0, y, ta, { hot: true, size: 9 });
      p.label(TOTAL_TXT, x1, y, ta, { align: "r", hot: true, size: 10 });
      const pa = smooth(seg(tt, 0.5, 1)) * colA;
      if (pa > 0) {
        // A page with its corner turned: the PDF.
        const px = x0;
        const py = y + 20;
        p.open(false);
        p.mv(px, py - 7);
        p.ln(px + 7, py - 7);
        p.ln(px + 10, py - 4);
        p.ln(px + 10, py + 7);
        p.ln(px, py + 7);
        p.ln(px, py - 7);
        p.mv(px + 7, py - 7);
        p.ln(px + 7, py - 4);
        p.ln(px + 10, py - 4);
        p.stroke(0.8 * pa, 1, true, 0.3);
        p.label("BILL → PDF", px + 18, py, pa, { size: 9 });
      }
      y += ROW + 22;
    } else {
      y += ROW + 24;
    }

    /* ── 05 · The books ── */
    if (books > 0) {
      const bx0 = x0;
      let by = y + 8;
      const ha = smooth(seg(books, 0, 0.08));
      if (showCol) {
        p.label("BOOKS · THE BOOKING", bx0, by, ha, { size: 9 });
        p.line(bx0, by + 11, x1, by + 11, 0.3 * ha, 1, false, 0);
      }
      by += ROW + 4;
      // The balance, deposited: the packet runs from the desk to the books.
      const dt = seg(books, 0.02, 0.3);
      if (dt > 0) {
        const e = easeInOut(dt);
        draw(p, view, PATH_DEPOSIT, e, 0.55 * (1 - 0.5 * seg(books, 0.4, 0.7)), 1.1, true, 0.7);
        if (dt < 1) {
          along(PATH_DEPOSIT, e, R);
          at(view, R);
          p.bloom(P[0], P[1], 18, 0.8);
          p.dot(P[0], P[1], 2.4, 1, true);
        }
        const la = smooth(seg(dt, 0.6, 1));
        if (showCol) {
          view.pt(7.6, 0.05, 9.4, P);
          leader(p, P[0], P[1], bx0, by, seg(dt, 0.55, 1), dt < 1 ? 1 : 0.45, dt < 1);
          p.label(narrow ? DEPOSIT_SHORT : DEPOSIT_NAME, bx0, by, la, { hot: dt < 1, size: 9 });
          p.label(DEPOSIT_TXT, x1, by, la, { align: "r", hot: true, size: 9 });
        }
      }
      by += ROW;
      // Expenses, each against its own head, led off where it was spent.
      const srcs = [AT.officeAt, AT.floor, AT.kitchenAt];
      for (let j = 0; j < EXPENSES.length; j++) {
        const et = seg(books, 0.28 + j * 0.13, 0.42 + j * 0.13);
        if (et <= 0) break;
        const active = et < 1;
        if (showCol) {
          at(view, srcs[j]);
          leader(p, P[0], P[1], bx0, by, easeInOut(seg(et, 0, 0.6)), active ? 1 : 0.4, active);
          const la = smooth(seg(et, 0.45, 0.85));
          p.label(EXP_NAME[j], bx0, by, la, { hot: active, size: 9 });
          p.label(EXP_AMT[j], x1, by, la, { align: "r", size: 9 });
        } else {
          at(view, srcs[j]);
          p.dot(P[0], P[1], 2, smooth(et), true);
        }
        by += ROW;
      }
      // The margin.
      const nt = seg(books, 0.72, 1);
      if (nt > 0 && showCol) {
        by += 4;
        const na = smooth(seg(nt, 0.15, 0.6));
        p.line(bx0, by - 12, lerp(bx0, x1, easeOut(seg(nt, 0, 0.4))), by - 12, 0.7, 1, true, 0.4);
        p.label("NET PROFIT", bx0, by, na, { hot: true, size: 10 });
        p.label(NET_TXT, x1, by, na, { align: "r", hot: true, size: 11 });
        const dbl = easeOut(seg(nt, 0.45, 0.9));
        if (dbl > 0) {
          const w2 = 64;
          p.line(x1 - w2 * dbl, by + 11, x1, by + 11, 0.85, 1, true, 0.5);
          p.line(x1 - w2 * dbl, by + 14, x1, by + 14, 0.85, 1, true, 0.5);
        }
      }
      // The books close: the shell traced once, hot, all the way round.
      const ct = seg(books, 0.74, 1);
      if (ct > 0) {
        const settle = 1 - smooth(seg(ct, 0.85, 1)) * 0.5;
        draw(p, view, SHELL, easeInOut(ct), 0.9 * settle, 1.4, true, 1.1);
        if (ct < 1) p.head(TIP[0], TIP[1], 1);
      }
    }
  }

  /* ── X-ray: the drawing's own scaffolding ── */
  if (xr && plot > 0.5) {
    // Overall dimension strings along the south and east, ticked at the
    // grid. No figures: this is an illustrative hall.
    p.open(false);
    view.pt(-14, 0, 16.2, P);
    view.pt(18, 0, 16.2, R);
    p.mv(P[0], P[1]);
    p.ln(R[0], R[1]);
    for (const [x] of GRID_X) {
      view.pt(x, 0, 15.6, P);
      view.pt(x, 0, 16.8, R);
      p.mv(P[0], P[1]);
      p.ln(R[0], R[1]);
    }
    view.pt(25.6, 0, -12, P);
    view.pt(25.6, 0, 10, R);
    p.mv(P[0], P[1]);
    p.ln(R[0], R[1]);
    for (const [z] of GRID_Z) {
      view.pt(25, 0, z, P);
      view.pt(26.2, 0, z, R);
      p.mv(P[0], P[1]);
      p.ln(R[0], R[1]);
    }
    p.stroke(0.6, 1, false, 0);
    view.pt(2, 0, 16.2, P);
    p.label("GRID A – E · ILLUSTRATIVE", P[0], P[1] + 12, 0.9, { align: "c", size: 9 });
  }

  /* ── Nothing runs up under the header rail; the plan dissolves into the
        copy's side and above the books ── */
  if (!f.compact) p.fade("t", f.y0 - 34, 30);
  if (f.fadeL === f.fadeL) p.fade("l", f.fadeL, 150);
  if (f.fadeB === f.fadeB) p.fade("b", f.fadeB, 26);

  /* ── The title block, on its own clear ground ── */
  if (!f.compact) {
    p.knock(f.edge - 210, f.top - 4, f.edge + 8, f.top + 78, 0.08);
    figure(p, f, plot, books);
  }
}

/**
 * Cut every label the hall prints, in every weight it prints it, while the
 * browser is idle: otherwise the frame where the plate first arrives renders
 * forty-odd strings of text at once, a visible hitch in the scroll.
 */
export function primeLabels(p: Painter, compact: boolean): void {
  const both = (t: string, size: number) => {
    p.prime(t, size, false);
    p.prime(t, size, true);
  };
  const s = compact ? 8 : 9;
  for (const [, name] of NAMES) p.prime(name, s);
  for (const [, n] of GRID_X) p.prime(n, 9);
  for (const [, n] of GRID_Z) p.prime(n, 9);
  both("HELD · SAT 14 NOV 2026 · EVENING", s);
  p.prime("NOV 2026", 8);
  for (const t of ADV_LABEL) both(t, s);
  for (const t of ADV_NAME) p.prime(t, s);
  for (const t of ADV_AMT) both(t, 9);
  for (const t of ADV_SUM) both(t, 9);
  for (const t of ADV_COUNT) both(t, s);
  p.prime("SAT 14 NOV 2026 · COMPLETED", 9, true);
  if (compact) return;
  p.prime("BILL · SAT 14 NOV 2026", 9);
  for (const r of BILL_ROWS) {
    both(r.name, 9);
    if (r.short) both(r.short, 9);
    p.prime(r.amt, 9, true);
  }
  p.prime("TOTAL BILL", 9, true);
  p.prime(TOTAL_TXT, 10, true);
  p.prime("BILL → PDF", 9);
  p.prime("BOOKS · THE BOOKING", 9);
  both(DEPOSIT_NAME, 9);
  both(DEPOSIT_SHORT, 9);
  p.prime(DEPOSIT_TXT, 9, true);
  for (const t of EXP_NAME) both(t, 9);
  for (const t of EXP_AMT) p.prime(t, 9);
  p.prime("NET PROFIT", 10, true);
  p.prime(NET_TXT, 11, true);
  p.prime("FIG. 01", 10, true);
  p.prime("THE HALL · ONE BOOKING", 10);
  p.prime("PLOT · COMPLETE", 9, true);
  p.prime("BOOKS · RECONCILED", 9, true);
  p.prime("ILLUSTRATIVE · DRAWN IN CODE", 8);
}

/** A month at the door: November 2026, the 14th ringed. */
function calendar(p: Painter, x: number, y: number, a: number, held: number): void {
  const c = 9;
  p.label("NOV 2026", x, y - 12, a * 0.9, { size: 8 });
  p.open(false);
  for (let d = 1; d <= 30; d++) {
    const i = d + 5;
    const cx = x + (i % 7) * c + 3;
    const cy = y + Math.floor(i / 7) * c + 3;
    p.mv(cx - 0.6, cy);
    p.ln(cx + 0.6, cy);
  }
  p.stroke(0.8 * a, 1.6, false, 0);
  const i = 14 + 5;
  const cx = x + (i % 7) * c + 3;
  const cy = y + Math.floor(i / 7) * c + 3;
  const rt = easeOut(seg(held, 0.6, 0.95));
  p.open(false);
  p.arcTo(cx, cy, 5.2, -Math.PI / 2, -Math.PI / 2 + rt * Math.PI * 2);
  p.stroke(a, 1.2, true, 0.6);
  p.dot(cx, cy, 1.4, a, true);
}

/** Corner title block: figure number, name, and the plot's own progress. */
function figure(p: Painter, f: HallFrame, plot: number, books: number): void {
  const a = seg(plot, 0, 0.1);
  if (a <= 0) return;
  const y = f.top + 8;
  const x1 = f.edge;
  p.label(f.fig, x1, y, a, { hot: true, align: "r" });
  p.label("THE HALL · ONE BOOKING", x1, y + 16, a * 0.75, { align: "r" });
  const ry = y + 37;
  const x0 = x1 - 112;
  const b = plot;
  p.open(false);
  p.mv(x0, ry);
  p.ln(x1, ry);
  for (let i = 0; i <= 4; i++) {
    const tx = x0 + ((x1 - x0) * i) / 4;
    const th = i % 4 === 0 ? 4 : 2;
    p.mv(tx, ry - th);
    p.ln(tx, ry + th);
  }
  p.stroke(0.3 * a, 1, false, 0);
  if (b > 0) {
    p.line(x0, ry, x0 + (x1 - x0) * b, ry, 0.9 * a, 1, true, 0.55);
    if (b < 1) p.dot(x0 + (x1 - x0) * b, ry, 1.7, a, true);
  }
  const done = b >= 1;
  const closed = books >= 1;
  p.label(
    closed ? "BOOKS · RECONCILED" : done ? "PLOT · COMPLETE" : `PLOT · ${String(Math.floor(b * 100)).padStart(3, "0")}%`,
    x1,
    ry + 13,
    a * (done ? 0.9 : 0.7),
    { align: "r", size: 9, hot: done },
  );
  p.label("ILLUSTRATIVE · DRAWN IN CODE", x1, ry + 29, a * 0.55, { align: "r", size: 8 });
}
