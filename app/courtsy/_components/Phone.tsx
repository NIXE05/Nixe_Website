"use client";

import Image from "next/image";
import type { CSSProperties } from "react";

/**
 * The screenshots are full-screen captures, 1206 × 2622 px, with their own
 * status bar and Dynamic Island, so the frame is the screen itself: the exact
 * aspect ratio (not 9 : 19.5, which would crop a few px off the bottom) and a
 * corner radius that is circular at that ratio (13.5% of 1206 ≈ 6.2% of 2622
 * ≈ 163 px). The lens drawing uses the same numbers, in the same units.
 */
export const SHOT_W = 1206;
export const SHOT_H = 2622;
export const SHOT_RATIO = `${SHOT_W} / ${SHOT_H}`;
export const SHOT_RADIUS = "13.5% / 6.2%";
export const SHOT_R = 163;

/**
 * The hero stage. The surface (CourtsyHero) and its drawing (PhoneSchematic)
 * both lay out from these, which is what keeps the drawing registered. The
 * pads leave room for the dimension above the phone and the notes below it.
 */
export const STAGE = {
  phoneW: "clamp(232px, 46%, 292px)",
  padTop: 64,
  padBottom: 60,
} as const;

const SHADOW_PAPER =
  "0 34px 70px -18px rgba(10,10,10,0.26), 0 10px 24px rgba(10,10,10,0.07), 0 0 0 1px var(--tone-line-soft)";
const SHADOW_INK =
  "0 34px 70px -18px rgba(0,0,0,0.7), 0 0 0 1px var(--tone-line)";

export function PhoneShot({
  src,
  alt,
  sizes,
  load = "lazy",
  onInk = false,
  style,
}: {
  src: string;
  alt: string;
  sizes: string;
  /**
   * "lcp"   the hero capture: eager, high priority, preloaded by React.
   * "echo"  a below-the-fold copy of an above-the-fold file: eager so Next's
   *         dev LCP check (keyed by URL) is not tripped by a lazy duplicate,
   *         low priority so React does not preload it a second time.
   * "lazy"  everything else.
   */
  load?: "lcp" | "echo" | "lazy";
  /** Ink plates swallow a dark shadow; there the edge is a hairline instead. */
  onInk?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      className="relative w-full overflow-hidden"
      style={{
        aspectRatio: SHOT_RATIO,
        borderRadius: SHOT_RADIUS,
        background: "#F2F2F4",
        boxShadow: onInk ? SHADOW_INK : SHADOW_PAPER,
        ...style,
      }}
    >
      <Image
        src={src}
        alt={alt}
        fill
        loading={load === "lazy" ? "lazy" : "eager"}
        fetchPriority={load === "lcp" ? "high" : load === "echo" ? "low" : "auto"}
        sizes={sizes}
        className="object-cover object-top"
        draggable={false}
      />
    </div>
  );
}
