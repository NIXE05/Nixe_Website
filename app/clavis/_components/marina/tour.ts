/**
 * The director: which place the stage shows next, and by which moves. Pure, so
 * the never-stuck rules can be tested without a browser.
 *
 * The rules (spec §5.7):
 *   - Scroll only chooses a target chapter, with hysteresis, so a page resting
 *     near a boundary never flips back and forth.
 *   - Every move runs to its end on its own clock. A new target during a move
 *     hurries it and queues ONLY the latest target, so a fling never plays a
 *     chain of moves: at most the running one and one more.
 *   - A place is outside at night (the hub), outside at dawn (morning), or
 *     inside, on an open floor of the model. The pair of zones decides the moves.
 */

import type { ClipId, StopId } from "./model/walk.ts";

export type ChapterId = "hub" | "desk" | "room" | "request" | "close" | "morning";
export const CHAPTERS: readonly ChapterId[] = ["hub", "desk", "room", "request", "close", "morning"];

/** A chapter, or a detour into one floor's board from the tower. */
export type Place = ChapterId | `floor:${number}`;
export type MoveKind = "dive" | "diveOut" | "cut" | "dawn" | "undawn";
export type Run = { kinds: MoveKind[]; index: number; from: Place; to: Place };
export type Director = { at: Place; run: Run | null; queued: Place | null; hurried: boolean };
export type Effect =
  | { type: "none" }
  | { type: "start"; kind: MoveKind; from: Place; to: Place }
  | { type: "hurry" }
  | { type: "arrived"; at: Place };

/**
 * The chapter under the scroll. `progress` is 0..1 across the track; chapter k
 * rests at k / (count - 1). The current chapter only gives way once the
 * position is past the halfway point by `h` of a step.
 */
export function targetIndex(progress: number, current: number, count = CHAPTERS.length, h = 0.1): number {
  const last = count - 1;
  const pos = Math.min(1, Math.max(0, progress)) * last;
  const cur = Math.min(last, Math.max(0, current));
  if (Math.abs(pos - cur) < 0.5 + h) return cur;
  return Math.min(last, Math.max(0, Math.round(pos)));
}

export function zone(p: Place): "night" | "dawn" | "inside" {
  if (p === "hub") return "night";
  if (p === "morning") return "dawn";
  return "inside";
}

export function plan(from: Place, to: Place): MoveKind[] {
  if (from === to) return [];
  const a = zone(from);
  const b = zone(to);
  if (a === "inside" && b === "inside") return ["cut"];
  if (a === "night" && b === "inside") return ["dive"];
  if (a === "inside" && b === "night") return ["diveOut"];
  if (a === "night" && b === "dawn") return ["dawn"];
  if (a === "dawn" && b === "night") return ["undawn"];
  if (a === "inside" && b === "dawn") return ["diveOut", "dawn"];
  return ["undawn", "dive"]; // dawn → inside
}

/**
 * The floor a place is on (0 = the ground floor), which a dive opens; -1 when there is none.
 * `story` is the floor the night happens on: the arrival's room and the request are there.
 */
export function diveFloor(p: Place, story = 3): number {
  if (p === "desk" || p === "close") return 0;
  if (p === "room" || p === "request") return story;
  if (p.startsWith("floor:")) return Number(p.slice(6));
  return -1;
}

export function start(): Director {
  return { at: "hub", run: null, queued: null, hurried: false };
}

function begin(d: Director, to: Place): [Director, Effect] {
  const kinds = plan(d.at, to);
  if (!kinds.length) return [d, { type: "none" }];
  return [
    { ...d, run: { kinds, index: 0, from: d.at, to }, queued: null },
    { type: "start", kind: kinds[0], from: d.at, to },
  ];
}

export function request(d: Director, to: Place): [Director, Effect] {
  if (d.run) {
    if (to === d.run.to && d.queued === null) return [d, { type: "none" }];
    // Only the latest wish waits; asking to end where the run ends clears it.
    const queued = to === d.run.to ? null : to;
    return [{ ...d, queued, hurried: true }, { type: "hurry" }];
  }
  if (to === d.at) return [d, { type: "none" }];
  return begin(d, to);
}

/** The running move finished: start its next step, or arrive and take up the queued target. */
export function done(d: Director): [Director, Effect[]] {
  const run = d.run;
  if (!run) return [d, []];
  const next = run.index + 1;
  if (next < run.kinds.length) {
    return [
      { ...d, run: { ...run, index: next } },
      [{ type: "start", kind: run.kinds[next], from: run.from, to: run.to }],
    ];
  }
  const arrived: Director = { at: run.to, run: null, queued: null, hurried: false };
  const effects: Effect[] = [{ type: "arrived", at: run.to }];
  if (d.queued && d.queued !== run.to) {
    const [after, e] = begin(arrived, d.queued);
    if (e.type === "start") effects.push(e);
    return [after, effects];
  }
  return [arrived, effects];
}

/* ── The walk: which clip makes a move ── */

/** The night's places inside the hotel, in the order the walk passes them at eye level. */
export const STOPS: readonly StopId[] = ["desk", "room", "request", "close"];
export const isStop = (p: Place): p is StopId => (STOPS as readonly string[]).includes(p);
/** A clip of the walk, played as filmed or backwards. */
export type WalkClip = { id: ClipId; reverse: boolean };

const BETWEEN: readonly ClipId[] = ["up", "along", "down"];
/** The clip that takes the camera from one place to the next along the walk, either way; null if they are not neighbours. */
export function walkClip(from: Place, to: Place): WalkClip | null {
  const i = STOPS.indexOf(from as StopId);
  const j = STOPS.indexOf(to as StopId);
  if (i < 0 || j < 0 || Math.abs(i - j) !== 1) return null;
  return j > i ? { id: BETWEEN[i], reverse: false } : { id: BETWEEN[j], reverse: true };
}

/**
 * The clip between the open ground floor's picture and a place on that floor:
 * down to it (`inward`) or back up from it. Only the front desk and the back
 * office have one; the guest floor's places are reached through light.
 */
export function openClip(p: Place, inward: boolean): WalkClip | null {
  if (p === "desk") return { id: "enter", reverse: !inward };
  if (p === "close") return { id: "leave", reverse: inward };
  return null;
}

/**
 * The clips that leave a place: the way on, and the way back. The way on is fetched as soon as the camera rests
 * there; the way back only for a visitor who stays a while or has gone back before, so nobody is sent film for
 * moves they will not make.
 */
export function nextClips(at: Place): [onward: WalkClip | null, back: WalkClip | null] {
  if (at === "morning") return [null, openClip("close", true)];
  if (!isStop(at)) return [openClip("desk", true), null];
  const i = STOPS.indexOf(at);
  return [i < STOPS.length - 1 ? walkClip(at, STOPS[i + 1]) : openClip(at, false), i > 0 ? walkClip(at, STOPS[i - 1]) : openClip(at, false)];
}
