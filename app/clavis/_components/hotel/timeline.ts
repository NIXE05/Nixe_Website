/**
 * One day at an illustrative hotel. Two clocks drive it:
 *
 *   INTRO  (time, INTRO_MS): plays by itself on arrival, like a film's
 *          opening. The hotel is drafted in amber, inked, lit by the dawn,
 *          and its rooms come online; then "Clavis." lands.
 *   SCROLL (progress p ∈ [0, 1] of the hotel stage): the day, Room 304's,
 *          from the morning board to the 01:01 night audit.
 *
 * Shared by the scene (HotelScene.ts) and the overlay (HotelStage.tsx), so
 * the building, the clock, the captions and the callouts never disagree.
 *
 * Every beat is a Clavis feature the page states elsewhere: housekeeping by
 * room status, check-in by ID scan with Form C, a WhatsApp request that
 * becomes a ticket, a room-QR dinner order on the folio, and the night audit
 * at 01:01 (the time the app's own dashboard reports for its run). The hotel
 * and every number in it are illustrative.
 */

export type Range = readonly [number, number];

/** The opening, in ms from its first frame. */
export const INTRO_MS = 6400;
/** Where the overlay's title lands in the opening (ms), and when the bars open. */
export const INTRO_TITLE_MS = 5000;

export const BEATS = {
  title: [0, 0.05],
  wave: [0.07, 0.22],
  checkin: [0.22, 0.38],
  ticket: [0.38, 0.54],
  dinner: [0.54, 0.7],
  audit: [0.7, 0.86],
  close: [0.86, 1],
} as const satisfies Record<string, Range>;

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const seg = (p: number, r: Range) => clamp((p - r[0]) / (r[1] - r[0]));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Minutes since midnight of the day shown (past 24:00 is the small hours). */
const CLOCK: readonly [number, number][] = [
  [0, 6 * 60 + 45],
  [0.07, 7 * 60],
  [0.22, 11 * 60],
  [0.38, 13 * 60],
  [0.54, 20 * 60],
  [0.7, 24 * 60 + 20],
  [0.78, 25 * 60 + 1],
  [1, 25 * 60 + 1],
];

export function minutesAt(p: number): number {
  for (let i = 1; i < CLOCK.length; i++) {
    const [p1, m1] = CLOCK[i];
    const [p0, m0] = CLOCK[i - 1];
    if (p <= p1) return lerp(m0, m1, smooth(clamp((p - p0) / (p1 - p0))));
  }
  return CLOCK[CLOCK.length - 1][1];
}

export function clockAt(p: number): string {
  const m = Math.round(minutesAt(p)) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Daylight through the scrolled day, 0 (night) … 1 (noon): morning at the top, dusk at dinner. */
export function daylight(p: number): number {
  const up = lerp(0.8, 1, smooth(seg(p, [0, 0.1])));
  const down = smooth(seg(p, [0.54, 0.72]));
  return up * (1 - down);
}

/* ── Rooms ─────────────────────────────────────────────────────────────── */

export type Status = "occupied" | "dirty" | "cleaning" | "clean";

export const FLOORS = 3;
export const PER_FLOOR = 8;
export const GUEST_ROOM = "304";

/** The morning's board: who is in, which rooms still need doing. */
const START: Status[][] = [
  ["occupied", "dirty", "dirty", "occupied", "clean", "dirty", "occupied", "dirty"],
  ["dirty", "occupied", "dirty", "dirty", "occupied", "clean", "dirty", "occupied"],
  ["dirty", "clean", "occupied", "dirty", "dirty", "occupied", "dirty", "clean"],
];

export const roomKey = (floor: number, i: number) => `${floor + 1}0${i + 1}`;

/** Housekeeping's order through the dirty rooms: top floor first, as a team would. */
const WAVE: string[] = [];
for (let f = FLOORS - 1; f >= 0; f--) for (let i = 0; i < PER_FLOOR; i++) if (START[f][i] === "dirty") WAVE.push(roomKey(f, i));

export function statusAt(floor: number, i: number, p: number): Status {
  const key = roomKey(floor, i);
  if (key === GUEST_ROOM && p >= BEATS.checkin[0] + 0.035) return "occupied";
  const s = START[floor][i];
  if (s !== "dirty") return s;
  const k = WAVE.indexOf(key);
  const t0 = BEATS.wave[0] + (k / WAVE.length) * (BEATS.wave[1] - BEATS.wave[0]) * 0.8;
  if (p < t0) return "dirty";
  if (p < t0 + 0.02) return "cleaning";
  return "clean";
}

/** How lit an occupied room's window is: on at dusk, off as the audit closes each floor. */
export function windowGlow(floor: number, p: number): number {
  const on = smooth(seg(p, [0.52, 0.62]));
  const offAt = BEATS.audit[0] + 0.02 + (FLOORS - 1 - floor) * 0.025;
  const off = smooth(seg(p, [offAt, offAt + 0.03]));
  return on * (1 - off);
}
