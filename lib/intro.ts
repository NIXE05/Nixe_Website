import { MARK_H, MARK_W, X_NODE } from "@/lib/mark";

/**
 * Timing for the homepage cold open (components/intro/ColdOpen.tsx).
 *
 * The cold open is a film drawn on a canvas by a script inlined in the HTML,
 * so it starts during parse rather than at hydration. That script stamps the
 * film's own clock on `window.__nixeIntroT0` (document-timeline ms) when it
 * starts; everything here measures from it, so hero JS stays in step with the
 * film even when hydration lands late. A skip resolves every waiter at once.
 *
 * The film is an ~8 s trailer (components/intro/film.ts has every beat):
 *
 *   0.0  letterbox closes, the leader ticks   4.2  pull-back: 01 SECURITY,
 *   0.4  ignition, a crosshair blooms              02 INTELLIGENCE, 03 PRODUCT
 *   1.1  the slate: the sheet's title block        draw outward and land
 *   2.0  the mark drafted, slow pens          5.8  held breath on the system
 *   3.4  ink, a bloom at the X node           6.6  push back in, the bars open
 *                                             7.3  APERTURE: the X opens onto the live page
 *                                             7.7  HANDOVER: the camera has punched through it
 *
 * The 3D hero loads and draws its first frame underneath while the film
 * plays; only its entrance waits for the handover.
 */

/**
 * The aperture: the camera has brought the mark to `introXFrame` and the X's
 * ink turns into a window onto the page underneath. From here the hero is
 * visible through the X, so its first frame (its core, at `introXFrame`)
 * should be drawn by now. It holds still until HANDOVER_MS.
 */
export const APERTURE_MS = 7280;
/**
 * When the hero's own choreography starts: the camera has punched through
 * the X node and the window covers the screen, so the film is fully
 * transparent and the hero's camera can pull back from its core.
 */
export const HANDOVER_MS = 7680;
/** When the overlay is gone (it fades from the handover) and scroll unlocks. */
export const DONE_MS = 7800;

/** Fired on window when the cold open is skipped. */
export const SKIP_EVENT = "nixe:intro-skip";
/**
 * Fired on window when the film draws its first frame and re-stamps
 * `__nixeIntroT0` (a worker can take a moment to spin up, and the film starts
 * when it is seen, not when it was asked for).
 */
export const CLOCK_EVENT = "nixe:intro-clock";

/** The aperture's framing: the mark centred at min(64vw, 900px) wide. */
export const INTRO_X_VW = 0.64;
export const INTRO_X_MAX = 900;

/**
 * Where the film's X is at the aperture, in the coordinates of a full-viewport
 * stage `w` × `h` (`vw` is the window's width, scrollbar included, which is
 * what 64vw measures). The X node is at (x, y) and the X's cap height is `ch`
 * px. A hero that puts its own X here, square on, at this cap height, is seen
 * exactly through the film's X when it opens: a match cut from the drawing to
 * the system.
 */
export function introXFrame(w: number, h: number, vw: number = w): { x: number; y: number; ch: number; cw: number } {
  const cw = Math.min(INTRO_X_VW * vw, INTRO_X_MAX);
  return { x: w / 2 - cw / 2 + (cw * X_NODE.x) / MARK_W, y: h / 2, ch: (cw * MARK_H) / MARK_W, cw };
}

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
