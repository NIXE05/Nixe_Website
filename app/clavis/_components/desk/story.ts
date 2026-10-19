/**
 * THE NIGHT DESK, as a story told by the scroll (progress p ∈ [0, 1] of the
 * desk stage). Shared by the scene (DeskScene.ts) and the overlay
 * (DeskStage.tsx), so the camera, the objects, the captions and the sounds
 * never disagree.
 *
 * Every beat is an old front-desk habit and the Clavis screen that replaces
 * it, using facts the page states elsewhere: the dashboard, the housekeeping
 * board, WhatsApp requests becoming tickets, room-service orders on the folio,
 * the ID scan that fills Form C, and the night audit at 01:01 (the time the
 * app's own dashboard reports for its run). The hotel and its guests are
 * illustrative.
 */

export type Range = readonly [number, number];

export const BEATS = {
  hero: [0, 0.06],
  register: [0.06, 0.2],
  keys: [0.2, 0.33],
  bell: [0.33, 0.47],
  spike: [0.47, 0.6],
  copy: [0.6, 0.74],
  audit: [0.74, 0.88],
  close: [0.88, 1],
} as const satisfies Record<string, Range>;

export type BeatKey = keyof typeof BEATS;

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const seg = (p: number, r: Range) => clamp((p - r[0]) / (r[1] - r[0]));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Within an object's beat: the camera arrives, the object lifts into its screen, holds, and sinks back. */
export function liftAt(p: number, r: Range): { arrive: number; lift: number; reveal: number } {
  const [a, b] = r;
  const arrive = smooth(seg(p, [a - 0.01, a + 0.035]));
  const up = smooth(seg(p, [a + 0.03, a + 0.07]));
  const down = smooth(seg(p, [b - 0.035, b - 0.004]));
  return { arrive, lift: up * (1 - down), reveal: smooth(seg(p, [a + 0.045, a + 0.085])) };
}

export type Caption = { beat: BeatKey; old: string; title: string; sub: string };

export const CAPTIONS: Caption[] = [
  {
    beat: "register",
    old: "The guest register: everyone's handwriting, nobody's totals.",
    title: "The whole day. One glance.",
    sub: "Bookings, arrivals, departures and rooms to clean, on one live dashboard.",
  },
  {
    beat: "keys",
    old: "Keys on hooks. A missing key means occupied. Probably.",
    title: "Every room, live.",
    sub: "Dirty, cleaning, ready: one board the whole team works from.",
  },
  {
    beat: "bell",
    old: "Ring for service. Then wait.",
    title: "Ring once. Answered on WhatsApp.",
    sub: "Questions answered on the spot. Requests become tickets for the right team.",
  },
  {
    beat: "spike",
    old: "Kitchen chits on a spike, carried to the desk.",
    title: "Orders land on the folio.",
    sub: "Room service reaches the kitchen with the room number on it, and the bill.",
  },
  {
    beat: "copy",
    old: "Photocopy the passport. Fill Form C by hand. Tonight.",
    title: "One scan. Form C done.",
    sub: "The guest's ID fills the check-in form, and Form C with it.",
  },
  {
    beat: "audit",
    old: "01:00. Someone stays up to close the day.",
    title: "The night closes itself.",
    sub: "Night audit at 01:01: folios posted, the morning's numbers ready.",
  },
];

/** Moments that make a sound (and, for some, a timed animation), crossed as the scroll moves forward. */
export const CUES: { at: number; cue: "paper" | "keys" | "ding" | "scan" | "tick" | "stamp"; act?: "ring" | "sway" }[] = [
  { at: BEATS.register[0] + 0.035, cue: "paper" },
  { at: BEATS.keys[0] + 0.02, cue: "keys", act: "sway" },
  { at: BEATS.bell[0] + 0.022, cue: "ding", act: "ring" },
  { at: BEATS.spike[0] + 0.035, cue: "paper" },
  { at: BEATS.copy[0] + 0.045, cue: "scan" },
  { at: BEATS.audit[0] + 0.03, cue: "tick" },
  { at: BEATS.audit[0] + 0.075, cue: "paper" },
  { at: BEATS.audit[0] + 0.095, cue: "stamp" },
];
