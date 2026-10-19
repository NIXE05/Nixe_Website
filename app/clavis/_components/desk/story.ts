/**
 * THE NIGHT DESK, as a story told by the scroll (progress p ∈ [0, 1] of the
 * desk stage). Shared by the scene (DeskScene.ts) and the overlay
 * (DeskStage.tsx), so the camera, the objects, the captions and the sounds
 * never disagree.
 *
 * The hotel already has a PMS: Clavis's competition is the software on the
 * desk, not paper (the owner's call, 2026-10-19). So the story opens on the
 * old PMS terminal, and every beat after it is something that software still
 * leaves the team doing by hand, then the Clavis screen that does it: the
 * dashboard, the housekeeping board, requests routed to the right team,
 * room-service orders on the folio, the ID scan that fills Form C, and the
 * night audit at 01:01 (the time the app's own dashboard reports for its run).
 *
 * The page names no competitor, and claims only what the app does today.
 * WhatsApp guest messaging is being built and is called "next". The hotel,
 * its guests and the old PMS ("Front Office 7.2") are illustrative.
 */

export type Range = readonly [number, number];

export const BEATS = {
  hero: [0, 0.06],
  pms: [0.06, 0.19],
  keys: [0.19, 0.31],
  bell: [0.31, 0.43],
  spike: [0.43, 0.55],
  copy: [0.55, 0.67],
  audit: [0.67, 0.8],
  close: [0.8, 1],
} as const satisfies Record<string, Range>;

export type BeatKey = keyof typeof BEATS;

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const seg = (p: number, r: Range) => clamp((p - r[0]) / (r[1] - r[0]));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Within an object's beat: the ink lifts off it as light (`prog`, the
 * particles' own clock), the Clavis screen resolves over the light once it has
 * landed (`screen`), the light fades (`out`), and at the end of the beat the
 * screen leaves (`exit`). The object stays on the desk, wiped clean.
 */
export function morphAt(p: number, r: Range): { prog: number; screen: number; out: number; exit: number } {
  const [a, b] = r;
  return {
    prog: seg(p, [a + 0.022, a + 0.075]),
    screen: smooth(seg(p, [a + 0.066, a + 0.08])),
    out: smooth(seg(p, [a + 0.076, a + 0.09])),
    exit: smooth(seg(p, [b - 0.03, b - 0.01])),
  };
}

/** The night audit's stamp comes down here (and the impression stays from here on). */
export const STAMP_AT = BEATS.audit[0] + 0.095;

export type Caption = { beat: BeatKey; old: string; title: string; sub: string };

export const CAPTIONS: Caption[] = [
  {
    beat: "pms",
    old: "Your PMS: a decade of menus, and a binder to learn them.",
    title: "The whole day. One glance.",
    sub: "Bookings, arrivals, departures and rooms to clean on one live floor map, in plain English. Built to need no manual.",
  },
  {
    beat: "keys",
    old: "Housekeeping phones the desk. The desk updates the PMS. Eventually.",
    title: "Every room, live.",
    sub: "Housekeeping marks rooms dirty, cleaning and ready from their phones. The desk sees it as it happens.",
  },
  {
    beat: "bell",
    old: "Guests message the manager's own WhatsApp. At 2 a.m.",
    title: "Every request, to the right team.",
    sub: "Logged once and routed to housekeeping, maintenance or the kitchen. Next: guests ask on WhatsApp and get an answer on the spot.",
  },
  {
    beat: "spike",
    old: "Kitchen chits, walked to the desk and keyed in again.",
    title: "Orders land on the folio.",
    sub: "Room service reaches the kitchen screen with the room number on it, and goes straight onto the guest's bill.",
  },
  {
    beat: "copy",
    old: "The PMS has a guest form. Someone still types the passport in. Then Form C.",
    title: "One scan. Form C done.",
    sub: "The guest's ID fills the check-in, and the Form C record with it.",
  },
  {
    beat: "audit",
    old: "01:00. Someone stays up to run the night audit.",
    title: "The night closes itself.",
    sub: "Night audit at 01:01: the room charges posted, the day closed, the morning's numbers ready.",
  },
];

export type CueName = "paper" | "keys" | "ding" | "scan" | "tick" | "stamp" | "rise";

/** Moments that make a sound (and, for some, a timed animation), crossed as the scroll moves forward. */
export const CUES: { at: number; cue: CueName; act?: "ring" | "sway" | "slam" }[] = [
  { at: BEATS.pms[0] + 0.026, cue: "rise" },
  { at: BEATS.keys[0] + 0.012, cue: "keys", act: "sway" },
  { at: BEATS.bell[0] + 0.016, cue: "ding", act: "ring" },
  { at: BEATS.spike[0] + 0.026, cue: "rise" },
  { at: BEATS.copy[0] + 0.014, cue: "scan" },
  { at: BEATS.copy[0] + 0.03, cue: "rise" },
  { at: BEATS.audit[0] + 0.03, cue: "tick" },
  { at: BEATS.audit[0] + 0.075, cue: "paper" },
  { at: STAMP_AT, cue: "stamp", act: "slam" },
  { at: BEATS.close[0] + 0.088, cue: "rise" },
];
