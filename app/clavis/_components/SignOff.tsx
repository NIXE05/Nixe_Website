import { Plate } from "@/components/Plate";

import { INK, MARK_H, MARK_W } from "@/lib/mark";

import { AHG_LOGO } from "./content";
import { Crafts } from "./team/Crafts";

/**
 * The close of /clavis: the people behind Clavis, each revealed by their own craft (team/Crafts.tsx, 2026-12-01),
 * ending on their partnership, "A NIXE × AHG partnership" (the owner, 2026-11-19; it was "Clavis + AHG"). In the
 * finale NIXE's mark draws itself stroke by stroke (lib/mark.ts, the strokes the cold open drafts), a gold cross joins
 * it, and AHG's logo comes up beside it: AHG's own file (2026-11-20), cropped to the logo, white lettering for the ink
 * plate (public/apps/clavis/brand/ahg-logo.png). Then the line rises under them (clavis.css, "The close").
 *
 * The plate is pinned (the nav stays while it covers the screen) and must never take `overflow: hidden`, which
 * would break the stage's sticky pin.
 */
/** The lockup in NIXE's mark units: the mark is 345 × 100; the cross and AHG's crest stand on its middle line. */
const CROSS = { x: 445, y: 50, r: 26 };
const CREST = { x: 545, h: 250 };

export function ClavisSignOff() {
  return (
    <Plate id="co-developed" tone="ink" bare pinned>
      <h2 className="sr-only">The people behind Clavis, and their partnership</h2>
      <Crafts
        lockup={
          <>
            <svg aria-hidden className="cs-lockup" viewBox={`-20 ${50 - CREST.h / 2 - 10} ${CREST.x + CREST.h * (446 / 440) + 40} ${CREST.h + 20}`}>
              <defs>
                <clipPath id="cs-band">
                  <rect x={-10} y={0} width={MARK_W + 20} height={MARK_H} />
                </clipPath>
              </defs>
              <g className="cs-nixe" clipPath="url(#cs-band)">
                {INK.map((k, i) => (
                  <path key={k.d} d={k.d} strokeWidth={k.w} pathLength={1} style={{ ["--i" as string]: i }} />
                ))}
              </g>
              <g className="cs-plus" transform={`rotate(45 ${CROSS.x} ${CROSS.y})`}>
                <line x1={CROSS.x - CROSS.r} y1={CROSS.y} x2={CROSS.x + CROSS.r} y2={CROSS.y} pathLength={1} />
                <line x1={CROSS.x} y1={CROSS.y - CROSS.r} x2={CROSS.x} y2={CROSS.y + CROSS.r} pathLength={1} />
              </g>
              <image className="cs-logo" href={AHG_LOGO} x={CREST.x} y={50 - CREST.h / 2} height={CREST.h} width={CREST.h * (446 / 440)} />
            </svg>
            <p className="cs-line">A NIXE × AHG partnership</p>
          </>
        }
      />
    </Plate>
  );
}
