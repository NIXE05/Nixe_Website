import { useId, type CSSProperties } from "react";

import { INK, MARK_H, MARK_W } from "@/lib/mark";

/**
 * The NIXE logotype at rest: ink strokes only, clipped to the cap band. Takes
 * its colour from `currentColor`, so it inverts with whatever plate it sits on.
 * Size it by width or height; the viewBox carries the aspect ratio.
 */
export function NixeMark({
  className,
  style,
  title = "NIXE",
}: {
  className?: string;
  style?: CSSProperties;
  title?: string;
}) {
  // useId returns characters that are not safe inside url(#…).
  const clip = `nm${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox={`0 0 ${MARK_W} ${MARK_H}`}
      role="img"
      aria-label={title}
      className={className}
      style={{ display: "block", overflow: "visible", ...style }}
    >
      <defs>
        <clipPath id={clip}>
          <rect x={-10} y={0} width={MARK_W + 20} height={MARK_H} />
        </clipPath>
      </defs>
      <g
        clipPath={`url(#${clip})`}
        fill="none"
        stroke="currentColor"
        strokeLinejoin="miter"
        strokeMiterlimit={10}
      >
        {INK.map((s) => (
          <path key={s.d} d={s.d} strokeWidth={s.w} />
        ))}
      </g>
    </svg>
  );
}
