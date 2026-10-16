"use client";

import { useEffect, useRef, type CSSProperties } from "react";

/**
 * SEAM: how Regia's light plates meet its dark ones. The house lights.
 *
 * Regia's plates keep a venue's hours. The night plates are the evening, the
 * hall lit for its function (THE HALL draws its lamps as hot points on the
 * walls); the paper and bone plates are the office by day, where the bills
 * and the books are done. So where a dark plate meets a light one there is
 * no hard edge. The dark carries on into the light plate's band at that edge
 * and the scroll moves it, so the two plates never meet on screen, and its
 * edge is a row of house lights: a lit copper line carrying lamps on the
 * hero grid's 160px pitch, each throwing a scallop of warm light onto the
 * paper, the way wall-washers light a hall's walls.
 *
 * It lives INSIDE the light plate (first child, z-index -1: over the plate's
 * ground and watermark, under its copy) and paints the neighbour's dark over
 * the plate's own padding:
 *
 *   <Seam edge="top" />     The dark plate above carries on into this plate's
 *                           top band and drains back up into the boundary as
 *                           the plate rises: the lights coming up. Gone when
 *                           the boundary reaches the top of the screen.
 *   <Seam edge="bottom" />  The dark plate below rises into this plate's foot
 *                           as the boundary comes up the screen: the lights
 *                           going down for the evening.
 *
 *   dark   "night" | "ink"      the neighbour's tone (its ground and lattice)
 *   from   "hall" | "cta"       the neighbour's edge, when it is not its plain
 *                               ground: the band continues that plate's
 *                               vignette along the boundary (regia.css,
 *                               `.rg-seam-from-*`), so the boundary draws no
 *                               line
 *   dots                        carry the ink plate's dot lattice, in phase
 *
 * The band stays inside the plate's padding (SEAM_PAD opens it up); only the
 * lamps' light reaches past it, under the copy.
 *
 * MECHANICS. CSS scroll-driven animations (regia.css, "SEAMS"). A SENSOR, an
 * empty box one viewport tall whose top is the boundary, declares a view
 * timeline; its `entry` range is exactly the boundary travelling from the
 * bottom of the screen to the top. The band is a slider: a clipped box
 * translated one way with its ground counter-translated inside it, so the
 * dark stays registered to the plate while its edge moves. Transforms and
 * opacity only: no script per frame, no layout read, no repaint. The only
 * script is a ResizeObserver that phases the ink's dot lattice.
 *
 * Without scroll-driven animations (Firefox; Safari before 26), and under
 * reduced motion, it is still: the band at its full depth, the lamps lit.
 * X-ray hides it (each plate is its own sheet there). The nav reads where
 * the dark is from `data-rg-seam` (RegiaNav.tsx), with the same arithmetic.
 */

/** The band at its deepest (regia.css `--sm-d` defaults to the same). */
export const SEAM_DEPTH = "clamp(56px, 10vh, 120px)";
/** Padding for a plate edge that carries a seam: the band, plus air
 *  between the lamps and the plate's first or last line of copy. */
export const SEAM_PAD = `calc(${SEAM_DEPTH} + clamp(44px, 6vh, 76px))`;

/** The ink plate's dot lattice pitch (globals.css `.blueprint-dot`). */
const DOT_PITCH = 32;

export function Seam({
  edge,
  dark = "night",
  from,
  dots,
}: {
  edge: "top" | "bottom";
  dark?: "night" | "ink";
  from?: "hall" | "cta";
  dots?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // A band BELOW the dotted plate continues its lattice from that plate's
  // foot, whose phase depends on the plate's height. Measured on resize only.
  useEffect(() => {
    if (!dots || edge !== "top") return;
    const el = ref.current;
    const above = el?.parentElement?.previousElementSibling as HTMLElement | null;
    if (!el || !above) return;
    const set = () => {
      const h = above.getBoundingClientRect().height;
      el.style.setProperty("--sm-dot-y", `${-(h % DOT_PITCH)}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(above);
    return () => ro.disconnect();
  }, [dots, edge]);

  const cls = [
    "rg-seam",
    `rg-seam-${edge}`,
    `rg-seam-${dark}`,
    from ? `rg-seam-from-${from}` : "",
    dots ? "rg-seam-dots" : "",
  ].join(" ");

  return (
    <div
      ref={ref}
      aria-hidden
      data-xray-skip
      data-rg-seam={edge}
      className={cls}
      style={{ "--sm-d": SEAM_DEPTH } as CSSProperties}
    >
      <div className="rg-seam-sensor">
        <div className="rg-seam-win">
          <div className="rg-seam-slide">
            <div className={`rg-seam-ground plate-${dark}`} />
          </div>
          <div className="rg-seam-edge">
            <span className="rg-seam-wash" />
            <span className="rg-seam-line" />
            <span className="rg-seam-lamps" />
          </div>
        </div>
      </div>
    </div>
  );
}
