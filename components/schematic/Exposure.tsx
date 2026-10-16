import { useId, type CSSProperties, type ReactNode } from "react";

/**
 * EXPOSURE: how a light plate meets a dark one.
 *
 * The site's idea is that everything exists twice, as a drawing and as the
 * finished system. At a boundary between a dark plate (night or ink) and a
 * light one, the light plate does not start at a hard edge: the dark carries
 * on into it and the scroll drains it away (or floods it in), like a
 * cyanotype print lifted from its bath. The dark carries the lit lattice and
 * the paper the faint one, on the same page-registered grid, so the grid
 * runs straight through every edge.
 *
 * It lives INSIDE the light plate, as its last child, and paints the
 * neighbour's dark over the plate's own top or bottom band. Plates stay
 * opaque slabs; nothing paints outside its own plate.
 *
 * ─── API ────────────────────────────────────────────────────────────────
 *
 *   <Exposure edge="top" />                  LIP. A dark band at the top that
 *                                            drains up into the boundary as
 *                                            the plate rises (night → paper).
 *                                            Its edge is a tide line: dark on
 *                                            paper, invisible on the dark.
 *   <Exposure edge="bottom" tone="ink" />    FLOOD. A dark band at the foot
 *                                            that rises as the next, dark
 *                                            plate comes up (paper → ink).
 *                                            Its edge is a lit surface.
 *   <Exposure edge="top">{drawing}</Exposure>
 *                                            BATH. The plate arrives in the
 *                                            dark as its own drawing and
 *                                            rises out through a waterline
 *                                            held on screen at `surface`:
 *                                            above it the finished plate,
 *                                            below it the drawing, so what
 *                                            crosses the line develops. Once
 *                                            the boundary has nearly left the
 *                                            screen the bath drains: the
 *                                            waterline runs down the plate
 *                                            and out through its foot, so the
 *                                            plate is finished by the time it
 *                                            fills the screen. A lip clings
 *                                            to the top boundary meanwhile,
 *                                            so the dark plate above never
 *                                            meets paper.
 *
 *   edge     "top" | "bottom"   which boundary of this plate is dark
 *   tone     "night" | "ink"    the neighbour's ground (default night)
 *   depth    CSS length         LIP/FLOOD: the band at its fullest. BATH: the
 *                               lip's depth. Keep it inside the plate's
 *                               padding: the band paints over content.
 *   from     CSS colour         the colour right at the boundary, when the
 *                               neighbour does not end on its plain ground
 *                               (the hero ends on a lit floor). It falls off
 *                               into the ground over `fall`, and the lattice
 *                               fades in under it, so the boundary itself
 *                               draws no line. May use theme variables.
 *   fall     CSS length         how far `from` falls off (default 30vh)
 *   surface  0..1               BATH: the waterline, as a fraction of the
 *                               viewport from the top (default 0.78)
 *   release  0..1               BATH: how far past the top of the screen the
 *                               boundary is, as a fraction of the viewport,
 *                               when the bath has fully drained (default
 *                               0.1). The waterline holds for the first half
 *                               of the run and drains over the second.
 *   label    string             BATH: a note on the waterline
 *   seed     number             varies the meniscus between instances
 *   children ReactNode          BATH: the plate's contents as a drawing.
 *                               LAYOUT CONTRACT: it is laid out over the
 *                               plate's whole box from its top edge, so it
 *                               must reproduce the plate's padding and
 *                               layout exactly (see FeaturedProjects'
 *                               WorkDrawing). aria-hidden.
 *
 * A plate may carry two: a bath or lip at the top and a flood at the foot
 * (the Work plate does).
 *
 * ─── Mechanics ─────────────────────────────────────────────────────────
 *
 * CSS scroll-driven animations (app/styles/daylight.css) on a view timeline
 * whose subject is this element, which covers the plate. Every moving part
 * is a SLIDER: a box with a rectangular clip, translated one way, with its
 * ground counter-translated inside it, so the dark and its lattice stay
 * registered to the plate while the edge moves. The meniscus is not a
 * clip-path: it is a rim drawn over the straight edge. Measured, a
 * polygon clip-path on a moving layer cost about ten dropped frames per
 * pass in the compositor; rectangular clips and transforms cost none. So
 * nothing here has a mask, a CSS filter or an animated opacity, and every
 * frame is a compositor transform: no script, no layout read, no repaint.
 *
 * Without scroll-driven animations (Firefox, Safari before 26) and under
 * reduced motion it is static: lips and floods at full depth, a bath
 * already drained. X-ray hides it (each plate is its own sheet there);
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
  release?: number;
  label?: string;
  seed?: number;
  children?: ReactNode;
}

/** The rim is drawn 1:1 in px over this width, centred, so its waves keep
 *  their size on every screen (a stretched SVG went jagged on phones). */
const RIM_W = 3200;
const RIM_STEP = 16;

/**
 * A meniscus: a few incommensurate sines with wavelengths in px,
 * deterministic so the server and the client draw the same edge.
 */
function meniscus(seed: number, amp: number): Array<[number, number]> {
  const p1 = seed * 1.71 + 0.4;
  const p2 = seed * 3.13 + 1.9;
  const p3 = seed * 5.37 + 0.7;
  const out: Array<[number, number]> = [];
  for (let x = 0; x <= RIM_W; x += RIM_STEP) {
    const y =
      0.6 * Math.sin((2 * Math.PI * x) / 1730 + p1) +
      0.3 * Math.sin((2 * Math.PI * x) / 610 + p2) +
      0.1 * Math.sin((2 * Math.PI * x) / 173 + p3);
    // One decimal: the server and the browser must print the same path.
    out.push([x, Math.round(y * amp * 10) / 10]);
  }
  return out;
}

/** A line drawn on a meniscus: one path stroked four times (a bloom that is
 *  painted once, never filtered per frame). */
function Rim({
  uid,
  seed,
  amp,
  kind,
}: {
  uid: string;
  seed: number;
  amp: number;
  kind: "lit" | "tide";
}) {
  const pad = 17;
  const h = Math.ceil(amp * 2 + pad * 2);
  const mid = h / 2;
  const d = meniscus(seed, amp)
    .map(([x, y], i) => `${i ? "L" : "M"}${x} ${(mid + y).toFixed(1)}`)
    .join("");
  const id = `${uid}-${kind}`;
  return (
    <svg
      className={`exp-rim exp-rim--${kind}`}
      width={RIM_W}
      height={h}
      viewBox={`0 0 ${RIM_W} ${h}`}
      style={{ top: -mid, height: h, marginLeft: -RIM_W / 2 }}
      aria-hidden
    >
      <defs>
        <path id={id} d={d} />
      </defs>
      <use href={`#${id}`} className="exp-rim-air" />
      <use href={`#${id}`} className="exp-rim-halo" />
      <use href={`#${id}`} className="exp-rim-glow" />
      <use href={`#${id}`} className="exp-rim-core" />
    </svg>
  );
}

/** The lit scanlines under a waterline, the Services sweep's trail. An SVG
 *  pattern faded by an SVG mask: both are painted once, with the edge, so
 *  they cost nothing while it moves (a CSS mask would not). */
function Scanlines({ uid }: { uid: string }) {
  return (
    <svg className="exp-scan" width="100%" height="128" aria-hidden>
      <defs>
        <pattern id={`${uid}-sl`} width="12" height="5" patternUnits="userSpaceOnUse">
          <rect width="12" height="1" className="exp-scan-line" />
        </pattern>
        <linearGradient id={`${uid}-sg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`${uid}-sm`}>
          <rect width="100%" height="100%" fill={`url(#${uid}-sg)`} />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${uid}-sl)`} mask={`url(#${uid}-sm)`} />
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
  release = 0.1,
  label,
  seed = 1,
  children,
}: ExposureProps) {
  const uid = `exp${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const bath = children !== undefined && children !== null;
  const kind = bath ? "bath" : edge === "top" ? "lip" : "flood";

  const s = Math.min(0.95, Math.max(0.3, surface));
  const r = Math.min(0.5, Math.max(0, release));
  const vars = {
    "--exp-depth": depth,
    "--exp-fall": fall,
    // The entry range is the viewport's height, so the waterline sits at
    // entry (1 - surface).
    "--exp-a": `${Math.round((1 - s) * 1000) / 10}%`,
    "--exp-r": `${Math.round(r * 1000) / 10}vh`,
    // The waterline holds for the first half of the bath's run, which
    // spans (surface + release) viewports of scroll.
    "--exp-hold": `${Math.round(((s + r) / 2) * 1000) / 10}vh`,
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
          <div className="exp-slide exp-bath">
            <div className="exp-slide-in exp-bath-in exp-ground">
              <div className="exp-drawing plate-night">{children}</div>
            </div>
          </div>
          {/* The waterline: light through the surface and its scanlines
              below, damp paper above, a scale on the line, the meniscus. */}
          <div className="exp-edge exp-bath-edge">
            <span className="exp-glow" />
            <Scanlines uid={uid} />
            <span className="exp-wet exp-wet--up" />
            <span className="exp-ruler" />
            <span className="exp-tick exp-tick--l" />
            <span className="exp-tick exp-tick--r" />
            {label && <span className="exp-label">{label}</span>}
            <Rim uid={`${uid}w`} seed={seed + 2} amp={4} kind="lit" />
          </div>
        </>
      )}

      {(kind === "bath" || kind === "lip") && (
        <>
          <div className="exp-slide exp-lip">
            <div className="exp-slide-in exp-lip-in exp-ground" />
          </div>
          {/* The receding dark leaves a tide line on the paper. It is dark,
              so it only shows once there is paper under it. */}
          <div className="exp-edge exp-lip-edge">
            <span className="exp-wet exp-wet--down" />
            <Rim uid={`${uid}l`} seed={seed} amp={3.5} kind="tide" />
          </div>
        </>
      )}

      {kind === "flood" && (
        <>
          <div className="exp-slide exp-flood">
            <div className="exp-slide-in exp-flood-in exp-ground" />
          </div>
          <div className="exp-edge exp-flood-edge">
            <span className="exp-wet exp-wet--up exp-wet--short" />
            <Rim uid={`${uid}f`} seed={seed} amp={3.5} kind="lit" />
          </div>
        </>
      )}
    </div>
  );
}
