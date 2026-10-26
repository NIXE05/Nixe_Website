"use client";

import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useId, useRef } from "react";

import { useGridPhase } from "@/components/Plate";
import { INK, MARK_H, MARK_W, SKELETON, STEM_GUIDES } from "@/lib/mark";
import { scrollToTop } from "@/lib/scroll";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

/**
 * The footer continues the Contact plate's ink and closes the page on the
 * drawing it opened with. The cold open drafts the mark in three seconds; here
 * the visitor drafts it with the scroll: centre-lines trace in as the footer
 * rises, the ink grows over them on the last stretch, and the construction
 * lifts off as the page bottoms out. Above it, a drawing title block.
 *
 * `sheet` lets a product page state its own sheet count.
 */

function Stroke({
  d,
  w,
  i,
  ink,
}: {
  d: string;
  w: number;
  i: number;
  ink: MotionValue<number>;
}) {
  // Each stroke inks a little after the one before it.
  const start = i * 0.06;
  const width = useTransform(ink, [start, start + 0.52], [0, w]);
  return <motion.path d={d} style={{ strokeWidth: width }} />;
}

function Skeleton({
  d,
  i,
  trace,
  fade,
}: {
  d: string;
  i: number;
  trace: MotionValue<number>;
  fade: MotionValue<number>;
}) {
  const start = i * 0.07;
  const len = useTransform(trace, [start, start + 0.5], [0, 1]);
  return (
    <motion.path
      d={d}
      style={{ pathLength: len, opacity: fade }}
      stroke="var(--schem)"
      strokeWidth={0.6}
      fill="none"
    />
  );
}

const CELLS = (sheet: string) =>
  [
    ["Project", "nixe.in"],
    ["Drawn", "Bangalore · Markham"],
    ["Sheet", sheet],
    ["Rev", "2.0 · 2026"],
  ] as const;

export function Footer({ sheet = "06 / 06" }: { sheet?: string }) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotionSafe();
  const clip = `ft${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // The sheet's lattice runs on from the plate above it.
  useGridPhase(ref);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end end"],
  });
  // Trace over the first half of the footer's rise, ink over the second.
  const trace = useTransform(scrollYProgress, [0.08, 0.62], [0, 1]);
  const ink = useTransform(scrollYProgress, [0.5, 0.97], [0, 1]);
  const fade = useTransform(scrollYProgress, [0.82, 1], [1, 0.18]);
  const guideScale = useTransform(scrollYProgress, [0.05, 0.45], [0, 1]);
  const one = useTransform(scrollYProgress, () => 1);

  const traceV = reduced ? one : trace;
  const inkV = reduced ? one : ink;

  return (
    <footer ref={ref} data-tone="ink" className="plate plate-ink ground-grid relative z-[1] overflow-hidden">
      <div className="px-6 md:px-10 max-w-[1440px] mx-auto">
        {/* Title block */}
        <div
          className="grid grid-cols-2 md:grid-cols-[repeat(4,1fr)_auto]"
          style={{ borderTop: "1px solid var(--tone-line)" }}
        >
          {CELLS(sheet).map(([k, v]) => (
            <div
              key={k}
              className="flex flex-col gap-1.5 py-5 pr-4"
              style={{ borderBottom: "1px solid var(--tone-line-soft)" }}
            >
              <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.56rem" }}>
                {k}
              </span>
              <span className="mono-label" style={{ color: "var(--tone-fg-2)" }}>
                {v}
              </span>
            </div>
          ))}
          <button
            type="button"
            onClick={scrollToTop}
            className="group/btn relative isolate col-span-2 flex items-center justify-start md:col-span-1 md:justify-end py-5"
            style={{ borderBottom: "1px solid var(--tone-line-soft)" }}
          >
            <div className="relative isolate flex overflow-hidden transition-transform duration-400 group-hover/btn:-translate-y-[2px]">
              <span
                className="mono-label transition-transform duration-400 group-hover/btn:-translate-y-full"
                style={{ color: "var(--tone-fg-3)" }}
              >
                ↑ Back to top
              </span>
              <span
                className="mono-label absolute inset-0 translate-y-full transition-transform duration-400 group-hover/btn:translate-y-0"
                style={{ color: "var(--tone-fg)" }}
                aria-hidden="true"
              >
                ↑ Back to top
              </span>
            </div>
          </button>
        </div>

        {/* The mark, drafted by the scroll */}
        <div className="relative pt-14 pb-8 md:pt-24 md:pb-10">
          {/* Only the mark is the image: the sign-off below it is text a screen reader should read. */}
          <div className="relative" aria-label="NIXE" role="img">
            {/* Construction: cap line and baseline, and the stem centres */}
            {[0, 100].map((top) => (
              <motion.span
                key={top}
                aria-hidden
                className="absolute left-[-10vw] right-[-10vw] h-px origin-left"
                style={{ top: `${top}%`, background: "var(--schem-3)", scaleX: reduced ? 1 : guideScale, opacity: fade }}
              />
            ))}
            {STEM_GUIDES.map((f) => (
              <motion.span
                key={f}
                aria-hidden
                className="absolute top-[-14%] bottom-[-14%] w-px origin-top"
                style={{ left: `${f * 100}%`, background: "var(--schem-4)", scaleY: reduced ? 1 : guideScale, opacity: fade }}
              />
            ))}

            <svg
              viewBox={`0 0 ${MARK_W} ${MARK_H}`}
              className="relative block w-full h-auto"
              style={{ overflow: "visible", color: "var(--tone-fg)" }}
              aria-hidden
            >
              <defs>
                <clipPath id={clip}>
                  <rect x={-10} y={0} width={MARK_W + 20} height={MARK_H} />
                </clipPath>
              </defs>
              <g>
                {SKELETON.map((s, i) => (
                  <Skeleton key={s.d} d={s.d} i={i} trace={traceV} fade={fade} />
                ))}
              </g>
              <g
                clipPath={`url(#${clip})`}
                fill="none"
                stroke="currentColor"
                strokeLinejoin="miter"
                strokeMiterlimit={10}
              >
                {INK.map((s, i) => (
                  <Stroke key={s.d} d={s.d} w={s.w} i={i} ink={inkV} />
                ))}
              </g>
            </svg>
          </div>

          <div
            className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
              © 2026 NIXE · Engineering trust into intelligent systems
            </span>
            <span className="mono-label" style={{ color: "var(--schem)" }}>
              Cap 100 · Stem 21 · ∠ 32.6°
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
