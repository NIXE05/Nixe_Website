#!/usr/bin/env node
/**
 * Builds public/apps/pico/globe-cities.json, the dot field the /pico globe
 * draws its land from: every city Pico ships with, and nothing else.
 *
 * Source: the app's own bundled catalogue, Pico/Pico/Resources/Destinations.json
 * in the pico-ios repo (238 countries and 3,274 cities from Natural Earth 10m,
 * public domain, built there by Tools/destinations/build_destinations.py).
 * Re-run this whenever that file changes:
 *
 *   node app/pico/_globe/build-cities.mjs \
 *     ~/Developer/nixe/internal/pico-ios/Pico/Pico/Resources/Destinations.json
 *
 * Output, about 11 KB gzipped (the site serves it compressed):
 *
 *   n     number of cities (3,274) and nc, the number of countries (238),
 *         both counted from the source, so the page's figures are measured
 *   lat   latitude in tenths of a degree, one per city
 *   dlon  longitude in tenths of a degree, delta-coded: the cities are sorted
 *         west to east, so each entry is the step from the one before
 *   p     one digit per city, its population class: 0 under 100k, then one
 *         step per half decade (1: 100k+, 2: 316k+, 3: 1M+, 4: 3.16M+,
 *         5: 10M+, 6: 31.6M+)
 *   cap   one digit per city, 1 for a capital
 *   cc    two letters per city, its ISO country code
 *
 * Names are left out on purpose: they would triple the file, and the drawing
 * names only the handful of places it labels (see app/pico/_globe/trips.ts).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const src = process.argv[2];
if (!src) {
  console.error("usage: node app/pico/_globe/build-cities.mjs <path to Destinations.json>");
  process.exit(1);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, "../../../public/apps/pico/globe-cities.json");

const d = JSON.parse(fs.readFileSync(src, "utf8"));
const cities = [...d.cities].sort((a, b) => {
  const la = Math.round(a.lon * 10);
  const lb = Math.round(b.lon * 10);
  return la - lb || Math.round(a.lat * 10) - Math.round(b.lat * 10);
});

const lat = [];
const dlon = [];
let p = "";
let cap = "";
let cc = "";
let prev = 0;
for (const c of cities) {
  const lo = Math.round(c.lon * 10);
  lat.push(Math.round(c.lat * 10));
  dlon.push(lo - prev);
  prev = lo;
  const cls = Math.floor(Math.log10(Math.max(1, c.p)) * 2) - 9;
  p += String(Math.min(6, Math.max(0, cls)));
  cap += c.cap ? "1" : "0";
  cc += (c.c ?? "--").slice(0, 2).toUpperCase().padEnd(2, "-");
}

const json = JSON.stringify({
  v: 1,
  src: d.source,
  n: cities.length,
  nc: d.countries.length,
  lat,
  dlon,
  p,
  cap,
  cc,
});
fs.writeFileSync(out, json);
console.log(`${cities.length} cities, ${d.countries.length} countries → ${path.relative(process.cwd(), out)} (${json.length} bytes)`);
