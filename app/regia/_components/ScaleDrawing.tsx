"use client";

import { useInView } from "framer-motion";
import { useRef, type CSSProperties } from "react";

/**
 * 04 · "One hall proved it. Now it scales." drawn: one canonical set of
 * migrations provisions a project per venue, each venue physically
 * separate from the next. The venue that is live is INKED, a finished
 * model; the ones still to come exist only as the drawing. The page's own
 * idea (everything exists twice, as a drawing and as the system), applied
 * to the product's future.
 *
 * Sources: this page's copy (RegiaPage, NEXT_UP and FACTS): "Each venue on
 * its own isolated project with its own branding, provisioned from one
 * canonical set of migrations. Physical separation, so a cross-venue data
 * leak is not possible."; "Live at its first venue"; "from a system that
 * runs one venue to a product that runs many". No venue is named or
 * counted beyond the one that is live: the others are labelled by number
 * only, and the sheet says it is illustrative.
 *
 * Line art in SVG, every label HTML. Plotted once when it comes into view
 * (regia.css, `.rg-many`): the stack, the bus running out, a drop into each
 * venue, the live venue inked, the rest drafted. All transforms, opacity and
 * clip-path wipes, one-shot; the finished state under reduced motion.
 * Decorative (aria-hidden): the list beside it carries the meaning.
 */

/* An isometric hall: a box 4 × 3 × 1.2 with its entrance on the near-left
   face, in the hall scene's spirit. Precomputed once. */
const S = 15;
const iso = (x: number, y: number, z: number): [number, number] => [(x - z) * 0.866 * S, (x + z) * 0.5 * S - y * S];
const OX = 3 * 0.866 * S + 6;
const OY = 1.2 * S + 6;
const pt = (x: number, y: number, z: number) => {
  const [a, b] = iso(x, y, z);
  return `${(a + OX).toFixed(1)} ${(b + OY).toFixed(1)}`;
};
const poly = (ps: [number, number, number][]) => `M${ps.map((p) => pt(...p)).join("L")}Z`;
const seg = (a: [number, number, number], b: [number, number, number]) => `M${pt(...a)}L${pt(...b)}`;

const W = 4;
const D = 3;
const H = 1.2;
const HALL = {
  top: poly([
    [0, H, 0],
    [W, H, 0],
    [W, H, D],
    [0, H, D],
  ]),
  left: poly([
    [0, 0, D],
    [W, 0, D],
    [W, H, D],
    [0, H, D],
  ]),
  right: poly([
    [W, 0, 0],
    [W, 0, D],
    [W, H, D],
    [W, H, 0],
  ]),
  door: poly([
    [1.55, 0, D],
    [2.45, 0, D],
    [2.45, 0.72, D],
    [1.55, 0.72, D],
  ]),
  // The portico over the entrance: a slab on two posts.
  portico: [
    seg([1.2, 0, D + 0.8], [1.2, 0.85, D + 0.8]),
    seg([2.8, 0, D + 0.8], [2.8, 0.85, D + 0.8]),
    poly([
      [1.2, 0.85, D],
      [2.8, 0.85, D],
      [2.8, 0.85, D + 0.8],
      [1.2, 0.85, D + 0.8],
    ]),
  ].join(""),
  // The hall's inner walls, seen through the roof line on the drawing.
  inner: [seg([1.1, H, 0], [1.1, H, D]), seg([3, H, 0], [3, H, D])].join(""),
};
const VB_W = Math.ceil((W + D + 0.8) * 0.866 * S + 12);
const VB_H = Math.ceil((W + D + 0.8) * 0.5 * S + H * S + 12);

/* The canonical set: sheets stacked in the same axonometric. */
const sheet = (k: number) =>
  poly([
    [0, k * 0.34, 0],
    [2.6, k * 0.34, 0],
    [2.6, k * 0.34, 2],
    [0, k * 0.34, 2],
  ]);
const STACK = [0, 1, 2, 3, 4].map(sheet);
/* The stack's own box: its sheets' extent, a stroke's width clear. */
const STACK_VB = (() => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const y of [0, 4 * 0.34])
    for (const [x, z] of [
      [0, 0],
      [2.6, 0],
      [2.6, 2],
      [0, 2],
    ]) {
      const [a, b] = iso(x, y, z);
      xs.push(a + OX);
      ys.push(b + OY);
    }
  const x0 = Math.min(...xs) - 1.5;
  const y0 = Math.min(...ys) - 1.5;
  return `${x0.toFixed(1)} ${y0.toFixed(1)} ${(Math.max(...xs) - x0 + 1.5).toFixed(1)} ${(Math.max(...ys) - y0 + 1.5).toFixed(1)}`;
})();

function Hall({ live }: { live: boolean }) {
  return (
    <svg className="rg-many-hall" viewBox={`0 0 ${VB_W} ${VB_H}`} fill="none" aria-hidden>
      {live ? (
        <>
          <path className="rg-many-face rg-many-face-l" d={HALL.left} />
          <path className="rg-many-face rg-many-face-r" d={HALL.right} />
          <path className="rg-many-face rg-many-face-t" d={HALL.top} />
          <path className="rg-many-door" d={HALL.door} />
          <path className="rg-many-edge" d={HALL.portico} />
        </>
      ) : (
        <>
          <path className="rg-many-dash" d={HALL.left + HALL.right + HALL.top} />
          <path className="rg-many-dash rg-many-faint" d={HALL.inner} />
          <path className="rg-many-dash" d={HALL.door + HALL.portico} />
        </>
      )}
    </svg>
  );
}

const VENUES = [
  { n: "01", live: true },
  { n: "02", live: false },
  { n: "03", live: false },
  { n: "N", live: false },
] as const;

export function ScaleDrawing() {
  const ref = useRef<HTMLDivElement>(null);
  const on = useInView(ref, { once: true, amount: 0.35 });

  return (
    <div ref={ref} className={`rg-many ${on ? "is-on" : ""}`} aria-hidden>
      {/* The source: one canonical set of migrations */}
      <div className="rg-many-src">
        <svg className="rg-many-stack" viewBox={STACK_VB} fill="none">
          {STACK.map((d, i) => (
            <path key={i} className="rg-many-sheet" d={d} style={{ "--k": i } as CSSProperties} />
          ))}
        </svg>
        <div className="rg-many-src-label">
          <span className="rg-many-t rg-many-t-strong">Migrations</span>
          <span className="rg-many-t">One canonical set</span>
        </div>
      </div>

      <div className="rg-many-main">
        {/* The bus: provisioned, one project per venue */}
        <div className="rg-many-bus">
          <span className="rg-many-bus-line" />
          <span className="rg-many-t rg-many-bus-label">Provisioned · a project per venue</span>
        </div>

        <ol className="rg-many-venues">
          {VENUES.map((v, i) => (
            <li
              key={v.n}
              className={`rg-many-venue ${v.live ? "is-live" : ""} ${v.n === "N" ? "is-n" : ""}`}
              style={{ "--i": i } as CSSProperties}
            >
              <span className="rg-many-drop" />
              {i > 0 && <span className="rg-many-sep" />}
              <div className="rg-many-art">
                <Hall live={v.live} />
              </div>
              <span className="rg-many-t rg-many-t-strong rg-many-name">
                Venue {v.n}
                {v.live && (
                  <span className="rg-many-live">
                    <span className="rg-many-live-dot" />
                    Live
                  </span>
                )}
              </span>
              <span className="rg-many-t rg-many-own">
                Own project
                <br />
                Own branding
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="rg-many-foot">
        <span className="rg-many-t">Physical separation · no cross-venue data leak</span>
        <span className="rg-many-t rg-many-faint-t">Illustrative</span>
      </div>
    </div>
  );
}
