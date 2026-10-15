"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Framer's animations on this page follow the visitor's reduced-motion
 * setting: movement is dropped, fades stay. The schematic primitives (lens,
 * drafted headlines, dimensions) already handle it themselves in CSS/JS.
 */
export function MotionPrefs({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
