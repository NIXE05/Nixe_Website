import type { CSSProperties } from "react";

import { SEAL_R, monogram, type Letter } from "./letters";

/**
 * A director's seal: a gold ring and their initials, both strokes that draw themselves (clavis.css, "The directors").
 * The letters sit in a nested <svg>, whose viewport clips them to the cap band the way NIXE's mark is clipped, with no
 * clip-path id to keep unique. Decorative: the name beside it is the text.
 */
export function Seal({ initials, className }: { initials: readonly [Letter, Letter]; className?: string }) {
  const { w, strokes } = monogram(initials);
  const box = SEAL_R + 4;
  return (
    <svg aria-hidden className={`ds-seal ${className ?? ""}`} viewBox={`${-box} ${-box} ${box * 2} ${box * 2}`}>
      <path className="ds-ring" d={`M0 ${-SEAL_R}A${SEAL_R} ${SEAL_R} 0 1 1 0 ${SEAL_R}A${SEAL_R} ${SEAL_R} 0 1 1 0 ${-SEAL_R}`} pathLength={1} />
      <svg className="ds-ink" x={-w / 2 - 12} y={-50} width={w + 24} height={100} viewBox={`-12 0 ${w + 24} 100`}>
        {strokes.map((s, i) => (
          <path key={i} d={s.d} transform={s.x ? `translate(${s.x} 0)` : undefined} strokeWidth={s.w} pathLength={1} style={{ "--i": i } as CSSProperties} />
        ))}
      </svg>
    </svg>
  );
}
