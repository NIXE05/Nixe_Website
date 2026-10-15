/**
 * Timing for the homepage cold open (components/intro/ColdOpen.tsx).
 *
 * The cold open runs in CSS from first paint. Anything in the hero that
 * should begin when the aperture opens asks `introRemainingMs()` how long
 * that is from now. The clock is the overlay's own CSS animation, read
 * through the Web Animations API, so JS and CSS agree even when hydration
 * lands late. A skip resolves every waiter at once.
 */

/** When the aperture opens and the hero starts to come into focus. */
export const APERTURE_MS = 1850;
/**
 * When the hero's own choreography starts. Later than the aperture on
 * purpose: the mark is still flying across the headline's spot until about
 * here, and a headline plotting underneath a flying logo reads as a collision.
 */
export const HANDOVER_MS = 2300;
/** When the overlay is gone and the nav mark has taken over. */
export const DONE_MS = 3050;

const SKIP_EVENT = "nixe:intro-skip";

export function introPlaying(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.intro === "play";
}

/** Document-timeline ms at which the cold open began, or null if it is not running. */
export function introStart(): number | null {
  if (!introPlaying()) return null;
  const el = document.querySelector(".cold-open");
  const start = el?.getAnimations?.()[0]?.startTime;
  if (typeof start === "number") return start;
  const t0 = (window as unknown as { __nixeIntroT0?: number }).__nixeIntroT0;
  return typeof t0 === "number" ? t0 : performance.now();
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
  const ms = introRemainingMs();
  const timer = window.setTimeout(fire, ms);
  window.addEventListener(SKIP_EVENT, fire, { once: true });
  return () => {
    done = true;
    window.clearTimeout(timer);
    window.removeEventListener(SKIP_EVENT, fire);
  };
}
