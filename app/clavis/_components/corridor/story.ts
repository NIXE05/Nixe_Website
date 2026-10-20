/**
 * ONE NIGHT AT THE GRAND MARINA, as a story told by the scroll (progress
 * p ∈ [0, 1] of the stage). Shared by the scene (CorridorScene.ts) and the
 * overlay (CorridorStage.tsx), so the camera, the hotel, the captions and the
 * sounds never disagree.
 *
 * A modern hotel, run by Clavis, from 00:40 to dawn (the owner's calls,
 * 2026-10-19: hotels already run modern software and key cards, so the page
 * shows Clavis at work rather than an "old way"; the night starts at the front
 * desk). The guest checks in at the desk. The check-in's light rises off the
 * desk's screen, the camera follows it up into a flare and comes down out of
 * it on the third floor, where the light lands on 304 (2026-10-20: the walk to
 * the lift and the ride read as obstacles; every move between places is to be
 * smooth and cinematic). The night goes on along that corridor. At dawn the
 * camera pushes into the window's morning light and comes out of it in the
 * lobby, gliding to the desk's screen, whose light writes the wordmark.
 *
 * Every beat is something the app does today: one ID scan fills the check-in
 * and the passport details on Form C; the room is occupied for every team the
 * moment it is checked in; housekeeping marks rooms from their phones; a
 * request is routed to the right team; room service reaches the kitchen screen
 * and the folio; the night audit runs itself at 2 am, when the app schedules
 * it. WhatsApp guest messaging is being built, so it is called "next".
 *
 * The hotel, its rooms and its guests are illustrative. The key cards and
 * locks are the hotel's own; the page never says Clavis cuts or opens them.
 */

export type Range = readonly [number, number];

export const BEATS = {
  hero: [0, 0.055],
  desk: [0.055, 0.225],
  up: [0.225, 0.295], // the desk to 304, following the light
  door: [0.295, 0.365],
  rooms: [0.365, 0.48],
  request: [0.48, 0.595],
  service: [0.595, 0.7],
  audit: [0.7, 0.8],
  down: [0.8, 0.86], // dawn: into the window's light, out of it in the lobby
  close: [0.86, 1],
} as const satisfies Record<string, Range>;

export type BeatKey = keyof typeof BEATS;

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const seg = (p: number, r: Range) => clamp((p - r[0]) / (r[1] - r[0]));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Within a beat: light leaves something in the hotel (`prog`, the particles'
 * own clock), the Clavis screen resolves over it once it has landed
 * (`screen`), the light fades (`out`), and at the end of the beat the screen
 * leaves (`exit`). All in fractions of the beat, so a short beat keeps its
 * hold. `delay` holds a beat back (the desk waits for the scanner).
 */
export function morphAt(p: number, r: Range, delay = 0): { prog: number; screen: number; out: number; exit: number } {
  const L = r[1] - r[0];
  const a = r[0] + delay;
  const b = r[1];
  return {
    prog: seg(p, [a + 0.17 * L, a + 0.55 * L]),
    screen: smooth(seg(p, [a + 0.5 * L, a + 0.6 * L])),
    out: smooth(seg(p, [a + 0.58 * L, a + 0.68 * L])),
    exit: smooth(seg(p, [b - 0.22 * L, b - 0.07 * L])),
  };
}

/** The desk's light waits for the scanner to read the passport. */
export const DESK_DELAY = 0.018;

/** A flare's strength at p over [in, peak, out]: it builds slowly into the peak, and clears smoothly. */
export function flareAt(p: number, f: readonly [number, number, number]): number {
  if (p <= f[0] || p >= f[2]) return 0;
  if (p < f[1]) return smooth(seg(p, [f[0], f[1]])) ** 2;
  return 1 - smooth(seg(p, [f[1], f[2]]));
}

const U = BEATS.up[0];
/**
 * Up from the desk, in one move: the Form C screen turns to light, the light
 * rises and the camera rises after it into a flare; the shot changes inside
 * the flare (`cut`), and the camera, still rising, comes out of it on the third
 * floor looking up, then tilts down to 304 as the light comes down onto its
 * status light, which turns occupied.
 */
export const UP = {
  hold: U + 0.012, // the camera waits at the desk while the screen starts to go
  dissolve: [U, U + 0.016],
  rise: [U, U + 0.035],
  flare: [U + 0.017, U + 0.037, U + 0.054],
  cut: U + 0.037,
  fall: [U + 0.037, U + 0.06],
  occupied: [U + 0.056, U + 0.064],
  settle: U + 0.066, // the camera has reached 304
} as const;

/** When the camera has reached 304: the key card, the latch and the door come after. */
export const DOOR_AT = BEATS.door[0] + 0.003;

const D = BEATS.down[0];
/** Dawn: the window turns to morning while the camera pushes into its light; the shot changes inside the flare. */
export const DOWN = {
  dawn: [D, D + 0.03],
  flare: [D + 0.022, D + 0.042, D + 0.06],
  cut: D + 0.042,
} as const;

const C = BEATS.close[0];
/** The lobby at dawn: the camera glides to the desk's monitor, and its light writes the wordmark. */
export const FINALE = {
  near: C + 0.03,
  monitor: C + 0.058,
  caption: [C + 0.035, C + 0.06],
  word: [C + 0.06, C + 0.11],
  crisp: [C + 0.102, C + 0.116],
  linger: [C + 0.103, C + 0.118],
} as const;

export type Caption = { beat: BeatKey; log: string; title?: string; sub?: string };

export const CAPTIONS: Caption[] = [
  {
    beat: "desk",
    log: "00:40 · Front desk · Arrival",
    title: "Checked in from a scan.",
    sub: "The guest's ID fills the check-in, and the passport details on Form C.",
  },
  {
    beat: "door",
    log: "00:42 · Room 304 · The key card",
    title: "The room is theirs.",
    sub: "Their key card opens 304. Clavis already has the room as occupied, for housekeeping and for the bill.",
  },
  {
    beat: "rooms",
    log: "00:50 · Third floor · Housekeeping",
    title: "Every room, on one board.",
    sub: "Housekeeping marks rooms ready from their phones, on the same record the front desk reads.",
  },
  {
    beat: "request",
    log: "00:57 · Room 307 · A request",
    title: "Every request, to the right team.",
    sub: "Logged once and routed to housekeeping, maintenance or the kitchen. Next: guests ask on WhatsApp.",
  },
  {
    beat: "service",
    log: "01:00 · Room 302 · Room service",
    title: "Orders land on the folio.",
    sub: "Room service reaches the kitchen screen with the room number on it, and goes straight onto the guest's bill.",
  },
  {
    beat: "audit",
    log: "02:00 · The whole hotel · Night audit",
    title: "The night closes itself.",
    sub: "Room charges posted, the day closed, the morning's numbers ready before anyone asks.",
  },
];

export type CueName = "scan" | "chime" | "latch" | "whoosh" | "rise" | "ping" | "clink" | "tick" | "swell";

/** Where a beat's light leaves its source (morphAt's `prog` starting). */
const liftoff = (r: Range, delay = 0) => r[0] + delay + 0.17 * (r[1] - r[0]);

/** Moments that make a sound, crossed as the scroll moves forward. */
export const CUES: { at: number; cue: CueName }[] = [
  { at: BEATS.desk[0] + 0.03, cue: "scan" },
  { at: liftoff(BEATS.desk, DESK_DELAY), cue: "rise" },
  { at: UP.dissolve[0] + 0.004, cue: "whoosh" },
  { at: DOOR_AT + 0.012, cue: "chime" },
  { at: DOOR_AT + 0.016, cue: "latch" },
  { at: BEATS.rooms[0] + 0.012, cue: "ping" },
  { at: liftoff(BEATS.rooms), cue: "rise" },
  { at: BEATS.request[0] + 0.008, cue: "ping" },
  { at: liftoff(BEATS.request), cue: "rise" },
  { at: BEATS.service[0] + 0.006, cue: "clink" },
  { at: liftoff(BEATS.service), cue: "rise" },
  { at: BEATS.audit[0] + 0.01, cue: "tick" },
  { at: liftoff(BEATS.audit), cue: "rise" },
  { at: DOWN.dawn[0] + 0.004, cue: "swell" },
  { at: FINALE.word[0], cue: "rise" },
];
