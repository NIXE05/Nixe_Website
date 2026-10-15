"use client";

import Image from "next/image";
import { useId, type CSSProperties } from "react";

/**
 * Courtsy's own wordmark, from its asset rather than retyped: the R carries
 * the player figure, and that is the identity.
 *
 * The asset (public/apps/courtsy/wordmark.png, the same file as the app icon)
 * is the mark centred on an opaque white 1024 px tile. Its ink spans
 * x 145–879, y 424–542, so this crops to that band, and an SVG filter turns
 * luminance into alpha: the tile drops out, the ink takes the plate's
 * foreground colour, and the antialiased edges stay smooth. No blend modes,
 * which fail inside the fixed nav's stacking context.
 */

const TILE = 1024;
const INK = { x: 145, y: 424, w: 735, h: 119 };

const INK_RGB = "0.039 0.039 0.039"; // #0A0A0A
const PEARL_RGB = "0.961 0.957 0.937"; // #F5F4EF

export function CourtsyWordmark({
  height = 16,
  onInk = false,
  echo = false,
  className,
  style,
}: {
  /** Height of the ink band, px. */
  height?: number;
  /** Pearl on ink plates, ink everywhere else. */
  onInk?: boolean;
  /** A below-the-fold copy of the nav's mark: eager, but not preloaded twice. */
  echo?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const id = `cw${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const s = height / INK.h;
  const tile = TILE * s;
  const [r, g, b] = (onInk ? PEARL_RGB : INK_RGB).split(" ");

  return (
    <span
      className={`relative block shrink-0 overflow-hidden ${className ?? ""}`}
      style={{ height, width: INK.w * s, ...style }}
    >
      <svg width="0" height="0" aria-hidden focusable="false" style={{ position: "absolute" }}>
        <filter id={id} colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values={`0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  -0.2126 -0.7152 -0.0722 0 1`}
          />
        </filter>
      </svg>
      <Image
        src="/apps/courtsy/wordmark.png"
        alt="Courtsy"
        width={TILE}
        height={TILE}
        // One size for every use at or under 18 px, so a nav that changes
        // height never swaps the file mid-transition.
        sizes={`${Math.ceil(TILE * (Math.max(height, 18) / INK.h))}px`}
        loading="eager"
        fetchPriority={echo ? "low" : "auto"}
        draggable={false}
        className="absolute max-w-none select-none"
        style={{
          left: -INK.x * s,
          top: -INK.y * s,
          width: tile,
          height: tile,
          filter: `url(#${id})`,
        }}
      />
    </span>
  );
}
