/**
 * What moves at a place of the walk while the camera rests there (the owner:
 * "that live element throughout the scroll"): at the front desk the scan and
 * the two people at it, far down the corridor a guest who cannot sleep, in
 * the back office the audit working down its rows, and beyond the room's
 * window the city.
 *
 * Like the walk's clips it is film, rendered ahead of time
 * (tools/clavis-model, scene.ts `LIVE_FILMS`), but only of the part of the
 * picture that moves: a small video laid over the still, which is that still
 * to the pixel wherever nothing has moved, and at its own edges. The city's
 * lights are not film at all: a few dots the page fades in and out.
 *
 * Two readers share these numbers, which keeps them registered: the renderer
 * cuts each film out of the picture at `liveRect`, and the page lays it back
 * there. Pure: `node --test` loads it as it is.
 */
import { GROUND, roomRect } from "./layout.ts";
import { FILMED, FRAME, STILL_WIDTH, STOP, project, type Framing, type Scene, type Vec3 } from "./walk.ts";

export type LiveId = "desk" | "request" | "close";
export const LIVE_IDS: readonly LiveId[] = ["desk", "request", "close"];

export type Live = {
  scene: Scene;
  seconds: number;
  fps: number;
  /** Its frames go round: the one after its last is its first. Otherwise its last frame is the still again. */
  loop: boolean;
  /** Played through, it rests on the still this long (seconds, least and most) before it plays again; with none, it goes round without a pause. */
  wait?: readonly [number, number];
  /** What moves, as boxes of the hotel: the film is the part of the picture they fall in. */
  boxes: readonly (readonly [Vec3, Vec3])[];
};

const d = GROUND.desk;
const O = GROUND.office;

export const LIVE: Record<LiveId, Live> = {
  // The receptionist, the guest, the scanner between them.
  desk: {
    scene: "ground",
    seconds: 8,
    fps: 30,
    loop: true,
    wait: [1.5, 5],
    boxes: [
      [[d.x + 3.85, d.y - 1.1, 0.95], [d.x + 4.55, d.y - 0.6, 1.8]],
      [[d.x + 4.62, d.y + 2.25, 0], [d.x + 5.38, d.y + 2.75, 1.8]],
      [[d.x + 4.55, d.y + 0.7, 1.08], [d.x + 5.1, d.y + 1.02, 1.22]],
    ],
  },
  // The end of the corridor: the last door on the lit side, the window, and as far back as the door's light falls.
  request: {
    scene: "guest",
    seconds: 12,
    fps: 30,
    loop: false,
    wait: [9, 16],
    boxes: [[[19.8, 6.15, 0], [24, 7.95, 2.5]]],
  },
  // The back office's screen and the clock over it.
  close: {
    scene: "ground",
    seconds: 10,
    fps: 20,
    loop: true,
    boxes: [
      [[O.x + 3.1, O.y + 3.25, 0.97], [O.x + 4.2, O.y + 3.34, 1.6]],
      [[O.x + 1.2, O.y + 0.02, 1.84], [O.x + 1.8, O.y + 0.08, 2.08]],
    ],
  },
};

export const liveSrc = (f: Framing, id: LiveId) => `/apps/clavis/walk/${f}/live-${id}.mp4`;
export const isLive = (stop: string | null): stop is LiveId => !!stop && stop in LIVE;

export type Rect = { x: number; y: number; w: number; h: number };
/** A still's size in pixels. */
export const stillSize = (f: Framing) => ({ W: STILL_WIDTH[f], H: Math.round((STILL_WIDTH[f] * FRAME[f].h) / FRAME[f].w) });

/**
 * The part of a place's still its film covers, in the still's own pixels: what
 * its boxes fall in, a margin round them (a figure out of focus is wider than
 * it stands), on even pixels as film needs. Null where none of it is in the
 * picture.
 */
export function liveRect(id: LiveId, f: Framing): Rect | null {
  const { W, H } = stillSize(f);
  const pose = STOP[id][f];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [a, b] of LIVE[id].boxes)
    for (const x of [a[0], b[0]])
      for (const y of [a[1], b[1]])
        for (const z of [a[2], b[2]]) {
          const p = project(pose, W / H, [x, y, z]);
          if (!p) continue;
          [x0, y0, x1, y1] = [Math.min(x0, p[0] * W), Math.min(y0, p[1] * H), Math.max(x1, p[0] * W), Math.max(y1, p[1] * H)];
        }
  const pad = liveEdge(f) * 1.4;
  const even = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v / 2) * 2));
  const [l, t, r, b] = [even(x0 - pad, W), even(y0 - pad, H), even(x1 + pad, W), even(y1 + pad, H)];
  return r - l >= 16 && b - t >= 16 ? { x: l, y: t, w: r - l, h: b - t } : null;
}
/** How far in from its edges a film is still the still itself, in the still's pixels: it gives way to the picture round it with no line. */
export const liveEdge = (f: Framing) => Math.round(STILL_WIDTH[f] * 0.012);

/* ── The city beyond the room's window ── */

const A = roomRect(FILMED.room);
/** The window's own plane, inside the wall's thickness. */
const GLASS = -0.12;
export type CityLight = { at: Vec3; size: number; tone: "warm" | "cool" | "red"; every: number; from: number };
const light = (x: number, z: number, size: number, tone: CityLight["tone"], every: number, from: number): CityLight => ({ at: [A.x + x, GLASS, z], size, tone, every, from });
/**
 * Lights that come on and go off far away, as points on the glass: in the
 * pane the bed looks at, and above the lamp in the next. `size` is a light's
 * whole width (its glow included) as a part of the picture's; it is lit for
 * about half of every `every` seconds, starting `from` seconds in.
 */
export const CITY: readonly CityLight[] = [
  light(1.24, 1.92, 0.03, "warm", 13, 0),
  light(1.52, 1.18, 0.024, "cool", 17, 5),
  light(1.74, 1.66, 0.02, "warm", 11, 8),
  light(1.98, 0.92, 0.028, "warm", 19, 2),
  light(1.36, 0.7, 0.022, "red", 23, 11),
  light(1.9, 2.08, 0.018, "cool", 15, 6.5),
  light(1.6, 2.14, 0.016, "warm", 21, 14),
  light(2.04, 1.36, 0.02, "warm", 14, 9.5),
  light(2.4, 1.98, 0.022, "warm", 16, 3),
  light(2.76, 1.84, 0.018, "cool", 12, 7),
  light(2.9, 2.02, 0.02, "red", 20, 12.5),
];
/**
 * An aircraft's light, crossing high over the city from one pane into the
 * next. `post` is the window's post between the two, where it is on the way:
 * the light is out of sight while it is behind it.
 */
export const PLANE = {
  from: [A.x + 1.12, GLASS, 2.0] as Vec3,
  to: [A.x + 2.95, GLASS, 1.82] as Vec3,
  post: [[A.x + 2.12, GLASS, 1.9] as Vec3, [A.x + 2.26, GLASS, 1.89] as Vec3] as const,
  seconds: 24,
  wait: 10,
};
