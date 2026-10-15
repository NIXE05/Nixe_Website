/**
 * Timing for the homepage cold open (components/intro/ColdOpen.tsx).
 *
 * The cold open is a film drawn on a canvas by a script inlined in the HTML,
 * so it starts during parse rather than at hydration. That script stamps the
 * film's own clock on `window.__nixeIntroT0` (document-timeline ms) when it
 * starts; everything here measures from it, so hero JS stays in step with the
 * film even when hydration lands late. A skip resolves every waiter at once.
 *
 *   0.0  ignition        1.5  ink + bloom at the X node
 *   0.2  the sheet       1.9  pull-back: the mark is the core of a system
 *   0.6  mark traced     2.9  dive into the X node, the screen floods navy
 */

/** When the dive starts and the aperture at the X node begins to open. */
export const APERTURE_MS = 2900;
/**
 * When the hero's own choreography starts: the dive has completed and the
 * screen is solid navy, so the hero's camera can start close on its core and
 * pull back out of the same darkness the film dove into.
 */
export const HANDOVER_MS = 3450;
/** When the overlay is gone (it fades from the handover) and scroll unlocks. */
export const DONE_MS = 3620;

/** Fired on window when the cold open is skipped. */
export const SKIP_EVENT = "nixe:intro-skip";
/**
 * Fired on window when the film draws its first frame and re-stamps
 * `__nixeIntroT0` (a worker can take a moment to spin up, and the film starts
 * when it is seen, not when it was asked for).
 */
export const CLOCK_EVENT = "nixe:intro-clock";

export function introPlaying(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.intro === "play";
}

/** Document-timeline ms at which the cold open began, or null if it is not running. */
export function introStart(): number | null {
  if (!introPlaying()) return null;
  const t0 = (window as unknown as { __nixeIntroT0?: number }).__nixeIntroT0;
  if (typeof t0 === "number") return t0;
  const start = document.querySelector(".cold-open")?.getAnimations?.()[0]?.startTime;
  return typeof start === "number" ? start : performance.now();
}

export function introRemainingMs(at: number = HANDOVER_MS): number {
  const start = introStart();
  if (start === null) return 0;
  return Math.max(0, start + at - performance.now());
}

export function skipIntro(): void {
  if (!introPlaying()) return;
  document.documentElement.dataset.intro = "skip";
  window.dispatchEvent(new Event(SKIP_EVENT));
}

/**
 * Calls `cb` once the hero should begin: immediately when there is no cold
 * open, at the handover when there is, or on skip, whichever comes first.
 */
export function whenIntroHandsOver(cb: () => void): () => void {
  let done = false;
  const fire = () => {
    if (done) return;
    done = true;
    cb();
  };
  let timer = window.setTimeout(fire, introRemainingMs());
  // The film's clock can be re-stamped once, when its first frame is drawn.
  const retime = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(fire, introRemainingMs());
  };
  window.addEventListener(SKIP_EVENT, fire, { once: true });
  window.addEventListener(CLOCK_EVENT, retime);
  return () => {
    done = true;
    window.clearTimeout(timer);
    window.removeEventListener(SKIP_EVENT, fire);
    window.removeEventListener(CLOCK_EVENT, retime);
  };
}
