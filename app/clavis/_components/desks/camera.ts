/* The camera over a capture of the app (01 What it runs, desks/DeskScreen.tsx).
   Everything is in the capture's own pixels: the four screens are 2400 × 1500. */

export const CAP = { w: 2400, h: 1500 } as const;

/** A part of a capture, in its pixels. */
export type Rect = { x: number; y: number; w: number; h: number };

/** translate(tx, ty) scale(s) about the window's top left, with tx and ty as fractions of the window. */
export type Shot = { s: number; tx: number; ty: number };

/** The shot that frames `r` as large as `zmax` allows (with a margin, `fill`), centred on it,
 *  and never showing past the capture's edges. No rect is the whole screen. */
export function frame(r: Rect | null, zmax: number, fill = 0.9): Shot {
  if (!r) return { s: 1, tx: 0, ty: 0 };
  const s = Math.min(zmax, Math.max(1, fill / Math.max(r.w / CAP.w, r.h / CAP.h)));
  const keep = (t: number) => Math.min(0, Math.max(1 - s, t));
  return { s, tx: keep(0.5 - s * ((r.x + r.w / 2) / CAP.w)), ty: keep(0.5 - s * ((r.y + r.h / 2) / CAP.h)) };
}

export const transformOf = ({ s, tx, ty }: Shot) => `translate(${(tx * 100).toFixed(3)}%, ${(ty * 100).toFixed(3)}%) scale(${s.toFixed(4)})`;

/** A box placed in capture pixels, as percentages of the screen. */
export const box = (x: number, y: number, w?: number, h?: number) => ({
  left: `${(x / CAP.w) * 100}%`,
  top: `${(y / CAP.h) * 100}%`,
  ...(w === undefined ? {} : { width: `${(w / CAP.w) * 100}%` }),
  ...(h === undefined ? {} : { height: `${(h / CAP.h) * 100}%` }),
});

/** A length in the capture's pixels (--u is one of them, in desks.css). */
export const u = (n: number) => `calc(${n} * var(--u))`;

/** Inside a drawn panel, a box in the capture's pixels from the panel's corner. */
export const at = (x: number, y: number, w?: number, h?: number) => ({ left: u(x), top: u(y), width: w === undefined ? undefined : u(w), height: h === undefined ? undefined : u(h) });
