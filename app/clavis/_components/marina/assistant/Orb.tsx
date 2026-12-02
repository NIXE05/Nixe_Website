"use client";

import { useId } from "react";

/**
 * Clavis Assistant's mark, ported from the app (apps/web/src/components/
 * assistant/clavis-orb.tsx on develop): a small sphere of dark glass with a
 * wave of amber light through it. The wave rests unless `active`, when it
 * flows (transform only; assistant.css). Same paths, same fills.
 */
export function Orb({ size = 20, active = false }: { size?: number; active?: boolean }) {
  const id = useId().replace(/:/g, "");
  const wave = "M-100 56 C-83.3 40 -66.7 40 -50 56 C-33.3 72 -16.7 72 0 56 C16.7 40 33.3 40 50 56 C66.7 72 83.3 72 100 56";
  const region = { filterUnits: "userSpaceOnUse", x: -120, y: -60, width: 340, height: 220 } as const;
  return (
    <span aria-hidden className="as-orb" data-active={active || undefined} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <clipPath id={`${id}c`}>
            <circle cx="50" cy="50" r="50" />
          </clipPath>
          <filter id={`${id}w`} {...region}>
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <filter id={`${id}s`} {...region}>
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>
        <g clipPath={`url(#${id}c)`}>
          <rect width="100" height="100" fill="#16110d" />
          <ellipse cx="50" cy="104" rx="66" ry="44" fill="#f0e2c8" opacity="0.6" filter={`url(#${id}w)`} />
          <ellipse cx="50" cy="101" rx="30" ry="14" fill="#fff6e6" opacity="0.55" filter={`url(#${id}w)`} />
          <g className="as-orb-wave">
            <path d={`${wave} L100 130 L-100 130 Z`} fill="#f59e0b" opacity="0.16" filter={`url(#${id}w)`} />
            <path d={wave} fill="none" stroke="#e8890b" strokeWidth="9" opacity="0.6" filter={`url(#${id}w)`} />
            <path d={wave} fill="none" stroke="#ff9a2e" strokeWidth="2.6" opacity="0.65" transform="translate(0 -4)" filter={`url(#${id}s)`} />
            <path d={wave} fill="none" stroke="#ffd27a" strokeWidth="4.5" filter={`url(#${id}s)`} />
            <path d={wave} fill="none" stroke="#fff4dc" strokeWidth="1.6" opacity="0.95" transform="translate(0 -1.5)" />
          </g>
          <path d="M12 38 A40 40 0 0 1 42 10" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.32" filter={`url(#${id}s)`} />
        </g>
        <circle cx="50" cy="50" r="49.3" fill="none" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1.4" />
      </svg>
    </span>
  );
}
