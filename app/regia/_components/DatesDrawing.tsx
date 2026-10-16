"use client";

import { useInView } from "framer-motion";
import { useRef } from "react";

/**
 * "See it on your own dates": the month the page has been following, drawn.
 *
 * Sources: the calendar is RegiaCalendar's (components/RegiaScreens.tsx):
 * November 2026, booked on the 3rd, 9th, 14th, 15th, 21st and 27th, held on
 * the 6th and 18th; the 14th is the booking the hall above follows. 1
 * November 2026 is a Sunday, so the grid (Monday first) leads with six
 * blanks. The ringed date is simply an open Saturday, the visitor's own.
 *
 * Luminous line art in the drawing colour, plotted in once when it comes
 * into view (CSS, regia.css `.rg-dates`): the grid runs out, the booked days
 * ink in, then a plotter rings the open date. Decorative: aria-hidden, and
 * the sentence beside it carries the meaning.
 */

const CELL = 60;
const COLS = 7;
const LEAD = 6;
const DAYS = 30;
const ROWS = Math.ceil((LEAD + DAYS) / COLS);
const BOOKED = new Set([3, 9, 14, 15, 21, 27]);
const HELD = new Set([6, 18]);
/** The open date the drawing offers: Saturday the 28th. */
const OPEN = 28;
const X0 = 8;
const Y0 = 58;
const W = COLS * CELL;
const H = ROWS * CELL;

const cellOf = (d: number) => {
  const i = LEAD + d - 1;
  return { x: X0 + (i % COLS) * CELL, y: Y0 + Math.floor(i / COLS) * CELL };
};

export function DatesDrawing() {
  const ref = useRef<SVGSVGElement>(null);
  const on = useInView(ref, { once: true, amount: 0.4 });
  const open = cellOf(OPEN);
  const days = ["M", "T", "W", "T", "F", "S", "S"];

  return (
    <svg
      ref={ref}
      className={`rg-dates ${on ? "is-on" : ""}`}
      viewBox={`0 0 ${W + X0 * 2 + 150} ${H + Y0 + 40}`}
      fill="none"
      aria-hidden
    >
      {/* Header: the month, and the legend the calendar uses */}
      <text className="rg-dates-t rg-dates-head" x={X0} y={18}>
        NOV 2026 · CALENDAR
      </text>
      {days.map((d, i) => (
        <text key={i} className="rg-dates-t rg-dates-dow" x={X0 + i * CELL + CELL / 2} y={44} textAnchor="middle">
          {d}
        </text>
      ))}

      {/* The grid, run out as construction */}
      <g className="rg-dates-grid">
        {Array.from({ length: ROWS + 1 }, (_, r) => (
          <path key={`r${r}`} pathLength={1} d={`M${X0} ${Y0 + r * CELL}H${X0 + W}`} />
        ))}
        {Array.from({ length: COLS + 1 }, (_, c) => (
          <path key={`c${c}`} pathLength={1} d={`M${X0 + c * CELL} ${Y0}V${Y0 + H}`} />
        ))}
      </g>

      {/* The days */}
      {Array.from({ length: DAYS }, (_, k) => {
        const d = k + 1;
        const { x, y } = cellOf(d);
        const booked = BOOKED.has(d);
        const held = HELD.has(d);
        return (
          <g key={d} className="rg-dates-day" style={{ ["--k" as string]: k }}>
            {booked && <rect className="rg-dates-booked" x={x + 6} y={y + 6} width={CELL - 12} height={CELL - 12} />}
            {held && <rect className="rg-dates-held" x={x + 6} y={y + 6} width={CELL - 12} height={CELL - 12} />}
            <text
              className={`rg-dates-t rg-dates-num ${booked ? "is-booked" : ""}`}
              x={x + CELL / 2}
              y={y + CELL / 2 + 4}
              textAnchor="middle"
            >
              {d}
            </text>
          </g>
        );
      })}

      {/* The open date, ringed by the plotter, and named */}
      <circle className="rg-dates-ring" pathLength={1} cx={open.x + CELL / 2} cy={open.y + CELL / 2} r={CELL * 0.4} />
      {/* Off the ring's lower right, under the next date's number, and out
          past the sheet: a leader that never strikes a figure through. */}
      <path
        className="rg-dates-lead"
        pathLength={1}
        d={`M${(open.x + CELL / 2 + CELL * 0.4 * Math.SQRT1_2).toFixed(1)} ${(open.y + CELL / 2 + CELL * 0.4 * Math.SQRT1_2).toFixed(1)}L${open.x + CELL + 14} ${open.y + CELL * 0.86}H${X0 + W + 30}`}
      />
      <text className="rg-dates-t rg-dates-yours" x={X0 + W + 36} y={open.y + CELL * 0.86 + 4}>
        YOUR DATE
      </text>

      {/* Legend */}
      <g className="rg-dates-legend">
        <rect className="rg-dates-booked" x={X0} y={Y0 + H + 18} width={10} height={10} />
        <text className="rg-dates-t" x={X0 + 18} y={Y0 + H + 27}>
          BOOKED
        </text>
        <rect className="rg-dates-held" x={X0 + 96} y={Y0 + H + 18} width={10} height={10} />
        <text className="rg-dates-t" x={X0 + 114} y={Y0 + H + 27}>
          HELD
        </text>
      </g>
    </svg>
  );
}
