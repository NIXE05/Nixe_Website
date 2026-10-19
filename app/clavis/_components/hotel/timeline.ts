/**
 * One day at an illustrative hotel, as a function of the hotel stage's scroll
 * progress p ∈ [0, 1]. Shared by the 3D scene (HotelScene.ts) and the overlay
 * (HotelStage.tsx), so the building, the clock, the captions and the callouts
 * can never disagree about what time it is.
 *
 * Every beat is a Clavis feature the page states elsewhere: housekeeping by
 * room status, check-in by ID scan with Form C, a WhatsApp request that becomes
 * a ticket, a room-QR dinner order on the folio, and the night audit at 01:01
 * (the time the app's own dashboard reports for its run). Room 304 is one
 * guest's day; the hotel and every number in it are illustrative.
 */

export type Range = readonly [number, number];

export const BEATS = {
  title: [0, 0.06],
  draw: [0.02, 0.15],
  ink: [0.12, 0.26],
  wave: [0.27, 0.39],
  checkin: [0.39, 0.51],
  ticket: [0.51, 0.63],
  dinner: [0.63, 0.75],
  audit: [0.75, 0.88],
  close: [0.88, 1],
} as const satisfies Record<string, Range>;

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const seg = (p: number, r: Range) => clamp((p - r[0]) / (r[1] - r[0]));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Minutes since midnight of the day shown, at progress p (past 24:00 is the small hours). */
const CLOCK: readonly [number, number][] = [
  [0.2, 6 * 60 + 30],
  [0.27, 7 * 60],
  [0.39, 11 * 60],
  [0.51, 13 * 60],
  [0.63, 20 * 60],
  [0.75, 24 * 60 + 20],
  [0.83, 25 * 60 + 1],
  [1, 25 * 60 + 1],
];

export function minutesAt(p: number): number {
  if (p <= CLOCK[0][0]) return CLOCK[0][1];
  for (let i = 1; i < CLOCK.length; i++) {
    const [p1, m1] = CLOCK[i];
    const [p0, m0] = CLOCK[i - 1];
    if (p <= p1) return lerp(m0, m1, smooth((p - p0) / (p1 - p0)));
  }
  return CLOCK[CLOCK.length - 1][1];
}

export function clockAt(p: number): string {
  const m = Math.round(minutesAt(p)) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Daylight, 0 (night) … 1 (noon): the sun comes up with the ink and sets at dinner. */
export function daylight(p: number): number {
  const up = smooth(seg(p, [0.12, 0.3]));
  const down = smooth(seg(p, [0.63, 0.8]));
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
  if (p < t0 + 0.022) return "cleaning";
  return "clean";
}

/** How lit an occupied room's window is: on at dusk, off as the audit closes each floor. */
export function windowGlow(floor: number, p: number): number {
  const on = smooth(seg(p, [0.62, 0.72]));
  const offAt = BEATS.audit[0] + 0.02 + (FLOORS - 1 - floor) * 0.025;
  const off = smooth(seg(p, [offAt, offAt + 0.03]));
  return on * (1 - off);
}
