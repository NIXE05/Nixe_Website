"use client";

import { motion } from "framer-motion";

import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

/**
 * A 24-hour dial, drawn: the hotel's day with the two moments this page names
 * on it. The night audit closes the day at 01:00 on its own (features 04 and
 * Why now), and the morning briefing is ready at 08:00 (the briefing card).
 * Drawing layer only, so it is blueprint and aria-hidden; the same facts are
 * in the copy beside it.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const CX = 150;
const CY = 160;
const R = 118;

function at(hour: number, r: number): [number, number] {
  const a = ((hour * 15 - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
}

const TICKS = Array.from({ length: 24 }, (_, h) => {
  const [x1, y1] = at(h, R);
  const [x2, y2] = at(h, h % 6 === 0 ? R - 14 : R - 7);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
}).join("");

export function NightAuditDial() {
  const reduced = useReducedMotionSafe();
  const view = { once: true, margin: "-80px" } as const;
  // Under reduced motion the drawing is simply there: same targets, no time.
  const draw = (delay: number, duration = 1.2) => ({
    initial: { pathLength: 0 },
    whileInView: { pathLength: 1 },
    viewport: view,
    transition: reduced ? { duration: 0 } : { duration, delay, ease: EASE },
  });
  const fade = (delay: number) => ({
    initial: { opacity: 0 },
    whileInView: { opacity: 1 },
    viewport: view,
    transition: reduced ? { duration: 0 } : { duration: 0.6, delay },
  });

  const [ax, ay] = at(1, R);
  const [bx, by] = at(8, R);
  const [hx, hy] = at(1, R - 30);

  return (
    <figure aria-hidden className="relative m-0 mx-auto w-full max-w-[400px]">
      <svg viewBox="0 0 400 320" className="block h-auto w-full" fill="none">
        <motion.circle cx={CX} cy={CY} r={R} stroke="var(--schem-2)" {...draw(0, 1.4)} />
        <circle cx={CX} cy={CY} r={R - 40} stroke="var(--schem-4)" />
        <path d={`M${CX - R - 10} ${CY}H${CX + R + 10}M${CX} ${CY - R - 10}V${CY + R + 10}`} stroke="var(--schem-4)" />
        <motion.path d={TICKS} stroke="var(--schem-2)" {...fade(0.4)} />

        <motion.g {...fade(0.6)}>
          {[0, 6, 12, 18].map((h) => {
            const [x, y] = at(h, R + 17);
            return (
              <text
                key={h}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="hs-t"
                style={{ fill: "var(--schem)" }}
              >
                {String(h).padStart(2, "0")}
              </text>
            );
          })}
        </motion.g>

        {/* The hand reads 01:00 */}
        <motion.path d={`M${CX} ${CY}L${hx.toFixed(1)} ${hy.toFixed(1)}`} stroke="var(--schem)" {...draw(0.9, 0.9)} />
        <circle cx={CX} cy={CY} r={3} style={{ fill: "var(--schem)" }} />

        <motion.g {...fade(1.3)}>
          {/* 01:00 · night audit */}
          <circle cx={ax} cy={ay} r={4} style={{ fill: "var(--schem)" }} />
          <path d={`M${ax + 4} ${ay - 4}L${ax + 28} ${ay - 28}H${ax + 56}`} stroke="var(--schem-2)" />
          <text x={ax + 60} y={ay - 31} className="hs-t" style={{ fill: "var(--schem)" }}>
            NIGHT AUDIT
          </text>
          <text x={ax + 60} y={ay - 18} className="hs-t" style={{ fill: "var(--schem-2)" }}>
            01:00 · RUNS ITSELF
          </text>

          {/* 08:00 · morning briefing */}
          <circle cx={bx} cy={by} r={4} stroke="var(--schem)" style={{ fill: "var(--tone-bg)" }} />
          <path d={`M${bx + 4} ${by + 4}L${bx + 26} ${by + 26}H${bx + 40}`} stroke="var(--schem-2)" />
          <text x={bx + 44} y={by + 23} className="hs-t" style={{ fill: "var(--schem)" }}>
            MORNING BRIEFING
          </text>
          <text x={bx + 44} y={by + 36} className="hs-t" style={{ fill: "var(--schem-2)" }}>
            08:00
          </text>
        </motion.g>
      </svg>
      <figcaption className="schem-label mt-2 text-center">Fig. 01 · The desk&apos;s 24 hours</figcaption>
    </figure>
  );
}
