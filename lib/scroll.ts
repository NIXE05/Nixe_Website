"use client";

import type Lenis from "lenis";

/**
 * The one lenis instance, published by <SmoothScroll/> so anything that needs
 * to move the page programmatically (footer "back to top", the Services rail,
 * keyboard jumps) goes through it. Calling `window.scrollTo({behavior:
 * "smooth"})` while lenis is driving produces two competing animations that
 * stutter; when lenis is off (reduced motion) the helpers fall back to native.
 */
let instance: Lenis | null = null;

export function registerLenis(lenis: Lenis | null): void {
  instance = lenis;
}

export function scrollToY(y: number, opts: { immediate?: boolean; duration?: number } = {}): void {
  if (typeof window === "undefined") return;
  if (instance) {
    instance.scrollTo(y, { immediate: opts.immediate, duration: opts.duration });
    return;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: y, behavior: reduced || opts.immediate ? "auto" : "smooth" });
}

export function scrollToTop(): void {
  scrollToY(0, { duration: 1.4 });
}

/**
 * Freeze the page behind an overlay (the mobile menu, the lightbox). lenis has
 * to be told, not just the body, or wheel events keep driving its virtual
 * position while the body is "hidden" and the page jumps on release.
 */
export function lockScroll(locked: boolean): void {
  if (typeof document === "undefined") return;
  if (instance) {
    if (locked) instance.stop();
    else instance.start();
  }
  document.documentElement.style.overflow = locked ? "hidden" : "";
}
