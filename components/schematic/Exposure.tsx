import type { CSSProperties, ReactNode } from "react";

/**
 * EXPOSURE: how a light plate meets a dark one.
 *
 * The site's idea is that everything exists twice, as a drawing and as the
 * finished system. At a boundary between a dark plate (night or ink) and a
 * light one, the light plate does not start at a hard edge: the dark carries
 * on into it and is scrubbed away (or in) by the scroll, like a cyanotype
 * print lifted from its bath. The edge is a meniscus with a luminous rim, the
 * dark side carries the night's lit grid and the paper side the drafting
 * grid on the same lattice, so the grid runs straight through the waterline.
 *
 * It lives INSIDE the light plate, as its last child, and paints the
 * neighbour's dark over the plate's own top or bottom band. Plates stay
 * opaque slabs; nothing paints outside its own plate.
 *
 * ─── API ────────────────────────────────────────────────────────────────
 *
 *   <Exposure edge="top" />                  LIP. A dark band at the top that
 *                                            recedes into the boundary as the
 *                                            plate rises (night → paper).
 *   <Exposure edge="bottom" tone="ink" />    FLOOD. A dark band at the foot
 *                                            that rises as the next (dark)
 *                                            plate comes up (paper → ink).
 *   <Exposure edge="top">{drawing}</Exposure>
 *                                            BATH. The plate arrives entirely
 *                                            in the dark, showing `children`
 *                                            (its own drawing), and rises out
 *                                            through a waterline fixed on
 *                                            screen at `surface`: above it
 *                                            the finished plate, below it the
 *                                            drawing. A lip clings to the
 *                                            top boundary until it scrolls
 *                                            away, so the dark plate above
 *                                            never meets paper. What is left
 *                                            at the foot (`rest`) carries on
 *                                            into a dark plate below.
 *
 *   edge     "top" | "bottom"   which boundary of this plate is dark
 *   tone     "night" | "ink"    the neighbour's ground (default night)
 *   depth    CSS length         LIP/FLOOD: the band at its fullest. BATH: the
 *                               lip's depth. Keep it inside the plate's
 *                               padding: the band paints over content.
 *   from     CSS colour         the colour right at the boundary, when the
 *                               neighbour does not end on its plain ground
 *                               (the hero ends on a lit floor). It falls off
 *                               into the ground over `fall`. May use theme
 *                               variables.
 *   fall     CSS length         how far `from` falls off (default 30vh)
 *   surface  0..1               BATH: the waterline, as a fraction of the
 *                               viewport from the top (default 0.78)
 *   rest     CSS length         BATH: dark left at the foot once drained
 *                               ("0px" drains it completely)
 *   label    string             BATH: a note on the waterline
 *   children ReactNode          BATH: the plate's contents as a drawing.
 *                               LAYOUT CONTRACT: it is laid out over the
 *                               plate's whole box from its top edge, so it
 *                               must reproduce the plate's padding and
 *                               layout exactly (see FeaturedProjects'
 *                               WorkBody, rendered twice). aria-hidden.
 *
 * ─── Mechanics ─────────────────────────────────────────────────────────
 *
 * CSS scroll-driven animations (app/styles/daylight.css), on a view
 * timeline whose subject is this element, which covers the plate. Every
 * moving part is a "slider": a clipped box translated one way and its
 * contents the other, so the dark ground and its grid stay registered to
 * the plate while the edge moves, and every frame is a compositor
 * transform: no script, no layout read, no repaint while scrolling.
 *
 * Without scroll-driven animations (Firefox, Safari before 26) and under
 * reduced motion it is static: a lip or flood at full depth, a bath already
 * drained to its rest. X-ray hides it (each plate is its own sheet there);
 * `data-xray-skip` keeps the classifier out of it.
 */

type Tone = "night" | "ink";

export interface ExposureProps {
  edge: "top" | "bottom";
  tone?: Tone;
  depth?: string;
  from?: string;
  fall?: string;
  surface?: number;
  rest?: string;
  label?: string;
  children?: ReactNode;
  /** Varies the meniscus shape between instances. */
  seed?: number;
}

/**
 * A meniscus: a few incommensurate sines, deterministic so the server and
 * the client draw the same edge. x in percent of the width, y in px.
 */
function meniscus(seed: number, amp: number, n = 72): Array<[number, number]> {
  const p1 = seed * 1.71 + 0.4;
  const p2 = seed * 3.13 + 1.9;
  const p3 = seed * 5.37 + 0.7;
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const y =
      0.56 * Math.sin(2 * Math.PI * u * 1.35 + p1) +
      0.3 * Math.sin(2 * Math.PI * u * 3.4 + p2) +
      0.14 * Math.sin(2 * Math.PI * u * 8.7 + p3);
    out.push([Math.round(u * 10000) / 100, Math.round(y * amp * 100) / 100]);
  }
  return out;
}

const px = (v: number) => `${v}px`;

/** Meniscus amplitudes, px. */
const LIP_AMP = 8;
const WL_AMP = 9;

/** clip-path for "dark below the edge", the edge at `at` (CSS length). */
function clipBelow(pts: Array<[number, number]>, at: string) {
  const edge = pts.map(([x, y]) => `${x}% calc(${at} + ${px(y)})`).join(",");
  return `polygon(${edge},100% 100%,0% 100%)`;
}
/** clip-path for "dark above the edge". */
function clipAbove(pts: Array<[number, number]>, at: string) {
  const edge = [...pts].reverse().map(([x, y]) => `${x}% calc(${at} + ${px(y)})`).join(",");
  return `polygon(0% 0%,100% 0%,${edge})`;
}

/** The luminous rim, drawn on exactly the same samples as the clip. */
function Rim({ pts, amp, className }: { pts: Array<[number, number]>; amp: number; className: string }) {
  const h = Math.ceil(amp * 2 + 8);
  const mid = h / 2;
  const d = pts
    .map(([x, y], i) => `${i ? "L" : "M"}${(x * 10).toFixed(1)} ${(mid + y).toFixed(2)}`)
    .join("");
  return (
    <svg
      className={className}
      viewBox={`0 0 1000 ${h}`}
      preserveAspectRatio="none"
      style={{ height: h, top: -mid }}
      aria-hidden
    >
      <path d={d} className="exp-rim-glow" vectorEffect="non-scaling-stroke" />
      <path d={d} className="exp-rim-core" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Exposure({
  edge,
  tone = "night",
  depth = "14vh",
  from,
  fall = "30vh",
  surface = 0.78,
  rest = "0px",
  label,
  children,
  seed = 1,
}: ExposureProps) {
  const bath = children !== undefined && children !== null;
  const kind = bath ? "bath" : edge === "top" ? "lip" : "flood";

  // The lip's and the waterline's menisci are different curves, so the
  // paper between them first opens in a few lens-shaped pools that run
  // together, rather than as one straight slot.
  const lipPts = meniscus(seed, LIP_AMP);
  const wlPts = meniscus(seed + 2, WL_AMP);

  const vars = {
    "--exp-depth": depth,
    "--exp-fall": fall,
    "--exp-rest": rest,
    // The entry range is the viewport's height, so this is where the
    // waterline sits: (1 - surface) of the way through the plate's entry.
    "--exp-a": `${Math.round((1 - surface) * 1000) / 10}%`,
    ...(from ? { "--exp-from": from } : {}),
  } as CSSProperties;

  return (
    <div
      className={`exp exp--${kind} exp--${tone} exp--edge-${edge}`}
      style={vars}
      data-xray-skip
      aria-hidden
    >
      {kind === "bath" && (
        <>
          {/* The plate under the bath: the drawing on the dark ground. */}
          <div className="exp-bath" style={{ clipPath: clipBelow(wlPts, "0px") }}>
            <div className="exp-bath-in exp-ground">
              <div className="exp-drawing plate-night">{children}</div>
            </div>
          </div>
          {/* The waterline. */}
          <div className="exp-surface">
            <span className="exp-at">
              <span className="exp-wl-wet" />
              <span className="exp-wl-glow" />
              <Rim pts={wlPts} amp={WL_AMP} className="exp-rim" />
              <span className="exp-wl-tick exp-wl-tick-l" />
              <span className="exp-wl-tick exp-wl-tick-r" />
              {label && <span className="exp-wl-label">{label}</span>}
            </span>
          </div>
        </>
      )}

      {(kind === "bath" || kind === "lip") && (
        <>
          <div className="exp-lip" style={{ clipPath: clipAbove(lipPts, "var(--exp-depth)") }}>
            <div className="exp-lip-in exp-ground" />
          </div>
          <div className="exp-lipedge">
            <span className="exp-at">
              <span className="exp-lip-wet" />
              <Rim pts={lipPts} amp={LIP_AMP} className="exp-rim exp-rim-lip" />
            </span>
          </div>
        </>
      )}

      {kind === "flood" && (
        <>
          <div className="exp-flood" style={{ clipPath: clipBelow(lipPts, "calc(100% - var(--exp-depth))") }}>
            <div className="exp-flood-in exp-ground" />
          </div>
          {/* No light under a flood's rim: the band is shallow, and a glow
              cut off at the plate's foot would draw a second edge. */}
          <div className="exp-floodedge">
            <span className="exp-at">
              <span className="exp-wl-wet" />
              <Rim pts={lipPts} amp={LIP_AMP} className="exp-rim" />
            </span>
          </div>
        </>
      )}
    </div>
  );
}
