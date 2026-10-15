"use client";

import { useInView } from "framer-motion";
import { useRef, type CSSProperties, type PointerEvent } from "react";

/**
 * A headline that is PLOTTED rather than faded in, one line at a time:
 *
 *   1. its baseline and cap-height guides run out across the block
 *   2. a plotter head sweeps each line and leaves the outline behind it
 *   3. the ink follows a beat later over the same path
 *   4. the drawing lifts off and the type rests as plain, crisp text
 *
 * After that, on fine pointers, the letters under the cursor turn back into
 * their drawing (outline + guides) inside a soft circle, which is the site's
 * lens in miniature.
 *
 * All of it is CSS (see "Drafted headlines" in globals.css); this component
 * only toggles `is-drafted` when the headline enters the view and feeds the
 * pointer position to the x-ray layer. The ink spans are the real text, so the
 * heading reads normally to assistive tech; every other layer is aria-hidden.
 *
 * `lh` MUST equal the rendered line-height, because the guides are placed
 * from it.
 */

type Tag = "h1" | "h2" | "h3" | "p" | "div";

interface DraftHeadlineProps {
  lines: string[];
  as?: Tag;
  className?: string;
  style?: CSSProperties;
  /** Unitless line-height. Also applied to the element. */
  lh?: number;
  /** Seconds before the guides start. */
  delay?: number;
  /** Extra gate: drafting waits for this as well as for the view. */
  active?: boolean;
  /** Re-plot every time `active` turns true instead of once. */
  replay?: boolean;
  /** In-view threshold. */
  amount?: number;
  /** Pointer x-ray after drafting. Off where a full lens already covers it. */
  xray?: boolean;
}

export function DraftHeadline({
  lines,
  as: Tag = "h2",
  className,
  style,
  lh = 0.95,
  delay = 0,
  active = true,
  replay = false,
  amount = 0.3,
  xray = true,
}: DraftHeadlineProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref, { once: !replay, amount });
  const drafted = inView && active;

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (!xray || !drafted || e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    if (el.dataset.x !== "on") el.dataset.x = "on";
  };
  const onLeave = () => {
    const el = ref.current;
    if (el) el.dataset.x = "";
  };

  const vars = {
    lineHeight: lh,
    "--lh": lh,
    "--base": `${delay}s`,
    "--n": lines.length,
  } as CSSProperties;

  return (
    <Tag
      ref={ref as never}
      className={`draft ${drafted ? "is-drafted" : ""} ${className ?? ""}`}
      style={{ ...vars, ...style }}
      onPointerMove={xray ? onMove : undefined}
      onPointerLeave={xray ? onLeave : undefined}
    >
      <span className="draft-guides" aria-hidden />
      {lines.map((line, i) => (
        <span
          key={`${line}-${i}`}
          className="draft-line"
          style={{ "--i": i } as CSSProperties}
        >
          <span className="draft-outline" aria-hidden>
            {line}
          </span>
          <span className="draft-ink">{line}</span>
          <span className="draft-scan" aria-hidden>
            <span className="draft-head" />
          </span>
        </span>
      ))}
      {xray && (
        <span className="draft-xray" aria-hidden>
          {lines.map((line, i) => (
            <span key={`${line}-${i}`} className="draft-line">
              {line}
            </span>
          ))}
        </span>
      )}
    </Tag>
  );
}
