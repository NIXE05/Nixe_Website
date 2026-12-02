/**
 * The walk: the camera at eye level, travelling from room to room. Its poses
 * and its moves, in plain numbers.
 *
 * Two readers share them, which keeps them registered: tools/clavis-model
 * renders the walk's pictures and clips through these cameras (scene.ts), and
 * the page lays what Clavis knows over the pictures at rest (`project`) and
 * sets the open floor's picture exactly under a clip's first frame (`OPEN`).
 *
 * World units are metres, as iso.ts: +x right-and-down the plan, +y
 * left-and-down, +z up. Pure: `node --test` loads it as it is.
 */
import { P, type V2 } from "../iso.ts";
import { GROUND, roomRect } from "./layout.ts";

export type Vec3 = [number, number, number];
/**
 * A camera: where it stands, what it looks at, its vertical field of view in
 * degrees. `persp` 0 is the model's own parallel view, 1 a lens. `ap` is the
 * lens's radius and `focus` how far off it is sharp (the point looked at,
 * unless given). `rise` 0 has the floor open (walls cut), 1 as it is at eye
 * level. `veil` takes the picture up into light, `gain` brightens it on the
 * way.
 */
export type Pose = { pos: Vec3; look: Vec3; fov: number; persp?: number; ap?: number; focus?: number; rise?: number; gain?: number; veil?: number };

/** A wide screen and an upright one each get their own pictures, composed for them. */
export type Framing = "wide" | "tall";
export const FRAME: Record<Framing, { w: number; h: number }> = { wide: { w: 1280, h: 720 }, tall: { w: 720, h: 1280 } };
export const framingOf = (W: number, H: number): Framing => (W >= H ? "wide" : "tall");
/** How wide a still is, in pixels: about what a screen of its kind shows it at. */
export const STILL_WIDTH: Record<Framing, number> = { wide: 2560, tall: 1080 };

export type StopId = "desk" | "room" | "request" | "close";
export const STOP_IDS: readonly StopId[] = ["desk", "room", "request", "close"];

/**
 * Every guest floor is the same, so the walk is filmed once: in N08, and in
 * the corridor on the way to N07's door. Over those pictures the page names
 * the rooms the night really uses on its floor (hotel.ts `storyOf`).
 */
export const FILMED = { room: 8, door: 7 } as const;

const d = GROUND.desk;
const O = GROUND.office;
const A = roomRect(FILMED.room);

/** Where the camera rests at each moment of the night. */
export const STOP: Record<StopId, Record<Framing, Pose>> = {
  desk: {
    wide: { pos: [d.x + 8.6, d.y + 7.0, 1.6], look: [d.x + 4.0, d.y - 0.6, 1.5], fov: 40, ap: 0.02 },
    tall: { pos: [d.x + 7.6, d.y + 7.4, 1.6], look: [d.x + 4.6, d.y - 0.6, 1.9], fov: 66, ap: 0.018 },
  },
  room: {
    wide: { pos: [A.x + 4.3, 3.2, 1.5], look: [A.x + 1.6, 1.4, 0.95], fov: 44, ap: 0.01 },
    tall: { pos: [A.x + 4.3, 3.3, 1.5], look: [A.x + 1.7, 1.4, 1.05], fov: 70, ap: 0.008 },
  },
  request: {
    wide: { pos: [7.4, 7.25, 1.5], look: [14, 6.8, 1.35], fov: 40, ap: 0.014, focus: 3.4 },
    tall: { pos: [6.3, 7.25, 1.5], look: [14, 6.45, 1.4], fov: 66, ap: 0.012, focus: 4 },
  },
  close: {
    wide: { pos: [O.x + 5.5, O.y + 6.9, 1.5], look: [O.x + 3.5, O.y + 3.3, 1.2], fov: 40, ap: 0.014 },
    tall: { pos: [O.x + 4.6, O.y + 7.1, 1.5], look: [O.x + 3.6, O.y + 3.3, 1.25], fov: 64, ap: 0.012 },
  },
};

/**
 * Where, in the room's still and in the corridor's, the page pins what Clavis
 * knows of the room: on the wall by the bed, and at the light over the plate
 * beside the door the request comes from.
 */
const PLATE: Vec3 = [(8 - FILMED.door) * 6 + 3.9 - 0.31, 6.12, 1.7];
export const MARK: Record<"room" | "request", Record<Framing, Vec3>> = {
  room: { wide: [A.x + 0.12, 0.75, 1.42], tall: [A.x + 0.12, 0.75, 1.25] },
  request: { wide: PLATE, tall: PLATE },
};

/* ── The open ground floor, as the clips into and out of it begin and end ── */

const K = Math.sqrt(6) / 2;
const C = Math.cos(Math.PI / 6);
/**
 * The part of the ground floor's own drawing (layout.ts `floorBox(0)` units)
 * that fills the frame where a clip meets the open floor's picture: all of
 * the floor on a wide screen, the middle of it, around the desk, on an upright
 * one.
 */
export const OPEN: Record<Framing, { x: number; y: number; w: number; h: number }> = (() => {
  const box = (c: V2, w: number, f: Framing) => {
    const h = (w * FRAME[f].h) / FRAME[f].w;
    return { x: c[0] - w / 2, y: c[1] - h / 2, w, h };
  };
  return { wide: box([6.1, 13.5], 56, "wide"), tall: box(P(d.x + 5, d.y + 1.2, 0), 25, "tall") };
})();

/** The pose that shows `OPEN` exactly as the model's own picture does: parallel, the walls cut. */
export function openPose(f: Framing): Pose {
  const b = OPEN[f];
  const fov = STOP.desk[f].fov;
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  // The point of the floor (z 0) at the box's centre, and the camera back from it along the model's own line of sight.
  const look: Vec3 = [(cx / C + 2 * cy) / 2, (2 * cy - cx / C) / 2, 0];
  const dist = b.h / K / 2 / Math.tan((fov * Math.PI) / 360);
  const s = dist / Math.sqrt(3);
  return { pos: [look[0] + s, look[1] + s, s], look, fov, persp: 0, ap: 0, rise: 0 };
}

/* ── The moves ── */

export type ClipId = "enter" | "up" | "along" | "down" | "leave";
export const CLIP_IDS: readonly ClipId[] = ["enter", "up", "along", "down", "leave"];
/** Which floor a part of a clip is on: the two are different scenes. */
export type Scene = "ground" | "guest";
type Key = Pose & { t: number };
/** One shot of a clip: `from`–`to` of the clip's time, its keys at times within the shot (0–1), how it gathers and loses speed. */
type Part = { scene: Scene; from: number; to: number; ease: "io" | "in" | "out"; keys: Key[] };
export type Clip = { seconds: number; parts: Part[] };

export const FPS = 60;
/** How long the shutter is open, as a part of the time between frames. */
const SHUTTER = 0.55;

const full = (p: Pose, t: number, more: Partial<Pose> = {}): Key => ({ persp: 1, rise: 1, ap: 0, gain: 1, veil: 0, ...p, ...more, t });

function clips(f: Framing): Record<ClipId, Clip> {
  const S = STOP;
  const wide = f === "wide";
  const open = openPose(f);
  const desk = S.desk[f];
  const room = S.room[f];
  const request = S.request[f];
  const close = S.close[f];
  // The office from above, on the way to and from the open floor: over the desk, looking down into it.
  const over: Pose = { pos: [O.x + 8.5, O.y + 10.5, 7.5], look: [O.x + 3.6, O.y + 3.6, 0.6], fov: close.fov };
  return {
    // Down from the open floor to the front desk: the lens comes on, the walls rise, the ceiling closes over.
    // It starts and ends at rest: the zoom that brought the camera to the open floor lands a breath before it
    // (moves.ts `dive`, `flow`), so however long a browser takes to start a video, nothing is seen to wait.
    enter: {
      seconds: 2.2,
      parts: [
        {
          scene: "ground",
          from: 0,
          to: 1,
          ease: "io",
          keys: [
            full(open, 0, { persp: 0, rise: 0 }),
            full({ pos: wide ? [d.x + 13.5, d.y + 13, 8.2] : [d.x + 11.5, d.y + 10.6, 7.6], look: [d.x + 4.4, d.y + 0.4, 0.8], fov: desk.fov }, 0.5, { persp: 0.9, rise: 0.45 }),
            full({ pos: [desk.pos[0] + 0.9, desk.pos[1] + 1.6, 2.5], look: [desk.look[0], desk.look[1], 1.25], fov: desk.fov }, 0.82, { rise: 0.97, ap: (desk.ap ?? 0) * 0.6 }),
            full(desk, 1, { ap: desk.ap }),
          ],
        },
      ],
    },
    // The desk to the room, through light: in towards the hotel's name, out of it at the room's open door.
    up: {
      seconds: 2.4,
      parts: [
        {
          scene: "ground",
          from: 0,
          to: 0.44,
          ease: "in",
          keys: [
            full(desk, 0, { ap: desk.ap }),
            full({ pos: [d.x + 6.2, d.y + 2.6, 1.9], look: [d.x + 4.3, d.y - 2.2, 2.5], fov: desk.fov }, 1, { ap: desk.ap, gain: 2.4, veil: 1 }),
          ],
        },
        {
          scene: "guest",
          from: 0.44,
          to: 1,
          ease: "out",
          keys: [
            full({ pos: [A.x + 4.62, 7.5, 1.5], look: [A.x + 4.3, 2.2, 1.25], fov: room.fov }, 0, { ap: room.ap, gain: 2.4, veil: 1 }),
            full({ pos: [A.x + 4.55, 5.4, 1.5], look: [A.x + 3.4, 1.2, 1.1], fov: room.fov }, 0.55, { ap: room.ap, gain: 1, veil: 0 }),
            full(room, 1, { ap: room.ap }),
          ],
        },
      ],
    },
    // Out of the room backwards, the door's frame closing round it, and along the corridor.
    along: {
      seconds: 2.4,
      parts: [
        {
          scene: "guest",
          from: 0,
          to: 1,
          ease: "io",
          keys: [
            full(room, 0, { ap: room.ap }),
            full({ pos: [A.x + 4.55, 5.6, 1.5], look: [A.x + 3.6, 1.6, 1.2], fov: room.fov }, 0.42, { ap: room.ap }),
            full({ pos: [A.x + 5.2, 7.35, 1.5], look: [A.x + 9.4, 6.5, 1.35], fov: (room.fov + request.fov) / 2 }, 0.72, { ap: request.ap, focus: 3.4 }),
            full(request, 1, { ap: request.ap }),
          ],
        },
      ],
    },
    // The corridor to the back office, through light: on towards the window at its end, out of it at the office door.
    down: {
      seconds: 2.4,
      parts: [
        {
          scene: "guest",
          from: 0,
          to: 0.44,
          ease: "in",
          keys: [
            full(request, 0, { ap: request.ap }),
            full({ pos: [request.pos[0] + 8.5, 7.05, 1.5], look: [request.look[0] + 8.5, 6.95, 1.4], fov: request.fov }, 1, { ap: request.ap, gain: 2.4, veil: 1 }),
          ],
        },
        {
          scene: "ground",
          from: 0.44,
          to: 1,
          ease: "out",
          keys: [
            full({ pos: [O.x + 9.3, O.y + 6.3, 1.5], look: [O.x + 3.2, O.y + 3.6, 1.2], fov: close.fov }, 0, { ap: close.ap, gain: 2.4, veil: 1 }),
            full({ pos: [O.x + 7.4, O.y + 6.5, 1.5], look: [O.x + 3.4, O.y + 3.4, 1.2], fov: close.fov }, 0.5, { ap: close.ap, gain: 1, veil: 0 }),
            full(close, 1, { ap: close.ap }),
          ],
        },
      ],
    },
    // Up out of the back office to the open floor: the walls sink to the cut, the lens lets go.
    leave: {
      seconds: 2.2,
      parts: [
        {
          scene: "ground",
          from: 0,
          to: 1,
          ease: "io",
          keys: [
            full(close, 0, { ap: close.ap }),
            full({ pos: [close.pos[0] + 0.5, close.pos[1] + 0.8, 2.3], look: [close.look[0], close.look[1], 0.7], fov: close.fov }, 0.18, { rise: 0.94 }),
            full(over, 0.46, { rise: 0.3, persp: 0.9 }),
            full(open, 1, { persp: 0, rise: 0 }),
          ],
        },
      ],
    },
  };
}

export const CLIPS: Record<Framing, Record<ClipId, Clip>> = { wide: clips("wide"), tall: clips("tall") };

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const EASE = {
  io: (u: number) => u * u * (3 - 2 * u),
  in: (u: number) => u * u * (1.6 - 0.6 * u),
  out: (u: number) => 1 - (1 - u) * (1 - u) * (1.6 - 0.6 * (1 - u)),
};
/** A smooth curve through four points (Catmull-Rom), between the middle two. */
const spline = (p0: number, p1: number, p2: number, p3: number, u: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);

/** A part's camera at `u` (0–1) of its own time, before its easing. */
function along(keys: Key[], u: number): Pose {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1].t) i++;
  const [k0, k1, k2, k3] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(keys.length - 1, i + 2)]];
  const v = Math.min(1, Math.max(0, (u - k1.t) / (k2.t - k1.t)));
  const vec = (key: "pos" | "look"): Vec3 => [0, 1, 2].map((j) => spline(k0[key][j], k1[key][j], k2[key][j], k3[key][j], v)) as Vec3;
  const num = (key: "fov" | "persp" | "ap" | "rise" | "gain" | "veil") => lerp(k1[key] ?? 0, k2[key] ?? 0, v * v * (3 - 2 * v));
  const pose: Pose = { pos: vec("pos"), look: vec("look"), fov: num("fov"), persp: num("persp"), ap: num("ap"), rise: num("rise"), gain: num("gain"), veil: num("veil") };
  if (k1.focus !== undefined || k2.focus !== undefined) {
    const far = (k: Key) => k.focus ?? Math.hypot(k.pos[0] - k.look[0], k.pos[1] - k.look[1], k.pos[2] - k.look[2]);
    pose.focus = lerp(far(k1), far(k2), v);
  }
  return pose;
}

const partAt = (clip: Clip, t: number): Part => clip.parts.find((p) => t <= p.to) ?? clip.parts[clip.parts.length - 1];

/** A clip's camera at `t` (0–1 of the whole clip), within the part `t` falls in (or the one given). */
export function clipPose(clip: Clip, t: number, part: Part = partAt(clip, t)): Pose {
  const u = Math.min(1, Math.max(0, (t - part.from) / (part.to - part.from)));
  return along(part.keys, EASE[part.ease](u));
}

/** A clip as frames: for each, its scene and the camera as the shutter opens and closes. */
export function clipFrames(clip: Clip, fps = FPS): { scene: Scene; a: Pose; b: Pose }[] {
  const n = Math.round(clip.seconds * fps);
  const h = SHUTTER / n / 2;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const part = partAt(clip, t);
    return { scene: part.scene, a: clipPose(clip, Math.max(part.from, t - h), part), b: clipPose(clip, Math.min(part.to, t + h), part) };
  });
}

/* ── For the page ── */

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// The plan's y runs the other way round from a map's, so "right" is up × forward here.
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The camera's own axes for a pose: forward, right, up. */
function axes(pose: Pose): [Vec3, Vec3, Vec3] {
  const fwd = unit(sub(pose.look, pose.pos));
  const right = unit(cross([0, 0, 1], fwd));
  return [fwd, right, cross(fwd, right)];
}

/**
 * Where a point of the hotel lands in a still taken from `pose`, as fractions
 * of the frame (0,0 its top-left), or null behind the camera.
 */
export function project(pose: Pose, aspect: number, p: Vec3): V2 | null {
  const [fwd, right, up] = axes(pose);
  const v = sub(p, pose.pos);
  const z = dot(v, fwd);
  if (z <= 0.05) return null;
  const t = Math.tan((pose.fov * Math.PI) / 360);
  return [0.5 + dot(v, right) / (z * t * aspect) / 2, 0.5 - dot(v, up) / (z * t) / 2];
}
