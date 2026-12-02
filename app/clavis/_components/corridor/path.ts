import { DOOR_W, HW, RX, YL } from "./dims.ts";
import { BEATS, DOWN, END, FINALE, SUNRISE, UP, lerp } from "./story.ts";

/**
 * The camera's path through the night (CorridorScene flies it): plain numbers, no three.js, so the tests can
 * read the very keys the scene flies and measure the pace they are walked at.
 */

export type V3 = [number, number, number];
export type Shot = { pos: V3; tgt: V3; fov: number };
/**
 * A place on the path at progress p. A `cut` key is jumped to (only ever inside a flare, story.ts UP, DOWN and
 * SUNRISE). `through` is the way the camera passes the key, where the path's own bend would not do: square through
 * a doorway, rather than across it at a slant past the jamb and the room's plaque.
 */
export type Key = { p: number; s: Shot; cut?: boolean; through?: V3 };

const v3 = (x: number, y: number, z: number): V3 => [x, y, z];

/** Where the check-in's light gathers in the flare: over the desk, and over the corridor ahead of 304. */
export const RISE_AT = v3(0.3, YL + 3.7, -9.1);
export const FALL_FROM = v3(0.45, 2.55, -4.9);

export function keyframes(tall: boolean, monitor: Shot): Key[] {
  const t = <A, B>(wide: A, narrow: B) => (tall ? narrow : wide);
  const HERO: Shot = t({ pos: v3(1.0, YL + 1.72, 1.6), tgt: v3(-0.25, YL + 1.45, -9.5), fov: 44 }, { pos: v3(0.5, YL + 1.75, 3.4), tgt: v3(-0.3, YL + 1.5, -9.5), fov: 46 });
  // Leaning over the counter: the frame stays on the stone top, clear of the onyx face below its edge.
  const DESK: Shot = t({ pos: v3(0.7, YL + 1.72, -7.45), tgt: v3(0.52, YL + 1.12, -7.98), fov: 40 }, { pos: v3(0.6, YL + 1.95, -7.4), tgt: v3(0.54, YL + 1.12, -7.98), fov: 44 });
  // Up: rising off the counter after the light, looking up into it...
  const RISE: Shot = t({ pos: v3(0.62, YL + 2.3, -7.0), tgt: RISE_AT, fov: 46 }, { pos: v3(0.55, YL + 2.35, -6.6), tgt: RISE_AT, fov: 52 });
  // ...and, still rising, out of it on the third floor, looking up at it over the corridor.
  const ARRIVE: Shot = t({ pos: v3(-0.25, 0.95, -2.95), tgt: FALL_FROM, fov: 46 }, { pos: v3(-0.55, 1.0, -1.9), tgt: FALL_FROM, fov: 52 });
  // 304, its status light just inside the top of the frame.
  const DOOR: Shot = t({ pos: v3(-0.38, 1.48, -4.35), tgt: v3(1.15, 1.42, -6.45), fov: 42 }, { pos: v3(-0.7, 1.55, -2.7), tgt: v3(1.15, 1.3, -6.45), fov: 42 });
  // Into 304: across to the corridor's middle, square to the door; through it to just inside, looking across the bed
  // to the window on the city; out again, turning in the doorway to look down the corridor. (Its door is the scene's
  // DOORS[I304]: the opening runs z −6.7 to −5.7.)
  const FRONT: Shot = t({ pos: v3(0.0, 1.54, -6.2), tgt: v3(RX + 4.2, 1.25, -6.4), fov: 50 }, { pos: v3(-0.15, 1.58, -6.3), tgt: v3(RX + 3.8, 1.2, -6.6), fov: 58 });
  // Just inside the door, through the middle of its opening (from the door's shot, the line to here stays in it).
  const STEP_IN: Shot = t({ pos: v3(RX + 0.22, 1.58, -6.2), tgt: v3(RX + 4.5, 1.2, -6.6), fov: 52 }, { pos: v3(RX + 0.22, 1.62, -6.3), tgt: v3(RX + 4.0, 1.15, -6.6), fov: 60 });
  // From the corner by the door: the headboard wall with both lamps on the left, the window on the city ahead.
  const ROOM: Shot = t({ pos: v3(RX + 0.75, 1.68, -4.75), tgt: v3(RX + 3.7, 0.95, -7.4), fov: 54 }, { pos: v3(RX + 0.75, 1.72, -4.75), tgt: v3(RX + 3.4, 0.9, -7.3), fov: 64 });
  const EXIT: Shot = { pos: v3(HW + 0.05, 1.5, -6.15), tgt: v3(-0.5, 1.5, -12), fov: 48 };
  const LEAVE: Shot = { pos: v3(0.25, 1.5, -6.0), tgt: v3(0.0, 1.6, -14), fov: 46 };
  const REQUEST: Shot = t({ pos: v3(0.52, 1.5, -8.55), tgt: v3(-1.15, 1.36, -11.85), fov: 40 }, { pos: v3(0.8, 1.55, -7.0), tgt: v3(-1.15, 1.4, -11.85), fov: 40 });
  // Into 302 with room service (its opening runs z −3.1 to −2.1), the tray by the window: back up the corridor to its
  // middle, square to the door, then through it.
  const FRONT302: Shot = t({ pos: v3(-0.05, 1.52, -2.65), tgt: v3(RX + 4.0, 1.25, -2.85), fov: 50 }, { pos: v3(-0.15, 1.58, -2.7), tgt: v3(RX + 3.8, 1.2, -2.9), fov: 58 });
  const STEP_IN302: Shot = t({ pos: v3(RX + 0.22, 1.58, -2.7), tgt: v3(RX + 4.5, 1.2, -2.9), fov: 52 }, { pos: v3(RX + 0.22, 1.62, -2.7), tgt: v3(RX + 4.0, 1.15, -2.9), fov: 60 });
  // The window ahead, the tray before it on the left, the bed (mirrored) on the right under the kitchen's screen.
  const SERVICE_IN: Shot = t({ pos: v3(RX + 1.2, 1.62, -2.6), tgt: v3(RX + 4.6, 0.95, -2.7), fov: 52 }, { pos: v3(RX + 1.0, 1.66, -2.6), tgt: v3(RX + 4.2, 0.9, -2.95), fov: 62 });
  // Down to the back office through light: into 302's window past the foot of the bed, out of it in the office,
  // looking at its window...
  const PUSH302: Shot = { pos: v3(RX + 3.9, 1.45, -3.1), tgt: v3(RX + 6, 1.4, -3.15), fov: 46 };
  const OFFICE_COME: Shot = { pos: v3(5.3, YL + 1.6, -14.6), tgt: v3(4.8, YL + 1.6, -17.4), fov: 46 };
  // ...then back to the door, the desk, its lit screen and the empty chair before the window.
  const OFFICE: Shot = t({ pos: v3(5.9, YL + 1.62, -13.75), tgt: v3(4.2, YL + 0.95, -16.2), fov: 52 }, { pos: v3(5.95, YL + 1.7, -13.6), tgt: v3(4.4, YL + 0.9, -16.0), fov: 62 });
  // First light: past the desk's right end into the window's sunrise (story.ts SUNRISE)...
  const SUNRISE_IN: Shot = { pos: v3(5.85, YL + 1.66, -16.1), tgt: v3(5.1, YL + 1.7, -17.4), fov: 46 };
  // ...and out of it inside the lobby's glass front at dawn, still moving in, toward the desk.
  const LOBBY_DAWN: Shot = t({ pos: v3(1.15, YL + 1.95, 5.4), tgt: v3(-0.4, YL + 1.4, -8.4), fov: 40 }, { pos: v3(0.9, YL + 2.05, 5.8), tgt: v3(-0.5, YL + 1.35, -8.4), fov: 44 });
  const NEAR: Shot = t({ pos: v3(0.6, YL + 1.6, -5.9), tgt: v3(-1.3, YL + 1.5, -8.3), fov: 40 }, { pos: v3(0.6, YL + 1.75, -4.9), tgt: v3(-1.3, YL + 1.5, -8.3), fov: 42 });
  const B = BEATS;
  return [
    { p: 0, s: HERO },
    { p: 0.02, s: HERO },
    { p: B.desk[0] + 0.032, s: DESK },
    { p: UP.hold, s: DESK },
    { p: UP.cut, s: RISE },
    { p: UP.cut, s: ARRIVE, cut: true },
    { p: UP.settle, s: DOOR },
    { p: B.door[1] - 0.002, s: DOOR },
    { p: B.room[0] + 0.008, s: FRONT, through: v3(1, 0, 0) },
    { p: B.room[0] + 0.02, s: STEP_IN, through: v3(1, 0, 0) },
    { p: B.room[0] + 0.036, s: ROOM },
    { p: B.room[1] - 0.022, s: ROOM },
    { p: B.room[1] - 0.012, s: EXIT, through: v3(-1, 0, 0) },
    { p: B.room[1] - 0.002, s: LEAVE },
    { p: B.request[0] + 0.032, s: REQUEST },
    { p: B.service[0] - 0.006, s: REQUEST }, // held a little longer: the guide's stop (story.ts GUIDE_STOP) is at its end
    { p: B.service[0] + 0.012, s: FRONT302, through: v3(1, 0, 0) },
    { p: B.service[0] + 0.024, s: STEP_IN302, through: v3(1, 0, 0) },
    { p: B.service[0] + 0.038, s: SERVICE_IN },
    { p: DOWN.flare[0], s: SERVICE_IN },
    { p: DOWN.cut, s: PUSH302 },
    { p: DOWN.cut, s: OFFICE_COME, cut: true },
    { p: B.audit[0] + 0.03, s: OFFICE },
    { p: SUNRISE.flare[0] - 0.002, s: OFFICE },
    { p: SUNRISE.cut, s: SUNRISE_IN },
    { p: SUNRISE.cut, s: LOBBY_DAWN, cut: true },
    { p: FINALE.near, s: NEAR },
    { p: FINALE.monitor, s: monitor },
    { p: END, s: monitor },
  ];
}

export function mixShot(a: Shot, b: Shot, k: number): Shot {
  return {
    pos: [lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k)],
    tgt: [lerp(a.tgt[0], b.tgt[0], k), lerp(a.tgt[1], b.tgt[1], k), lerp(a.tgt[2], b.tgt[2], k)],
    fov: lerp(a.fov, b.fov, k),
  };
}

/** A quadratic Bézier through three shots. */
export function curveShot(a: Shot, c: Shot, b: Shot, t: number): Shot {
  return mixShot(mixShot(a, c, t), mixShot(c, b, t), t);
}

/* ── Walking it ───────────────────────────────────────────────── */

type Run = { m: number[][] }; // each key's tangents (d/dp) for its seven channels: pos xyz, tgt xyz, fov
const CHANNELS = (s: Shot) => [s.pos[0], s.pos[1], s.pos[2], s.tgt[0], s.tgt[1], s.tgt[2], s.fov];
const sameShot = (a: Shot, b: Shot) => CHANNELS(a).every((x, i) => x === CHANNELS(b)[i]);
const tangents = new WeakMap<Key[], Run>();

/**
 * Each key's tangent: Catmull-Rom's (the line from the key before to the key after), so the camera passes a key
 * on its way without stopping at it; none (zero) where it rests (a key the same as its neighbour), at a cut and at
 * either end, so it eases into and out of every hold and never runs through a flare's cut.
 */
function runOf(ks: Key[]): Run {
  let r = tangents.get(ks);
  if (r) return r;
  const m = ks.map((k, i) => {
    const prev = ks[i - 1];
    const next = ks[i + 1];
    const still = !prev || !next || k.cut || next.cut || sameShot(prev.s, k.s) || sameShot(k.s, next.s) || next.p - prev.p < 1e-6;
    if (still) return CHANNELS(k.s).map(() => 0);
    const a = CHANNELS(prev.s);
    const b = CHANNELS(next.s);
    const m = a.map((x, c) => (b[c] - x) / (next.p - prev.p));
    if (k.through) {
      // The same speed, the given way.
      const speed = Math.hypot(m[0], m[1], m[2]);
      const w = norm(k.through);
      [m[0], m[1], m[2]] = [w[0] * speed, w[1] * speed, w[2] * speed];
    }
    return m;
  });
  r = { m };
  tangents.set(ks, r);
  return r;
}

/** The camera at progress p: a cubic Hermite through the keys with the tangents above. */
export function shotAt(p: number, ks: Key[]): Shot {
  if (p <= ks[0].p) return ks[0].s;
  const { m } = runOf(ks);
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i];
    const b = ks[i + 1];
    if (p >= b.p) continue;
    if (b.cut || b.p - a.p <= 1e-6) return a.s;
    const d = b.p - a.p;
    const u = (p - a.p) / d;
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    const A = CHANNELS(a.s);
    const B = CHANNELS(b.s);
    const x = A.map((va, c) => h00 * va + h10 * d * m[i][c] + h01 * B[c] + h11 * d * m[i + 1][c]);
    return { pos: [x[0], x[1], x[2]], tgt: [x[3], x[4], x[5]], fov: x[6] };
  }
  return ks[ks.length - 1].s;
}

/** What a viewer can follow: the limits the night's timeline keeps to (paceOf). */
export type Limits = {
  /** Seconds a still stretch of the story takes per unit of p: its screens forming, its doors, its words. */
  hold: number;
  /** Metres a second the camera may travel toward or away from where it looks. */
  ahead: number;
  /** Metres a second across or up and down: the world sliding sideways reads far faster. */
  across: number;
  /** The lobby's speeds are this many times the corridor's: its walls are 5 to 7 m off. */
  lobby: number;
  /** Degrees a second it may turn. */
  turn: number;
  /** Degrees a second its field of view may change. */
  zoom: number;
  /** Metres a second, per second, it may be pulled round a corner. */
  side: number;
  /** Metres a second, per second: how quickly it may set off and draw up. */
  speedUp: number;
  /** Degrees a second, per second: how quickly it may start and stop turning. */
  turnUp: number;
  /** Where the camera is still, the story's own rate changes by at most a factor e in 1/settle seconds. */
  settle: number;
};

/**
 * The pace of the night. The user, 2026-11-14: "why is it so fast I am not able to see anything ... make it smooth".
 * Each move used to take about 2 s whatever it crossed, so the camera ran at up to 60 m/s and turned at up to
 * 1,600°/s. Three independent designs and a judge then set a 68 s night (2.6 m/s, 50°/s), and the user: "Feels too
 * slow ... it's cinematic but its like too late to touch". So, about twice that: 5.5 m/s ahead (7 in the lobby), 2.8
 * across, 90°/s turning (a whip pan starts about there), setting off and drawing up at 6 m/s² and 360°/s², corners at
 * 5 m/s². The beats where the camera is still keep a readable 14 s a unit of p (a door swings in 0.4 s, a screen
 * resolves in 0.16): played faster, screens popped and the door slammed. The night takes about 35 s; a move 3.4 to 6,
 * and the camera sets off within half a second of the scroll (0.8 s from the desk, while its screen turns to light).
 */
export const PACE: Limits = { hold: 14, ahead: 5.5, across: 2.8, lobby: 1.3, turn: 90, zoom: 30, side: 5, speedUp: 6, turnUp: 360, settle: 6 };
/**
 * Doorways the camera walks through, where it goes at under half the pace (`slow`): a jamb a hand's breadth from the
 * lens streams past far faster than the room beyond, and a room is better revealed slowly. 304's and 302's, on the
 * corridor's room side (x from the wall's corridor face to its room face, 0.2 m either side). The slowing fades in
 * over `fade` metres round each: switched at a hard edge, the camera's speed jumped there.
 */
export const NARROW = {
  slow: 0.45,
  fade: 0.6,
  boxes: [-6.2, -2.6].map((z) => ({ x: [HW - 0.2, RX + 0.2], z: [z - DOOR_W / 2 - 0.1, z + DOOR_W / 2 + 0.1], y: [0, 3] })),
};

export type Pace = {
  /** Seconds into the night's timeline at progress p. */
  at: (p: number) => number;
  /** The progress at c seconds into it. */
  p: (c: number) => number;
};

/** The timeline's grid (s). */
const GRID = 1 / 240;

/**
 * The night's timeline: progress p against seconds, for one frame shape's keys.
 * 1. Each small step of p takes as long as the slowest of: the story's pace (`hold`), and the camera's speed ahead
 *    and across (slower in the doorways, quicker in the lobby), its turn, its zoom and its pull round a corner.
 * 2. Forward and backward passes keep its setting off, drawing up and turning within `speedUp` and `turnUp`: each
 *    step's mean speed differs from the last by no more than constant acceleration gives over the time between their
 *    middles (exact; the simpler bound let a first step from rest reach twice the limit). Four rounds, because speed
 *    and turn share each step's time. Both only ever slow a step, so the speed limits still hold.
 * 3. Where the camera is still, the story's rate eases in and out of every walk (`settle`), so light in flight never
 *    lurches as the camera lands or sets off.
 * 4. The rate is laid at each step's middle, linear between, and p integrated on a 240 Hz grid, so the camera's
 *    speed is continuous. (Filtering p in time instead pulled a hold's quicker rate into each walk's start.)
 */
export function paceOf(ks: Key[], lim: Limits, end: number, step = 0.0002): Pace {
  const cuts = ks.filter((k) => k.cut).map((k) => k.p);
  const n = Math.ceil(end / step);
  const tau = new Float64Array(n + 1); // each step's seconds (steps 1..n)
  const dist = new Float64Array(n + 1);
  const turnOf = new Float64Array(n + 1);
  const kind = new Uint8Array(n + 1); // 0: the camera moves; 1: it is still; 2: a cut falls in the step
  let prev = shotAt(0, ks);
  let lastMove: number[] | null = null;
  for (let i = 1; i <= n; i++) {
    const p0 = (i - 1) * step;
    const p = Math.min(end, i * step);
    const s = shotAt(p, ks);
    const story = lim.hold * (p - p0);
    const disp = [s.pos[0] - prev.pos[0], s.pos[1] - prev.pos[1], s.pos[2] - prev.pos[2]];
    const d = Math.hypot(disp[0], disp[1], disp[2]);
    const f0 = dir(prev);
    const f1 = dir(s);
    const turn = degBetween(f0, f1);
    const zoom = Math.abs(s.fov - prev.fov);
    prev = s;
    tau[i] = story;
    if (cuts.some((c) => c > p0 && c <= p)) {
      kind[i] = 2;
      lastMove = null;
      continue;
    }
    if (d < 1e-9 && turn < 1e-7 && zoom < 1e-9) {
      kind[i] = 1;
      lastMove = null;
      continue;
    }
    const f = norm([f0[0] + f1[0], f0[1] + f1[1], f0[2] + f1[2]]);
    const along = Math.abs(disp[0] * f[0] + disp[1] * f[1] + disp[2] * f[2]);
    const across = Math.sqrt(Math.max(0, d * d - along * along));
    const bend = lastMove && d > 1e-9 ? (degBetween(norm(lastMove), norm(disp)) * Math.PI) / 180 : 0;
    const k = (s.pos[1] < -5 ? lim.lobby : 1) * (1 - (1 - NARROW.slow) * narrow(s.pos));
    tau[i] = Math.max(story, along / (lim.ahead * k), across / (lim.across * k), turn / lim.turn, zoom / lim.zoom, Math.sqrt((d * bend) / lim.side));
    dist[i] = d;
    turnOf[i] = turn;
    if (d > 1e-9) lastMove = disp;
  }
  const T = (x: number, v: number, tp: number, A: number) => {
    const b = v + (A * tp) / 2;
    return (-b + Math.sqrt(b * b + 2 * A * x)) / A;
  };
  for (let round = 0; round < 4; round++) {
    for (const back of [false, true]) {
      let v = 0;
      let w = 0;
      let tp = 0;
      for (let j = 1; j <= n; j++) {
        const i = back ? n + 1 - j : j;
        if (kind[i]) {
          v = w = tp = 0;
          continue;
        }
        tau[i] = Math.max(tau[i], T(dist[i], v, tp, lim.speedUp), T(turnOf[i], w, tp, lim.turnUp));
        v = dist[i] / tau[i];
        w = turnOf[i] / tau[i];
        tp = tau[i];
      }
    }
  }
  for (let i = 2; i <= n; i++) if (kind[i]) tau[i] = Math.max(tau[i], tau[i - 1] * Math.exp(-lim.settle * tau[i - 1]));
  for (let i = n - 1; i >= 1; i--) if (kind[i]) tau[i] = Math.max(tau[i], tau[i + 1] * Math.exp(-lim.settle * tau[i + 1]));
  // The rate (p a second) at each step's middle, (i − 0.5)·step, linear between them.
  const q = (p: number) => {
    const x = p / step + 0.5;
    const i = Math.min(n, Math.max(1, Math.floor(x)));
    const j = Math.min(n, i + 1);
    const t = Math.min(1, Math.max(0, x - i));
    return lerp(step / tau[i], step / tau[j], t);
  };
  const G: number[] = [0];
  for (let p = 0; p < end; ) {
    p = Math.min(end, p + GRID * q(p + 0.5 * GRID * q(p)));
    G.push(p);
  }
  const N = G.length - 1;
  return {
    at: (p) => {
      if (p <= 0) return 0;
      if (p >= G[N]) return N * GRID;
      let lo = 0;
      let hi = N;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (G[mid] <= p) lo = mid;
        else hi = mid;
      }
      return (lo + (G[hi] > G[lo] ? (p - G[lo]) / (G[hi] - G[lo]) : 0)) * GRID;
    },
    p: (c) => {
      const x = c / GRID;
      if (x <= 0) return 0;
      if (x >= N) return G[N];
      const i = Math.floor(x);
      return G[i] + (x - i) * (G[i + 1] - G[i]);
    },
  };
}

/**
 * Playing the timeline (CorridorStage): at 1×, or 1.3× when hurried (a second place asked for mid-move) or going
 * back, through a critically damped rate filter (ω 6 rad/s, its change held to 1.2 a second), so the speed never jumps
 * on a hurry or a reversal. (At the quicker pace, 1.5× turned the camera at 135°/s.) From rest it starts at full
 * rate: every stop is in a still hold, where nothing keyed to p is moving. It lands exactly on the stop.
 */
export const GLIDE = { hurry: 1.3, back: 1.3, w: 6, slew: 1.2, dt: 0.05 };
export type Glide = { c: number; r: number; rd: number };
/** One frame (dt seconds) of the glide toward cs, seconds into the timeline. True once it has landed. */
export function glideStep(g: Glide, cs: number, fast: boolean, dt: number): boolean {
  const h = Math.min(GLIDE.dt, dt);
  const dir = Math.sign(cs - g.c);
  if (dir === 0) {
    g.r = g.rd = 0;
    return true;
  }
  const want = dir < 0 ? -GLIDE.back : fast ? GLIDE.hurry : 1;
  if (g.r === 0 && g.rd === 0) g.r = want;
  else {
    g.rd += (GLIDE.w * GLIDE.w * (want - g.r) - 2 * GLIDE.w * g.rd) * h;
    g.rd = Math.max(-GLIDE.slew, Math.min(GLIDE.slew, g.rd));
    g.r += g.rd * h;
  }
  const next = g.c + g.r * h;
  if (g.r * dir > 0 && (next - cs) * dir >= 0) {
    g.c = cs;
    g.r = g.rd = 0;
    return true;
  }
  g.c = next;
  return false;
}

/** How far a point is into one of the doorways (NARROW): 1 in it, falling smoothly to 0 `fade` metres out. */
export function narrow(p: V3): number {
  let n = 0;
  for (const b of NARROW.boxes) {
    if (p[1] < b.y[0] || p[1] > b.y[1]) continue;
    const dx = Math.max(b.x[0] - p[0], 0, p[0] - b.x[1]);
    const dz = Math.max(b.z[0] - p[2], 0, p[2] - b.z[1]);
    const u = Math.min(1, Math.hypot(dx, dz) / NARROW.fade);
    n = Math.max(n, 1 - u * u * (3 - 2 * u));
  }
  return n;
}

const norm = (v: number[]): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dir = (s: Shot): V3 => norm([s.tgt[0] - s.pos[0], s.tgt[1] - s.pos[1], s.tgt[2] - s.pos[2]]);
/** The angle between two unit vectors (°): atan2 of cross and dot, exact for the tiny angles of a camera at rest (acos gives
    about 1e-6° of noise there, which read as a camera turning). */
const degBetween = (a: V3, b: V3) => {
  const cx = a[1] * b[2] - a[2] * b[1];
  const cy = a[2] * b[0] - a[0] * b[2];
  const cz = a[0] * b[1] - a[1] * b[0];
  return (Math.atan2(Math.hypot(cx, cy, cz), a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * 180) / Math.PI;
};
