"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

/**
 * `useReducedMotion`, but false until after hydration.
 *
 * The server cannot know the visitor's motion preference, so anything that
 * branches on it during render (a parallax travel, a scroll-drafted stroke)
 * renders the full-motion version on the server. Reading the real preference
 * on the very first client render makes that render disagree with the HTML
 * and React reports a hydration mismatch. This hook keeps the first client
 * render identical to the server's and applies the preference one render
 * later.
 */
export function useReducedMotionSafe(): boolean {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && !!reduced;
}
