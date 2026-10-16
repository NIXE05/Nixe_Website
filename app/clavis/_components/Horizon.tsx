import type { CSSProperties } from "react";

/**
 * HORIZON: how Clavis's light plates meet its dark ones.
 *
 * The page keeps the hotel's hours. Its rhythm of plates is a day and a night:
 * the hero is lit at night, 01 is the working day, The Night Shift runs from
 * the evening to the 08:00 briefing, and the morning follows. So where a dark
 * plate meets a light one there is no hard edge: there is a horizon. The dark
 * carries on into the light plate's band at that edge and the scroll moves it,
 * so the two plates never meet on screen; what you see instead is a lit line
 * drafted with graduations, the light behind it coming from where the film
 * says it comes from. Dusk falls from the WEST, as the Night Shift opens with
 * the last of the evening low on its dial's west; dawn comes up in the EAST,
 * where the film's bead rises as the sun. Seams onto the calm ink plates are
 * the same horizon with no sun.
 *
 * It lives INSIDE the light plate (before its content, z-index -1, so it
 * paints over the plate's ground and watermark and under its copy) and paints
 * the neighbour's dark over the plate's own padding:
 *
 *   <Horizon edge="top" light="dawn" />
 *       The dark plate above carries on into this plate's top band and drains
 *       back up into the boundary as the plate rises. It is gone exactly when
 *       the boundary reaches the top of the screen.
 *
 *   <Horizon edge="bottom" light="dusk" />
 *       The dark plate below rises into this plate's foot as it comes up the
 *       screen, faster than the page, as the night does.
 *
 *   edge    "top" | "bottom"           which boundary of this plate is dark
 *   dark    "night" | "ink"            the neighbour's ground
 *   light   "dawn" | "dusk" | "none"   where the light comes from
 *   from    "hero" | "stage-top" | "stage-foot" | undefined
 *           the neighbour's edge, when it is not its plain ground: the band
 *           continues the hero's floor light, or the Night Shift stage's
 *           vignette and its morning (clavis.css, `.hz-from-*`), so the
 *           boundary itself draws no line.
 *
 * The band never reaches the plate's content: its depth (`--hz-d`) stays
 * inside the plate's padding, which the plates beside a horizon open up a
 * little (Plates.tsx).
 *
 * MECHANICS. CSS scroll-driven animations (clavis.css, "HORIZON"). A SENSOR,
 * an empty box one viewport tall whose top is the boundary, declares a view
 * timeline; its `entry` range is exactly the boundary travelling from the
 * bottom of the screen to the top, whatever the plate's height. Every moving
 * part is a slider: a box with a rectangular clip translated one way, its
 * ground counter-translated inside it, so the dark stays registered to the
 * plate while its edge moves. The light on the dark side is scaled with the
 * band rather than carried by it, so it always spans exactly the boundary to
 * the line and is never cut off at the boundary. Transforms only: no script,
 * no layout read, no repaint, no mask or filter on anything that moves.
 *
 * Without scroll-driven animations (Firefox; Safari before 26) and under
 * reduced motion it is still: the band at its full depth, the horizon lit.
 * X-ray hides it (each plate is its own sheet there). The nav reads where the
 * dark is from `data-hz` (ClavisNav.tsx), with the same arithmetic.
 */

/** The band at its deepest (clavis.css `--hz-d` defaults to the same). */
export const HZ_DEPTH = "clamp(60px, 11vh, 140px)";
/** Padding for a plate edge that carries a horizon: the band, plus air
 *  between the line and the plate's first or last line of copy. */
export const HZ_PAD = `calc(${HZ_DEPTH} + clamp(44px, 6vh, 76px))`;

export type HorizonProps = {
  edge: "top" | "bottom";
  dark?: "night" | "ink";
  light?: "dawn" | "dusk" | "none";
  from?: "hero" | "stage-top" | "stage-foot";
  /** The band at its deepest, as a CSS length. Keep it inside the padding. */
  depth?: string;
  /** The ink plate's dot lattice, carried into the band at this opacity
   *  (the plate's own `.blueprint-dot` opacity). */
  dots?: number;
};

export function Horizon({ edge, dark = "night", light = "none", from, depth, dots }: HorizonProps) {
  const cls = ["hz", `hz-${edge}`, `hz-${dark}`, `hz-${light}`, from ? `hz-from-${from}` : "", dots ? "hz-dots" : ""].join(" ");
  const vars: Record<string, string> = {};
  if (depth) vars["--hz-d"] = depth;
  if (dots) vars["--hz-dots"] = String(dots);
  return (
    <div
      aria-hidden
      data-xray-skip
      data-hz={edge}
      data-hz-dark={dark}
      className={cls}
      style={Object.keys(vars).length ? (vars as CSSProperties) : undefined}
    >
      <div className="hz-sensor">
        <div className="hz-win">
          <div className="hz-slide">
            <div className={`hz-ground plate-${dark}`} />
          </div>
          <div className="hz-haze" />
          <div className="hz-edge">
            <span className="hz-sun" />
            <span className="hz-ticks" />
            <span className="hz-line" />
          </div>
        </div>
      </div>
    </div>
  );
}
