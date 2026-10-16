/**
 * The globe's land: every city in Pico's bundled destination catalogue,
 * loaded from public/apps/pico/globe-cities.json (built by
 * app/pico/_globe/build-cities.mjs from the app's Destinations.json, Natural
 * Earth 10m, public domain). Fetched once per visit, when the globe is about
 * to be seen, and decoded into unit vectors so a frame only rotates them.
 *
 * Sources: pico-ios Pico/Pico/Resources/Destinations.json (238 countries,
 * 3,274 cities), through the generator. The globe's figure block reads its
 * counts from this file; the beat copy in PicoGlobe.tsx types the same two
 * numbers, so change them together if the catalogue changes.
 */
import { unit } from "./sphere";

export type Cities = {
  n: number;
  /** Countries in the same catalogue. */
  countries: number;
  /** Unit vectors, stride 3. Ordered by population class, so each class is
   *  one contiguous run: `start[c]` to `start[c + 1]`. */
  xyz: Float32Array;
  /** Latitude and longitude in degrees, stride 2. */
  ll: Float32Array;
  /** Population class 0..6 (see the generator). */
  cls: Uint8Array;
  start: Int32Array;
  cap: Uint8Array;
  /** Two-letter country code per city. */
  cc: string;
};

type Raw = { n: number; nc: number; lat: number[]; dlon: number[]; p: string; cap: string; cc: string };

const URL = "/apps/pico/globe-cities.json";
let pending: Promise<Cities | null> | null = null;

export function loadCities(): Promise<Cities | null> {
  if (pending) return pending;
  pending = fetch(URL)
    .then((r) => (r.ok ? (r.json() as Promise<Raw>) : null))
    .then((raw) => (raw ? decode(raw) : null))
    .catch(() => {
      pending = null;
      return null;
    });
  return pending;
}

function decode(raw: Raw): Cities {
  const n = raw.n;
  // Undo the delta coding, then order by class (a counting sort).
  const lons = new Float32Array(n);
  const count = new Int32Array(8);
  let lon = 0;
  for (let i = 0; i < n; i++) {
    lon += raw.dlon[i];
    lons[i] = lon / 10;
    count[Math.min(6, Math.max(0, raw.p.charCodeAt(i) - 48)) + 1]++;
  }
  const start = new Int32Array(8);
  for (let c = 1; c < 8; c++) start[c] = start[c - 1] + count[c];
  const at = start.slice();
  const xyz = new Float32Array(n * 3);
  const ll = new Float32Array(n * 2);
  const cls = new Uint8Array(n);
  const cap = new Uint8Array(n);
  let cc = "";
  const codes: string[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const c = Math.min(6, Math.max(0, raw.p.charCodeAt(i) - 48));
    const j = at[c]++;
    const la = raw.lat[i] / 10;
    ll[j * 2] = la;
    ll[j * 2 + 1] = lons[i];
    unit(la, lons[i], xyz, j * 3);
    cls[j] = c;
    cap[j] = raw.cap.charCodeAt(i) === 49 ? 1 : 0;
    codes[j] = raw.cc.slice(i * 2, i * 2 + 2);
  }
  cc = codes.join("");
  return { n, countries: raw.nc, xyz, ll, cls, start, cap, cc };
}
