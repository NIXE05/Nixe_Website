"use client";

import { useInView } from "framer-motion";
import { useRef, type CSSProperties } from "react";

/**
 * A drafting dimension: a line with end ticks and a measurement printed in a
 * gap at its middle. It draws itself out from the centre the first time it is
 * seen. Position it absolutely against whatever it measures, e.g.
 *
 *   <Dimension axis="h" label="390 PT" style={{ left: 0, right: 0, top: -28 }} />
 *   <Dimension axis="v" label="844 PT" style={{ top: 0, bottom: 0, right: -28 }} />
 *
 * Decorative (aria-hidden). Blueprint blue, so it belongs to the drawing layer.
 */
export function Dimension({
  axis = "h",
  label,
  className,
  style,
  delay = 0,
}: {
  axis?: "h" | "v";
  label: string;
  className?: string;
  style?: CSSProperties;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const h = axis === "h";

  return (
    <div
      ref={ref}
      aria-hidden
      className={`dim dim-${axis} ${seen ? "is-on" : ""} ${className ?? ""}`}
      style={
        {
          ...(h ? { height: 12 } : { width: 12 }),
          "--d": `${delay}s`,
          ...style,
        } as unknown as CSSProperties
      }
    >
      <svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox={h ? "0 0 100 12" : "0 0 12 100"}
        fill="none"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <path
          d={h ? "M0 6H100M0 0V12M100 0V12" : "M6 0V100M0 0H12M0 100H12"}
          stroke="currentColor"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className="schem-label"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: h
            ? "translate(-50%, -50%)"
            : "translate(-50%, -50%) rotate(-90deg)",
          padding: "0 6px",
          background: "var(--tone-bg)",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
    </div>
  );
}
