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

/**
 * The phone's depth, per ground. Every colour is the plate's: --shadow-tint
 * is the theme's navy on light grounds and black on dark ones.
 *   paper  a lifted device in the paper's own air
 *   ink    a dark plate swallows a shadow: a hairline edge carries it
 *   night  the screen is the light source: a rim and a glow in the drawing
 *          colour, over a deep drop
 */
const SHADOWS = {
  paper:
    "0 34px 70px -18px color-mix(in srgb, var(--shadow-tint) 28%, transparent), 0 10px 24px color-mix(in srgb, var(--shadow-tint) 8%, transparent), 0 0 0 1px var(--tone-line-soft)",
  ink: "0 34px 70px -18px color-mix(in srgb, var(--shadow-tint) 70%, transparent), 0 0 0 1px var(--tone-line)",
  night:
    "0 0 0 1px color-mix(in srgb, var(--th-schem-lit) 38%, transparent), 0 0 70px -14px color-mix(in srgb, var(--th-schem-lit) 42%, transparent), 0 44px 90px -24px color-mix(in srgb, var(--shadow-tint) 85%, transparent)",
} as const;
export type Ground = keyof typeof SHADOWS;

export function PhoneShot({
  src,
  alt,
  sizes,
  load = "lazy",
  ground = "paper",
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
  /** The plate it sits on, which decides how its depth is drawn. */
  ground?: Ground;
  style?: CSSProperties;
}) {
  return (
    <div
      className="relative w-full overflow-hidden"
      style={{
        aspectRatio: SHOT_RATIO,
        borderRadius: SHOT_RADIUS,
        // The capture's own ground (iOS grouped grey), shown while it loads.
        background: "#F2F2F4",
        boxShadow: SHADOWS[ground],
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
