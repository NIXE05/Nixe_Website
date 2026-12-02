/**
 * The moves of the model's walkthrough, played with the Web Animations API on
 * transform and opacity only, so each runs on the compositor and nothing is
 * laid out or repainted per frame. (The walk at eye level is film: its moves
 * are clips, model/walkPlayer.ts, joined to these by a fade.) Every move runs on its own clock to its
 * end: scroll never scrubs one, so the camera can never be left halfway (the
 * owner's "it should not get stuck at the middle"). A new target only hurries
 * the running move (playbackRate).
 *
 * Each move ends by committing its last frame to the elements' style and
 * cancelling itself, so the page shows what was last played, whatever runs
 * next.
 */
import { between, carry, css, type Cam } from "./model/camera";

export type Layers = {
  /** The model seen from outside, with the open floor seated in it. The camera's zoom is its transform. */
  ext: HTMLElement;
  /** Inside `ext`: everything above the floor being entered. It lifts off. */
  extTop: HTMLElement;
  /** The model at dawn, over the night one, and the morning's ground. */
  dawnExt: HTMLElement;
  dawnBg: HTMLElement;
};

/**
 * "Hidden" is a thousandth, never 0: a browser skips painting a layer at
 * opacity 0, then paints it in the middle of the move that reveals it (a
 * 45 ms frame in WebKit, measured). At 0.001 every layer is painted once, at
 * load, and a move only changes its opacity.
 */
export const HIDE = 0.001;
/**
 * And the model outside is never quite opaque. It has layers of its own inside it (the lid), and WebKit draws
 * such a group differently at exactly 1 than just under it: crossing that line in the middle of a dive cost a
 * 40–50 ms frame each way (measured). At 0.999 it is drawn one way throughout.
 */
export const SHOW = 0.999;

export const DIVE_MS = 2800;
export const GLIDE_MS = 1400;
export const SWAP_MS = 900;
export const DAWN_MS = 2400;
/** A cut through light: up into it, and back down out of it. */
export const FLASH_UP_MS = 300;
export const FLASH_DOWN_MS = 520;
export const FLASH = 0.94;
/** How much quicker a move runs once the visitor is already asking for the next place. */
export const HURRY = 1.75;

const EASE_IN = "cubic-bezier(0.7, 0, 0.84, 0)";
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_IO = "cubic-bezier(0.65, 0, 0.35, 1)";
/** Keeps its speed late and lands in a breath: a zoom that a clip of the walk carries on from, with no long slowing between the two. */
const EASE_FLOW = "cubic-bezier(0.6, 0, 0.7, 1)";

function animate(el: Element | null, frames: Keyframe[], duration: number, reverse = false, easing = "linear"): Animation | null {
  if (!el) return null;
  const a = el.animate(frames, { duration, easing, fill: "both", direction: reverse ? "reverse" : "normal" });
  // Keep the last frame as the element's own style, then let go of the animation.
  a.finished
    .then(() => {
      try {
        a.commitStyles();
      } catch {
        /* the element left the page */
      }
      a.cancel();
    })
    .catch(() => {});
  return a;
}

const all = (list: (Animation | null | false)[]) => list.filter((a): a is Animation => !!a);
const STILL: Cam = { x: 0, y: 0, s: 1 };
const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const STEPS = 10;

/**
 * Into a floor, as one zoom. The floors above lift off like the lid of a
 * model; underneath is the open floor, seated in the tower (`seat`), and the
 * camera goes on in to where the moment is (`to`). The floor's own layer,
 * drawn large, rides exactly on the small one in the tower and takes over
 * from it on the way, so no cut shows. `reverse` is the way back out.
 *
 * `lid: false` leaves the lifted floors where they are (out to the morning,
 * where the model at dawn comes up whole over this one). `dawn: true` has the
 * model at dawn ride the same zoom, for a dive that overlaps the dawn: then
 * there is one tower on screen, not two. (Only then: every layer a move
 * starts costs WebKit a few milliseconds of its first frame.) `flow`: the
 * zoom lands late, without a long slowing at the open floor, because a clip
 * of the walk carries the camera on from there (and, on the way out, brings
 * it there).
 */
export function dive(l: Layers, cut: HTMLElement, seat: Cam, to: Cam, o: { reverse?: boolean; lid?: boolean; dawn?: boolean; flow?: boolean } = {}): Animation[] {
  const { reverse = false, lid = true, dawn: withDawn = false, flow = false } = o;
  const ease = flow ? EASE_FLOW : EASE_IO;
  const end = carry(seat, to);
  // Equal steps of zoom rather than of scale: the picture grows at a steady rate all the way in.
  const frames = (cam: (u: number) => Cam, opacity?: (t: number) => number): Keyframe[] =>
    Array.from({ length: STEPS + 1 }, (_, j) => {
      const t = j / STEPS;
      const u = Math.abs(end.s - 1) < 1e-3 ? t : (end.s ** t - 1) / (end.s - 1);
      return { offset: t, transform: css(cam(u)), ...(opacity ? { opacity: opacity(t) } : {}) };
    });
  const outside = (u: number) => between(STILL, end, u);
  return all([
    animate(l.ext, frames(outside, (t) => SHOW - (SHOW - HIDE) * ramp(t, 0.5, 0.8)), DIVE_MS, reverse, ease),
    withDawn && animate(l.dawnExt, frames(outside), DIVE_MS, reverse, ease),
    animate(cut, frames((u) => between(seat, to, u), (t) => HIDE + (1 - HIDE) * ramp(t, 0.3, 0.6)), DIVE_MS, reverse, ease),
    lid &&
      animate(
        l.extTop,
        [
          { transform: "translateY(0)", opacity: 1, offset: 0, easing: EASE_IN },
          { transform: "translateY(-64%)", opacity: HIDE, offset: 0.46 },
          { transform: "translateY(-64%)", opacity: HIDE, offset: 1 },
        ],
        DIVE_MS,
        reverse,
      ),
  ]);
}

/**
 * Once the camera is inside, the model outside is unseen but still zoomed several times over, which is a
 * very large layer for a browser to keep drawn (the first scroll after a dive paid for it with a 50 ms frame,
 * measured). Unseen, it goes back to its own size; the way out sets its zoom again.
 */
export function park(l: Layers): void {
  l.ext.style.transform = "";
  l.dawnExt.style.transform = "";
}

/** Put the lifted floors back, unseen (the model at dawn is over them). */
export function closeLid(l: Layers): void {
  l.extTop.style.transform = "";
  l.extTop.style.opacity = "";
}

/** Across the open floor from one moment to the next: one smooth camera move. */
export function glide(cut: HTMLElement, from: Cam, to: Cam): Animation[] {
  return all([animate(cut, [{ transform: css(from) }, { transform: css(to) }], GLIDE_MS, false, EASE_IO)]);
}

/**
 * Between floors: the open floor sinks away as the next rises into place at its camera; both are already drawn.
 * `same`: one floor drawn twice (as at 00:40, and after the check-in), so both glide as one while `b` dissolves
 * in. `b` comes up fully before `a` goes, whichever is on top, so the model never dims mid-way.
 */
export function crossfade(a: HTMLElement, b: HTMLElement, camA: Cam, camB: Cam, same = false): Animation[] {
  if (same)
    return all([
      ...glide(a, camA, camB),
      ...glide(b, camA, camB),
      animate(b, [{ opacity: HIDE, easing: EASE_IO }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], GLIDE_MS),
      animate(a, [{ opacity: 1 }, { opacity: 1, offset: 0.5, easing: EASE_IO }, { opacity: HIDE }], GLIDE_MS),
    ]);
  return all([
    animate(a, [{ transform: css(camA), opacity: 1, easing: EASE_IN }, { transform: `translateY(5%) ${css(camA)}`, opacity: HIDE }], SWAP_MS),
    animate(b, [{ transform: `translateY(-5%) ${css(camB)}`, opacity: HIDE, easing: EASE_OUT }, { transform: css(camB), opacity: 1 }], SWAP_MS),
  ]);
}

/**
 * Night to morning on the model: the model at dawn and the morning's ground come up over the night ones.
 * With a dive out (`ms`, `by`), they are up by that part of it, before the camera is back outside.
 */
export function dawn(l: Layers, ms = DAWN_MS, by = 1): Animation[] {
  // On its own the dawn comes up over the model at rest: whatever zoom a dive last left this layer at goes.
  if (by === 1) l.dawnExt.style.transform = "";
  const frames: Keyframe[] = [{ opacity: HIDE, offset: 0, easing: EASE_IO }, { opacity: SHOW, offset: by }, ...(by < 1 ? [{ opacity: SHOW, offset: 1 }] : [])];
  return all([animate(l.dawnExt, frames, ms), animate(l.dawnBg, frames, ms)]);
}

/** Morning back to night. With a dive in, it is done by `by`, before the floors have lifted far. */
export function dusk(l: Layers, ms = DAWN_MS, by = 1): Animation[] {
  const frames: Keyframe[] = [{ opacity: SHOW, offset: 0, easing: EASE_IO }, { opacity: HIDE, offset: by }, ...(by < 1 ? [{ opacity: HIDE, offset: 1 }] : [])];
  return all([animate(l.dawnExt, frames, ms), animate(l.dawnBg, frames, ms)]);
}

/** One layer's opacity from one value to another: a clip's handover to a still, the light a cut goes through. */
export function fade(el: HTMLElement, from: number, to: number, ms: number): Animation[] {
  return all([animate(el, [{ opacity: from }, { opacity: to }], ms, false, EASE_IO)]);
}

/** Quicken a running move when the visitor is already asking for the next place. */
export function hurry(list: Animation[], rate = HURRY): void {
  for (const a of list) if (a.playState !== "finished" && a.playState !== "idle") a.updatePlaybackRate(rate);
}

/** Wait for a set of animations; a cancelled one counts as done. */
export function settled(list: Animation[]): Promise<void> {
  return Promise.all(list.map((a) => a.finished.catch(() => undefined))).then(() => undefined);
}
