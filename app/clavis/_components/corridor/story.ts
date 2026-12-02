/**
 * ONE NIGHT AT CLAVIS HOTEL, as a story told by the scroll (progress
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
 * it. No WhatsApp on /clavis for now (the owner, 2026-11-19): requests and room service go through the desk.
 *
 * The hotel, its rooms and its guests are illustrative. The key cards and
 * locks are the hotel's own; the page never says Clavis cuts or opens them.
 */

export type Range = readonly [number, number];

/**
 * The night's beats in progress p. Inside 304 (2026-11-14) came in after the door; everything after it moved
 * later by its length, so the night now runs to END rather than 1 (each beat keeps its own length and timing).
 */
export const BEATS = {
  hero: [0, 0.055],
  desk: [0.055, 0.225],
  up: [0.225, 0.295], // the desk to 304, following the light
  door: [0.295, 0.365],
  room: [0.365, 0.445], // inside 304: the guest's way in, the welcome lights
  rooms: [0.445, 0.56], // the corridor between 304 and 307: passed, no longer rested at (GUIDE_STOP)
  request: [0.56, 0.675],
  service: [0.675, 0.79], // inside 302
  audit: [0.79, 0.89], // the back office, off the lobby: down to it through light (DOWN)
  down: [0.89, 0.95], // dawn in the office's window, then out into the lobby
  close: [0.95, 1.09],
} as const satisfies Record<string, Range>;
export const END = BEATS.close[1];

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

const A = BEATS.audit[0];
/**
 * Down to the back office, through light, between room service and the audit: the camera pushes into 302's
 * window, the shot changes inside the flare, and it comes out in the office, looking at its window.
 */
export const DOWN = {
  flare: [A - 0.012, A, A + 0.016],
  cut: A,
} as const;
const D = BEATS.down[0];
/** Dawn in the back office: its window turns from night to morning, like a time-lapse; then the camera goes out to the lobby. */
export const DAWN = { dawn: [D + 0.002, D + 0.034] } as const;
const O = BEATS.close[0];
/**
 * Out of the back office at first light, through light: the camera pushes into its window's sunrise, the shot changes
 * inside the flare, and it comes out of it inside the lobby's glass front, gliding on to the desk. (Walking out
 * through the office door and round the fins turned the camera 295° in one move; between places, light.)
 */
export const SUNRISE = { flare: [O - 0.012, O, O + 0.016], cut: O } as const;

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

/**
 * Where the night rests: the title, each beat with its screen landed and its words in, first light in the back
 * office's window, the morning as the wordmark is written, then the owner's brief. The scroll only chooses one of these, and the camera glides
 * there on its own clock (CorridorStage), so it is never left between two of them (the owner's "it should not
 * get stuck at the middle"). Each is checked against the beat's own timing: after `morphAt`'s `out`, before
 * its `exit`. 304's door is no longer one (2026-11-15): once "The room is theirs." went, it rested on a door with
 * nothing to read, and the owner asked for the room. The camera now goes from the desk to the door, waits while the
 * key card opens it, and walks on into 304, in one move.
 */
export const STOPS = [0, 0.192, 0.41, 0.643, 0.6665, 0.755, 0.86, 0.93, 1.07, 1.07] as const;
/**
 * 2026-11-19, the owner: 304 and the board were one story told twice, so they are one stop (304's), and the board's
 * stop went; the camera passes the board's beat on its way from 304 to 307. The request rests where the board did
 * (00:50), and at 00:57 Clavis Assistant guides the desk, in the same frame once the guest's chat has gone (this stop
 * changes only the words and the card, as the brief does).
 */
export const GUIDE_STOP = 4;
/** The last stop is the owner's brief: the camera stays on the monitor, the wordmark gives way, the words change. */
export const BRIEF_STOP = STOPS.length - 1;
/** The night's places: the stops' distinct moments (the morning and the owner's brief are one place). */
export const PLACES = [...new Set<number>(STOPS)];
/** Where progress x is, in places: 3.5 is halfway from the fourth place to the fifth. */
export function placeAt(x: number): number {
  for (let i = 0; i < PLACES.length - 1; i++) if (x < PLACES[i + 1]) return i + (x - PLACES[i]) / (PLACES[i + 1] - PLACES[i]);
  return PLACES.length - 1;
}

/** `end` ends a caption before its beat does (the request's, so the guide's words have the frame to themselves). */
export type Caption = { beat: BeatKey; log: string; title?: string; sub?: string; end?: number };

/**
 * The night's words (2026-11-15, the owner's storyline: front desk, housekeeping, room service, accounts, then "One
 * system. The whole hotel."). Every line is what the app does today (checked against its production branch the same
 * day): nothing reaches another screen "instantly" (the desk sees housekeeping's change when its board loads, and the
 * kitchen screen looks for orders every 10 s), and room service is ordered at the desk, never from a QR code in the room
 * (that is "next"). Room 304 no longer says the room is theirs, which every hotel system does: it shows housekeeping's work
 * that made it ready, and the board after it the whole floor.
 */
export const CAPTIONS: Caption[] = [
  {
    beat: "desk",
    log: "00:40 · Front desk · Arrival",
    title: "Scan the ID, hand over the key. Clavis does the typing.",
    sub: "One scan of the guest's ID fills the check-in, and the room shows occupied for every team. For a foreign guest, the passport scan also fills the details Form C needs.",
  },
  {
    beat: "room",
    log: "00:42 · Room 304 · Housekeeping",
    title: "Ready before they arrived.",
    sub: "Housekeeping cleaned 304, ticked its checklist and marked it ready from a phone, on the same board the desk reads. Every room accounted for, with no calls and no trips to the desk.",
  },
  {
    beat: "request",
    log: "00:50 · Room 307 · A request",
    title: "Any request, logged once.",
    sub: "Towels, a repair, a late checkout: 307 calls the desk, and the desk logs it once. It lands on the right team's board, housekeeping, maintenance or the desk, and nobody has to chase it.",
    end: 0.662,
  },
  {
    beat: "service",
    log: "01:00 · Room 302 · Room service",
    title: "One call, and the kitchen has the order in seconds.",
    sub: "302 calls down, and the desk puts the order in from the Rooms panel. It reaches the kitchen screen with the room number on it, and the charge goes on the guest's folio by itself.",
  },
  {
    beat: "audit",
    log: "02:00 · The whole hotel · Night audit",
    title: "From the first charge to the final ledger, the books keep themselves.",
    sub: "At 2 am the day closes on its own: charges posted, GST invoices and collections tracked, GSTR-1 and the Tally export ready.",
  },
  { beat: "down", log: "06:10 · Back office · First light" },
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
  { at: BEATS.request[0] + 0.008, cue: "ping" },
  { at: liftoff(BEATS.request), cue: "rise" },
  { at: BEATS.service[0] + 0.006, cue: "clink" },
  { at: liftoff(BEATS.service), cue: "rise" },
  { at: BEATS.audit[0] + 0.01, cue: "tick" },
  { at: liftoff(BEATS.audit), cue: "rise" },
  { at: DOWN.flare[0] + 0.002, cue: "whoosh" },
  { at: DAWN.dawn[0] + 0.004, cue: "swell" },
  { at: SUNRISE.flare[0] + 0.002, cue: "whoosh" },
  { at: FINALE.word[0], cue: "rise" },
];
