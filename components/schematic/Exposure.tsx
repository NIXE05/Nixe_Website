import { useId, type CSSProperties, type ReactNode } from "react";

/**
 * EXPOSURE: how a light plate meets a dark one.
 *
 * The site's idea is that everything exists twice, as a drawing and as the
 * finished system. Where a dark plate (night or ink) meets a light one, the
 * light plate does not start at a hard edge. The dark carries on into it and
 * the scroll drains it away (or floods it in), like a cyanotype print lifted
 * from its bath. The dark carries the lit lattice and the paper the faint one,
 * on one page-registered grid, so the grid runs straight through every edge.
 *
 * Every edge is the same object, a LIT SURFACE: a meniscus drawn as a line of
 * light, a glow on its dark side, a cyanotype cast on the paper side drying
 * away from it, and a ruler on the lattice's own pitch, so the grid visibly
 * registers across it. Only its scale changes from seam to seam.
 *
 * It lives INSIDE the light plate, as its last child, and paints the
 * neighbour's dark over the plate's own top or bottom band. Plates stay
 * opaque slabs, and nothing paints outside its own plate.
 *
 * ─── API ────────────────────────────────────────────────────────────────
 *
 *   <Exposure edge="top" />
 *       LIP (night → paper). The dark plate above carries on into this
 *       plate's top band and drains back up into the boundary as the plate
 *       rises, gone exactly as the boundary reaches the top of the screen.
 *
 *   <Exposure edge="bottom" tone="ink" />
 *       FLOOD (paper → ink). The dark plate below rises into this plate's
 *       foot as it comes up the screen.
 *
 *   <Exposure edge="top" foot="shore" label="…">{drawing}</Exposure>
 *       BATH. The plate arrives in the dark as its own drawing, continuous
 *       with the dark plate above it, and the scroll develops it:
 *         1. Until its top edge reaches `start` (the top of the screen by
 *            default), the whole plate is the drawing on the dark. With the
 *            default start nothing light is on screen while the plate above
 *            is, so the two never meet at an edge. A later start brings the
 *            light on while the plate above is still on screen, and the
 *            lip in 2. keeps the two apart.
 *         2. Then the bath drains: a lit waterline descends the plate
 *            faster than the scroll, so whatever it passes develops from
 *            the top down: above the line the finished plate, below it the
 *            drawing. Over its last stretch it eases out and comes to rest.
 *            With the default start it comes in at the top of the screen.
 *            With a later one (start > 0, the plate's top still on screen)
 *            the dark above keeps a LIP at the boundary that drains up into
 *            it as the plate rises, and the line surfaces from the lip's
 *            edge: both ignite from the centre out and part, so the light
 *            opens between two drawn edges and never under a bare one.
 *            An early line runs the first 30% of its descent at twice the
 *            scroll's pace (down the screen at the scroll's own), set in
 *            viewport heights so it reads the same however tall the plate
 *            is, and is below the screen by the end of it.
 *         3. It rests `land` viewports of scroll after it set off. With
 *            foot="shore" (a dark plate follows) it comes to rest `shore`
 *            above the foot as the next plate's shore, which deepens to
 *            `depth` as that plate comes up. With foot="drain" (a light
 *            plate follows) it runs out through the foot.
 *
 *   edge     "top" | "bottom"   which boundary of this plate is dark
 *   tone     "night" | "ink"    the dark's ground (default night)
 *   depth    CSS length         LIP: the band at its fullest. FLOOD and a
 *                               bath's shore: the band at its deepest. Keep it
 *                               inside the plate's padding: it paints over
 *                               content. Default 14vh.
 *   from     CSS colour         the colour right at a top boundary, when the
 *                               plate above does not end on its plain ground.
 *                               It falls off into the ground over `fall`, with
 *                               the lattice coming up under it, so the boundary
 *                               draws no line. May use theme variables.
 *   fall     CSS length         how far `from` falls off (default 30vh)
 *   light    CSS image          a light pool the plate above carries into the
 *                               boundary (Services' floor glow), painted on
 *                               the dark at the boundary and registered to the
 *                               plate, so its light runs on instead of stopping
 *                               at the edge. Build it from theme variables.
 *   foot     "drain" | "shore"  BATH: see above (default "drain")
 *   shore    CSS length         BATH: the band left at the foot when the line
 *                               comes to rest (default 36px)
 *   start    number             BATH: where the plate's top is when the line
 *                               sets off, as a fraction of the screen's height
 *                               from its top (default 0, the top of the
 *                               screen; clamped to 0–0.9). Above 0 the bath
 *                               keeps a lip at the boundary (see 2.), whose
 *                               full depth is `depth`.
 *   land     number             BATH: the descent's length, in viewport
 *                               heights of scroll after it sets off (default
 *                               0.5, clamped to 0.3–2). From the default start
 *                               the line's pace through the plate is about
 *                               1.25 × the plate's height / land: pick land so
 *                               the line passes the plate's content before
 *                               that content starts leaving the screen. An
 *                               early line's on-screen pace is fixed (see 2.),
 *                               and 0.3 × land should be at least 1 - start,
 *                               or the line is still on screen when it starts
 *                               to ease out. Either way, with a shore, make it
 *                               rest before the foot comes up.
 *   label    string             BATH: a tag riding the line while it crosses
 *                               the plate's content. A default run carries it
 *                               on the right, through its middle. An early
 *                               line is on screen only low on it, early in
 *                               its run, so it carries the tag on the left
 *                               (clear of the X-ray dock in the bottom-right
 *                               corner) for a short stretch after it ignites
 *   seed     number             varies the meniscus between instances
 *   children ReactNode          BATH: the plate's contents as a drawing.
 *                               LAYOUT CONTRACT: it is laid out over the
 *                               plate's whole box from its top edge, so it
 *                               must reproduce the plate's padding and layout
 *                               exactly (see FeaturedProjects' WorkDrawing).
 *                               aria-hidden.
 *
 * A plate carries at most one exposure per edge. A bath with foot="shore"
 * owns the foot too, so that plate takes no flood.
 *
 * The plate, and every ancestor up to the page, must not be a scroll
 * container. `overflow: hidden` makes one (use `overflow: clip`, which clips
 * the same): the view timelines then measure against that box instead of the
 * page and stand still. Shipped's lip sat fully drained for that reason.
 *
 * Anchors: in its first moments a bath shows the plate as a drawing. A plate
 * that is an anchor target should land jumps on its developed state: with
 * the default start, by a negative scroll-margin-top applied only while the
 * bath animates (lenis honours it). An early start can be tuned so the line
 * has passed the screen by the time the plate's top reaches the top of it,
 * and then a jump lands on the plate itself (FeaturedProjects, for #work).
 *
 * ─── Mechanics ─────────────────────────────────────────────────────────
 *
 * CSS scroll-driven animations (app/styles/daylight.css). Each part hangs off
 * a SENSOR, an empty box 200vh tall at the plate's top or foot, whose view
 * timeline therefore maps to that edge's position on screen exactly, in
 * viewport heights, whatever the plate's height: progress (1 - y/vh) / 3 for
 * an edge at y. The component turns its props into ranges on those timelines.
 *
 * Every moving part is a SLIDER: a box with a rectangular clip, translated
 * one way, with its ground counter-translated inside it, so the dark and its
 * lattice stay registered to the plate while the edge moves. The meniscus is
 * a rim drawn over the straight edge, not a clip-path. Measured, a polygon
 * clip-path on a moving layer cost about ten dropped frames per pass, while
 * rectangular clips and transforms cost none. So nothing here has a mask, a
 * CSS filter or a large animated opacity, and every frame is a compositor
 * transform: no script, no layout read, no repaint. The bath's shore deepens
 * on the `translate` property while it descends on `transform`, so the two
 * phases compose without sharing a keyframe list, and an early bath's edges
 * ignite on `scale` the same way.
 *
 * Each dark slider carries `data-tone`, so the nav, which samples the
 * `[data-tone]` box under its bar, inverts over the dark wherever the dark
 * really is on screen.
 *
 * Without scroll-driven animations (Firefox; Safari before 26) and under
 * reduced motion it is static, and still a drawn edge: a lip at full depth
 * (a bath shows one too, its plate finished), a flood or a shore at full
 * depth, each ending in its lit surface. X-ray hides it, because each plate
 * is its own sheet there; `data-xray-skip` keeps the classifier out of it.
 */

type Tone = "night" | "ink";

export interface ExposureProps {
  edge: "top" | "bottom";
  tone?: Tone;
  depth?: string;
  from?: string;
  fall?: string;
  light?: string;
  foot?: "drain" | "shore";
  shore?: string;
  start?: number;
  land?: number;
  label?: string;
  seed?: number;
  children?: ReactNode;
}

/** A sensor's timeline: an edge at y = p viewports from the top of the
 *  screen sits at this percentage of the sensor's cover range (the sensor
 *  is 200vh tall, so the range is 3 viewports long). */
const at = (p: number) => `${(Math.round(((1 - p) / 3) * 100000) / 1000).toFixed(3)}%`;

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
      0.55 * Math.sin((2 * Math.PI * x) / 1130 + p1) +
      0.3 * Math.sin((2 * Math.PI * x) / 470 + p2) +
      0.15 * Math.sin((2 * Math.PI * x) / 157 + p3);
    // One decimal: the server and the browser must print the same path.
    out.push([x, Math.round(y * amp * 10) / 10]);
  }
  return out;
}

/** The surface itself: one path stroked four times (a bloom that is painted
 *  once, never filtered per frame), and a fainter second meniscus a few px
 *  into the dark, the light refracted under the surface, drifting against
 *  the first. */
function Rim({ uid, seed, amp, side }: { uid: string; seed: number; amp: number; side: "below" | "above" }) {
  const pad = 18;
  const h = Math.ceil(amp * 2 + pad * 2);
  const mid = h / 2;
  const path = (s: number, a: number) =>
    meniscus(s, a)
      .map(([x, y], i) => `${i ? "L" : "M"}${x} ${(mid + y).toFixed(1)}`)
      .join("");
  const id = `${uid}-rim`;
  return (
    <>
      <svg
        className="exp-rim"
        width={RIM_W}
        height={h}
        viewBox={`0 0 ${RIM_W} ${h}`}
        style={{ top: -mid, height: h, marginLeft: -RIM_W / 2 }}
        aria-hidden
      >
        <defs>
          <path id={id} d={path(seed, amp)} />
        </defs>
        <use href={`#${id}`} className="exp-rim-air" />
        <use href={`#${id}`} className="exp-rim-halo" />
        <use href={`#${id}`} className="exp-rim-glow" />
        <use href={`#${id}`} className="exp-rim-core" />
      </svg>
      <svg
        className={`exp-rim exp-rim--refract exp-rim--${side}`}
        width={RIM_W}
        height={h}
        viewBox={`0 0 ${RIM_W} ${h}`}
        style={{ top: -mid, height: h, marginLeft: -RIM_W / 2 }}
        aria-hidden
      >
        <path d={path(seed + 0.37, amp * 0.8)} className="exp-rim-refract" />
      </svg>
    </>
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

/** The furniture every lit surface carries. `side` is where the dark is. */
function Surface({
  uid,
  seed,
  amp,
  side,
  children,
}: {
  uid: string;
  seed: number;
  amp: number;
  side: "below" | "above";
  children?: ReactNode;
}) {
  return (
    <>
      {/* Light through the surface, on its dark side. */}
      <span className={`exp-glow exp-glow--${side}`} />
      {/* Paper just out of the dark keeps a cyanotype cast that dries away
          from the line. */}
      <span className={`exp-wet exp-wet--${side === "below" ? "up" : "down"}`} />
      {/* A scale on the lattice's pitch, hanging into the dark. */}
      <span className={`exp-ruler exp-ruler--${side}`} />
      {children}
      <Rim uid={uid} seed={seed} amp={amp} side={side} />
    </>
  );
}

/** The dark's lit lattice and boundary colour (see .exp-ground). */
function Ground({ className }: { className: string }) {
  return <div className={`exp-slide-in exp-ground ${className}`} />;
}

export function Exposure({
  edge,
  tone = "night",
  depth = "14vh",
  from,
  fall = "30vh",
  light,
  foot = "drain",
  shore = "36px",
  start = 0,
  land = 0.5,
  label,
  seed = 1,
  children,
}: ExposureProps) {
  const uid = `exp${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const bath = edge === "top" && children !== undefined && children !== null;
  const kind = bath ? "bath" : edge === "top" ? "lip" : "flood";

  const S = bath ? Math.min(0.9, Math.max(0, start)) : 0;
  const L = Math.min(2, Math.max(0.3, land));
  const early = S > 0;
  const vars = {
    "--exp-depth": depth,
    "--exp-fall": fall,
    "--exp-shore": shore,
    // Ranges on the sensors' timelines (see `at`).
    "--exp-lip0": at(1),
    "--exp-lip1": at(0),
    "--exp-b0": at(S),
    "--exp-b1": at(S - L),
    "--exp-f0": at(1),
    // A flood, and a shore's deepening, run while the foot climbs from the
    // bottom of the screen to 38% of the way up it.
    "--exp-f1": at(0.38),
    // An early line sets off from the lip's edge, which a lip leaves at
    // depth × (the boundary's place on screen): there, at the start. Its
    // first 30% runs at twice the scroll's pace, set in viewport heights
    // so it reads the same however tall the plate (see exp-bath-eo).
    ...(early
      ? { "--exp-pre": `calc(${depth} * ${S})`, "--exp-run": `${Math.round(2 * 0.3 * L * 1000) / 10}vh` }
      : {}),
    ...(from ? { "--exp-from": from } : {}),
    ...(light ? { "--exp-light": light } : {}),
  } as CSSProperties;

  return (
    <div
      className={`exp exp--${kind} exp--${tone} exp--edge-${edge}${bath ? ` exp--foot-${foot}` : ""}${early ? " exp--early" : ""}`}
      style={vars}
      data-xray-skip
      aria-hidden
    >
      {(kind === "lip" || kind === "bath") && (
        <div className="exp-sensor exp-sensor--top">
          {kind === "bath" && (
            <div className="exp-sensor exp-sensor--foot">
              {/* The plate under the bath: the drawing on the dark ground. */}
              <div className="exp-slide exp-bath" data-tone={tone}>
                <div className="exp-slide-in exp-bath-in">
                  <Ground className="exp-ground--bath" />
                  <div className="exp-drawing plate-night">{children}</div>
                </div>
              </div>
              {/* The waterline. Its light and scanlines grow in as it comes
                  on screen and fold back into it as it comes to rest, so the
                  shore it leaves is plain dark, the next plate's own. */}
              <div className="exp-edge exp-bath-edge">
                <span className="exp-under">
                  <span className="exp-glow exp-glow--below exp-glow--deep" />
                  <Scanlines uid={uid} />
                </span>
                <Surface uid={`${uid}w`} seed={seed + 2} amp={5} side="below">
                  <span className="exp-tick exp-tick--l" />
                  <span className="exp-tick exp-tick--r" />
                  {label && <span className="exp-label">{label}</span>}
                </Surface>
              </div>
            </div>
          )}

          {/* A lip. On a bath it is the static state only: without
              scroll-driven animation the plate is finished and the dark
              above ends in this band. */}
          <div className="exp-slide exp-lip" data-tone={tone}>
            <Ground className="exp-lip-in" />
          </div>
          <div className="exp-edge exp-lip-edge">
            <Surface uid={`${uid}l`} seed={seed} amp={4} side="above" />
          </div>
        </div>
      )}

      {kind === "flood" && (
        <div className="exp-sensor exp-sensor--foot">
          <div className="exp-slide exp-flood" data-tone={tone}>
            <Ground className="exp-flood-in" />
          </div>
          <div className="exp-edge exp-flood-edge">
            <Surface uid={`${uid}f`} seed={seed} amp={4} side="below" />
          </div>
        </div>
      )}
    </div>
  );
}
