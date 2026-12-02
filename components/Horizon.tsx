import type { CSSProperties } from "react";

/**
 * HORIZON: how a light plate meets a dark one, on /clavis and (since 2026-11-19) the NIXE homepage. The owner chose
 * "Sunrise + glow" from a preview built on @juli_fella's horizon reel; the light's colours are the theme's
 * (app/styles/horizon.css: NIXE's blue, Clavis's amber).
 *
 * The page keeps the hotel's hours: one night at Clavis Hotel, then the working day in the light plates. So a dark
 * plate never meets a light one at a straight edge. The dark carries on into the light plate as the curved limb of a
 * planet, and the scroll lifts it away:
 *
 *   sun   a thin gold rim on the limb and a sunrise under it, amber into coral into rose, dissolving into the paper.
 *         The night's end above 01 (sunrise), and the close below 06 (the same light, as dusk).
 *   glow  the same limb with a soft edge and a faint amber light: the seams in between, so the sunrise stays the
 *         page's one big moment.
 *
 *   <Horizon edge="top" kind="sun" />                The dark plate above lifts out of this plate's top as it rises.
 *   <Horizon edge="bottom" dark="ink" kind="glow" /> The dark plate below rises into this plate's foot.
 *
 * It lives INSIDE the light plate (z-index -1: over its ground, under its copy). The plates beside it open their
 * padding a little (HZ_PAD) so the light's last glow stays clear of their first and last lines.
 *
 * MECHANICS. One element per seam: a huge ellipse whose radial gradient is the dark plate's own ground (it carries
 * that plate's tone class), then the light, then nothing. A CSS scroll-driven animation moves it: a SENSOR one
 * viewport tall, its top on the boundary, declares a view timeline whose `entry` range is the boundary travelling up
 * the screen; the ellipse translates and narrows (the curve pinches as it goes). Transforms only, in a clipped
 * window: no script, no layout read, no repaint. Without scroll-driven animations (Firefox; Safari before 26) and under
 * reduced motion it rests where it ends: the light under the boundary, no dark past it. X-ray hides it. The nav reads
 * how far the dark reaches from `.hz-reach` (ClavisNav.tsx), with the same arithmetic.
 */

/** Padding for a plate edge that carries a horizon: room for the light's last glow before the copy. */
export const HZ_PAD = "calc(clamp(60px, 11vh, 140px) + clamp(44px, 6vh, 76px))";

export type HorizonProps = {
  edge: "top" | "bottom";
  dark?: "night" | "ink";
  kind?: "sun" | "glow";
  /** The dark's colour where the plate it continues does not end on its plain ground (a CSS colour; NIXE's hero ends
      on its lit floor, daylight.css `--hero-foot`). */
  from?: string;
};

export function Horizon({ edge, dark = "night", kind = "glow", from }: HorizonProps) {
  return (
    <div aria-hidden data-xray-skip data-hz={edge} data-hz-dark={dark} className={`hz hz-${edge}`}>
      <div className="hz-sensor">
        <span className="hz-reach" />
        <div className="hz-win">
          <div className={`hz-orb hz-${kind} plate-${dark}`} style={from ? ({ "--hz-dark": from } as CSSProperties) : undefined} />
        </div>
      </div>
    </div>
  );
}
