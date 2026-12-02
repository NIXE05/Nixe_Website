/** The world in Sivaram's act (connected.ts), as plain numbers, so the tests read the same ones the globe draws. */

export type V3 = [number, number, number];
const D = Math.PI / 180;

/** A point on the unit sphere: longitude 0 faces +z, north is +y. */
export function unitOf(lat: number, lon: number): V3 {
  return [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)];
}

export const angle = (a: V3, b: V3) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/**
 * Coimbatore, where GreenECM Technologies is, and the three places his bio says it has clients: India, Europe and
 * the US. Each arc ends in the middle of its region, not on a city, because the bio names no city.
 */
export const HOME = { lat: 11.0, lon: 76.96 };
export const REGIONS = [
  { name: "India", lat: 22.5, lon: 79.0 },
  { name: "Europe", lat: 48.5, lon: 9.0 },
  { name: "the US", lat: 39.0, lon: -96.5 },
] as const;

const EUROPE = new Set(
  "AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK".split(" "),
);

/** Which of his client regions a city is in: 1 India, 2 Europe (with Russia west of the Urals), 3 the US, 0 none. */
export function regionOf(cc: string, lon: number): 0 | 1 | 2 | 3 {
  if (cc === "IN") return 1;
  if (EUROPE.has(cc) || (cc === "RU" && lon < 60)) return 2;
  if (cc === "US") return 3;
  return 0;
}

/**
 * An arc from a to b: n points along the great circle, lifted off the surface, most at the middle and more the
 * further it goes. Unit-sphere coordinates, stride 3.
 */
export function arcPoints(a: V3, b: V3, n: number): Float32Array {
  const om = angle(a, b);
  const s = Math.sin(om) || 1;
  const lift = 0.05 + 0.32 * (om / Math.PI);
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const ka = Math.sin((1 - t) * om) / s;
    const kb = Math.sin(t * om) / s;
    const h = 1 + lift * Math.sin(Math.PI * t);
    for (let j = 0; j < 3; j++) out[i * 3 + j] = (ka * a[j] + kb * b[j]) * h;
  }
  return out;
}
