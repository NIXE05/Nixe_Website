/**
 * THE GLOBE. Pico's trips drawn the way the app draws them, as a luminous
 * blueprint on the page's night:
 *
 *   the limb, plotted        a circle drawn by a plotter head
 *   the graticule            meridians and parallels every 15°, drafted in
 *   the land                 no coastline: the 3,274 cities Pico ships with,
 *                            printed by a compass circle opening from one
 *                            point. Dense where the catalogue is dense, so
 *                            the continents appear the way a coast does at
 *                            night
 *   home                     a ring, on the country of the main currency
 *   the paths                one per trip, from home, in the style it was
 *                            travelled: flights arc over the earth, ground
 *                            modes run along it, a train dashed
 *   the pins                 only where a trip goes
 *
 * Sources: app/pico/_globe/trips.ts (the trips, home, path styles, tour) and
 * app/pico/_globe/cities.ts (the catalogue). Every label below is one of
 * those facts or a figure measured from them; the figure block says the
 * trips are the app's demo book.
 *
 * Everything is immediate mode: a frame is a pure function of the camera,
 * the build progress and the time, so scrolling back un-builds it. Geometry
 * is precomputed once; a frame allocates nothing but label sprites (cached).
 */
import type { Cities } from "./cities";
import type { GlobePainter } from "./paint";
import { DEG, Ortho, arcPoints, hidden, smallCircle } from "./sphere";
import { BY, HOME, STYLE, TRIPS, km } from "./trips";

export type GlobeFrame = {
  p: GlobePainter;
  cam: Ortho;
  cities: Cities | null;
  /** Seconds, for idle life. */
  t: number;
  /** Build progress of each layer, 0..1. */
  limb: number;
  grid: number;
  print: number;
  home: number;
  /** Per trip (TRIPS order): how much of its path is drawn, 0..1. */
  path: Float32Array;
  /** Per trip: a pulse, 0..1, while the tour holds on it. */
  ping: Float32Array;
  /** The home ring's pulse, 0..1. */
  homePing: number;
  /** Which callouts are up (alphas). */
  homeLabel: number;
  tripLabel: number;
  legend: number;
  /** Overall plot progress for the figure block, 0..1; NaN hides it. */
  plot: number;
  /** Pointer in canvas px; NaN when there is none. */
  mx: number;
  my: number;
  xray: boolean;
  compact: boolean;
  /** Right edge for the figure block and the legend, canvas px. */
  edge: number;
  top: number;
  bottom: number;
  /** Where the callout column starts, canvas px; NaN puts callouts beside
   *  their pins instead (narrow stages). */
  calloutX: number;
};

/* ─── Precomputed geometry ─────────────────────────────────── */

type GridLine = { o: number; n: number; w: number };
const GRID_STEP = 15;
const GRID: { pts: Float32Array; lines: GridLine[] } = (() => {
  const pts: number[] = [];
  const lines: GridLine[] = [];
  // Meridians, pole to pole.
  for (let lon = -180; lon < 180; lon += GRID_STEP) {
    const o = pts.length / 3;
    let n = 0;
    for (let lat = -90; lat <= 90; lat += 5) {
      const la = lat * DEG;
      const lo = lon * DEG;
      pts.push(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo));
      n++;
    }
    lines.push({ o, n, w: lon === 0 ? 1.6 : 1 });
  }
  // Parallels.
  for (let lat = -75; lat <= 75; lat += GRID_STEP) {
    const o = pts.length / 3;
    let n = 0;
    for (let lon = -180; lon <= 180; lon += 5) {
      const la = lat * DEG;
      const lo = lon * DEG;
      pts.push(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo));
      n++;
    }
    lines.push({ o, n, w: lat === 0 ? 1.9 : 1 });
  }
  return { pts: new Float32Array(pts), lines };
})();
const GRID_V = new Float32Array(GRID.pts.length);

const PATH_N = 97;
const PATHS = TRIPS.map((t) => {
  const s = STYLE[t.mode];
  return arcPoints([HOME.lat, HOME.lon], [t.lat, t.lon], PATH_N, s.lift, s.surface);
});
const PATH_V = new Float32Array(PATH_N * 3);
/** The construction under each path: the same great circle on the ground. */
const GUIDES = TRIPS.map((t) => arcPoints([HOME.lat, HOME.lon], [t.lat, t.lon], PATH_N, 0, 1));

const RING_N = 48;
const HOME_RING = smallCircle(HOME.lat, HOME.lon, 0.034, RING_N, 1.002);
const PIN_RIM = TRIPS.map((t) => smallCircle(t.lat, t.lon, 0.03, RING_N, 1.003));
const RING_V = new Float32Array((RING_N + 1) * 3);

const LABEL = TRIPS.map((t) => ({
  a: `${t.place} · ${t.country}`.toUpperCase(),
  b: `${t.name} · ${BY[t.mode]}`.toUpperCase(),
  c: `From ${HOME.name} · ${km(t)} · ${t.total}`.toUpperCase(),
}));

/**
 * The print spreads from one point, a compass circle opening across the
 * sphere: the place at the centre of the view when the land starts to print
 * (the camera's first keys, app/pico/_globe/story.ts).
 */
const PRINT_LAT = 21;
const PRINT_LON = 33;
const PRINT_N = 96;
const PRINT_RING = new Float32Array((PRINT_N + 1) * 3);
/** Each city's distance from the print's origin, degrees (per catalogue). */
let printD = new Float32Array(0);
let printFor: Cities | null = null;
function printDistances(C: Cities): Float32Array {
  if (printFor === C) return printD;
  const la = PRINT_LAT * DEG;
  const lo = PRINT_LON * DEG;
  const ox = Math.cos(la) * Math.sin(lo);
  const oy = Math.sin(la);
  const oz = Math.cos(la) * Math.cos(lo);
  printD = new Float32Array(C.n);
  for (let i = 0; i < C.n; i++) {
    const d = C.xyz[i * 3] * ox + C.xyz[i * 3 + 1] * oy + C.xyz[i * 3 + 2] * oz;
    printD[i] = Math.acos(Math.max(-1, Math.min(1, d))) / DEG;
  }
  printFor = C;
  return printD;
}
/** The print's radius in degrees: quick across the near side, which is the
 *  part anyone sees, then on round the back. */
const printRadius = (t: number) => 180 * (1 - Math.pow(1 - t, 1.6));

/* ─── Scratch ─────────────────────────────────────────────── */

const Q = new Float32Array(3);
let CITY_V = new Float32Array(0);
/** How many cities the print has reached, for the figure block. */
let printed = 0;
const CLS_SIZE = [1.2, 1.45, 1.8, 2.25, 2.75, 3.25, 3.7];
const CLS_A = [0.52, 0.64, 0.78, 0.92, 1, 1, 1];
const DEPTHS = 4;
const pinXY = new Float32Array(TRIPS.length * 3);

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Depth cue: the limb dims, the centre reads at full strength. */
const cue = (z: number) => 0.34 + 0.66 * Math.sqrt(z < 0 ? 0 : z);

/* ─── The frame ───────────────────────────────────────────── */

export function drawGlobe(f: GlobeFrame): void {
  const { p, cam } = f;
  const { cx, cy, R } = cam;
  const X = f.xray;

  // Atmosphere: light hugging the limb, before anything else.
  p.atmosphere(cx, cy, R, 0.62 * smooth(f.limb));

  drawGrid(f);
  drawLimb(f);
  drawCities(f);
  drawGuides(f);
  drawPaths(f);
  drawHome(f);
  drawPins(f);
  drawCallouts(f);
  drawLegend(f);
  drawFigure(f);
  drawReadout(f);

  if (X) drawXray(f);
}

function drawLimb(f: GlobeFrame): void {
  const { p, cam } = f;
  const t = f.limb;
  if (t <= 0) return;
  const a0 = -Math.PI / 2;
  const a1 = a0 + Math.PI * 2 * t;
  p.arcPath(cam.cx, cam.cy, cam.R, a0, a1, 0.9, 1.25, false, 1);
  if (t < 1) {
    p.head(cam.cx + Math.cos(a1) * cam.R, cam.cy + Math.sin(a1) * cam.R, 1);
  } else {
    // Quarter ticks on the limb: the drawing's registration.
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      p.line(cam.cx + c * (cam.R + 6), cam.cy + s * (cam.R + 6), cam.cx + c * (cam.R + 16), cam.cy + s * (cam.R + 16), 0.55, 1, false, 0);
    }
  }
}

function drawGrid(f: GlobeFrame): void {
  const { p, cam } = f;
  if (f.grid <= 0) return;
  cam.view(GRID.pts, GRID.pts.length / 3, GRID_V);
  const L = GRID.lines.length;
  // Bucketed by depth, so the whole graticule is a handful of strokes.
  const buckets = f.xray ? 5 : 4;
  for (let b = 0; b < buckets; b++) {
    // Bucket 4 (X-ray only) is the far side.
    const far = b === 4;
    const z0 = far ? -1 : b / 4;
    const z1 = far ? 0 : (b + 1) / 4;
    for (const heavy of [false, true]) {
      p.open(false);
      let any = false;
      for (let li = 0; li < L; li++) {
        const line = GRID.lines[li];
        if ((line.w > 1) !== heavy) continue;
        // Each line drafts in on its own beat.
        const s = (li / L) * 0.55;
        const lt = clamp01((f.grid - s) / 0.45);
        if (lt <= 0) continue;
        const m = Math.max(1, Math.floor(lt * (line.n - 1)));
        for (let i = 0; i < m; i++) {
          const o = (line.o + i) * 3;
          const za = GRID_V[o + 2];
          const zb = GRID_V[o + 5];
          const zm = (za + zb) / 2;
          if (zm < z0 || zm >= z1) continue;
          if (!far && (za < 0 || zb < 0)) continue;
          p.mv(cam.sx(GRID_V[o]), cam.sy(GRID_V[o + 1]));
          p.ln(cam.sx(GRID_V[o + 3]), cam.sy(GRID_V[o + 4]));
          any = true;
        }
      }
      if (!any) continue;
      const base = far ? 0.07 : 0.1 + 0.14 * ((b + 0.5) / 4);
      p.stroke(base * (heavy ? 1.9 : 1), heavy ? 1.1 : 0.9, false, 0);
    }
  }
}

function drawCities(f: GlobeFrame): void {
  const C = f.cities;
  if (!C || f.print <= 0) return;
  const { p, cam } = f;
  if (CITY_V.length !== C.xyz.length) CITY_V = new Float32Array(C.xyz.length);
  cam.view(C.xyz, C.n, CITY_V);
  const D = printDistances(C);
  const cap = f.print >= 1 ? 999 : printRadius(f.print);
  let n = 0;
  if (cap >= 180) n = C.n;
  else for (let i = 0; i < C.n; i++) if (D[i] <= cap) n++;
  printed = n;
  const k = Math.max(0.72, Math.min(1.15, cam.R / 320));
  const c = p.c;
  const g = p.g;
  const A = p.alpha;
  const pal = p.pal;

  // Bucketed by class and depth: two fills per bucket, crisp and glow. The
  // catalogue is ordered by class, so each class is one short run.
  for (let cls = 0; cls < 7; cls++) {
    const s = CLS_SIZE[cls] * k;
    const hot = cls >= 4;
    const i0 = C.start[cls];
    const i1 = C.start[cls + 1];
    if (i1 <= i0) continue;
    for (let d = 0; d < DEPTHS; d++) {
      const z0 = d / DEPTHS;
      const z1 = (d + 1) / DEPTHS;
      c.beginPath();
      const glow = cls >= 1;
      if (glow) g.beginPath();
      let any = false;
      for (let i = i0; i < i1; i++) {
        const z = CITY_V[i * 3 + 2];
        if (z < z0 || z >= z1 || z <= 0.015) continue;
        if (D[i] > cap) continue;
        const x = cam.sx(CITY_V[i * 3]);
        const y = cam.sy(CITY_V[i * 3 + 1]);
        c.rect(x - s / 2, y - s / 2, s, s);
        if (glow) g.rect(x - s * 1.6, y - s * 1.6, s * 3.2, s * 3.2);
        any = true;
      }
      if (!any) continue;
      const a = CLS_A[cls] * cue((z0 + z1) / 2) * A;
      c.globalAlpha = Math.min(1, a);
      c.fillStyle = hot ? pal.hot : pal.lit;
      c.fill();
      if (glow) {
        g.globalAlpha = Math.min(1, a * (cls >= 4 ? 0.8 : cls >= 2 ? 0.55 : 0.36));
        g.fillStyle = hot ? pal.glowHot : pal.glowCool;
        g.fill();
      }
    }
  }

  // The print: a compass circle opening across the sphere, lighting what it
  // passes. Fresh ink burns hot for a few degrees inside it.
  if (cap > 0 && cap < 180) {
    const band = 9;
    c.beginPath();
    let any = false;
    for (let i = 0; i < C.n; i++) {
      const dl = cap - D[i];
      if (dl < 0 || dl > band) continue;
      const z = CITY_V[i * 3 + 2];
      if (z <= 0.015) continue;
      const s = (CLS_SIZE[C.cls[i]] * k + 1.4) * (1 - dl / band);
      c.rect(cam.sx(CITY_V[i * 3]) - s / 2, cam.sy(CITY_V[i * 3 + 1]) - s / 2, s, s);
      any = true;
    }
    if (any) {
      c.globalAlpha = 0.95 * A;
      c.fillStyle = pal.hot;
      c.fill();
    }
    // The circle itself, on the near side, with the plotter head riding its
    // brightest point.
    writeSmallCircle(PRINT_LAT, PRINT_LON, cap * DEG, PRINT_N, PRINT_RING);
    cam.view(PRINT_RING, PRINT_N + 1, PRINT_RING);
    p.open(true);
    let pen = false;
    let hx = NaN;
    let hy = NaN;
    let hz = -1;
    for (let i = 0; i <= PRINT_N; i++) {
      const o = i * 3;
      const z = PRINT_RING[o + 2];
      if (z <= 0) {
        pen = false;
        continue;
      }
      const x = cam.sx(PRINT_RING[o]);
      const y = cam.sy(PRINT_RING[o + 1]);
      if (!pen) p.mv(x, y);
      else p.ln(x, y);
      pen = true;
      if (z > hz) {
        hz = z;
        hx = x;
        hy = y;
      }
    }
    const fade = 1 - smooth(clamp01((cap - 120) / 60));
    p.stroke(0.8 * fade, 1.2, true, 1.1);
    if (hx === hx) p.head(hx, hy, fade);
  }
}

/** smallCircle without the allocation, for the print's moving ring. */
function writeSmallCircle(lat: number, lon: number, r: number, n: number, out: Float32Array): void {
  const la = lat * DEG;
  const lo = lon * DEG;
  const cx = Math.cos(la) * Math.sin(lo);
  const cy = Math.sin(la);
  const cz = Math.cos(la) * Math.cos(lo);
  const ex = Math.cos(lo);
  const ez = -Math.sin(lo);
  const nx = -Math.sin(la) * Math.sin(lo);
  const ny = Math.cos(la);
  const nz = -Math.sin(la) * Math.cos(lo);
  const cr = Math.cos(r);
  const sr = Math.sin(r);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    out[i * 3] = cx * cr + (ex * ct + nx * st) * sr;
    out[i * 3 + 1] = cy * cr + ny * st * sr;
    out[i * 3 + 2] = cz * cr + (ez * ct + nz * st) * sr;
  }
}

/** Faint ground construction under each path while it is being drawn. */
function drawGuides(f: GlobeFrame): void {
  const { p, cam } = f;
  for (let ti = 0; ti < TRIPS.length; ti++) {
    const pt = f.path[ti];
    if (pt <= 0 || pt >= 1) continue;
    const a = 0.22 * Math.min(1, pt * 6) * (1 - smooth(clamp01((pt - 0.7) / 0.3)));
    cam.view(GUIDES[ti], PATH_N, PATH_V);
    p.open(false);
    let pen = false;
    for (let i = 0; i < PATH_N; i++) {
      const o = i * 3;
      if (PATH_V[o + 2] <= 0 || i % 2 === 1) {
        pen = false;
        continue;
      }
      const x = cam.sx(PATH_V[o]);
      const y = cam.sy(PATH_V[o + 1]);
      if (!pen) p.mv(x, y);
      else p.ln(x, y);
      pen = true;
    }
    p.stroke(a, 0.8, false, 0);
  }
}

/** Screen-space line style per mode (GlobeArc.Style: a flight and a car are
 *  solid, a train is dashed three on one off, a ship dotted). */
const DASH: Record<string, number[] | null> = {
  flight: null,
  car: null,
  train: [7.5, 2.5],
  ship: [0.1, 4.6],
};
const TIP_N = 7;
const TIP = new Float32Array(TIP_N * 2);

function drawPaths(f: GlobeFrame): void {
  const { p, cam } = f;
  for (let ti = 0; ti < TRIPS.length; ti++) {
    const pt = f.path[ti];
    pinXY[ti * 3 + 2] = 0;
    if (pt <= 0) continue;
    const mode = TRIPS[ti].mode;
    cam.view(PATHS[ti], PATH_N, PATH_V);
    const flight = mode === "flight";
    const fEnd = pt * (PATH_N - 1);
    const last = Math.ceil(fEnd);
    // Two runs: what faces the viewer, and (a flight only) the part lifted
    // past the limb behind the sphere, which reads as construction.
    for (const front of [true, false]) {
      if (!front && !flight) continue;
      p.open(true);
      let pen = false;
      let zs = 0;
      let zn = 0;
      for (let i = 0; i <= last; i++) {
        const u = i > fEnd ? fEnd : i;
        const j = Math.min(PATH_N - 2, Math.floor(u));
        const r = u - j;
        const o = j * 3;
        const vx = PATH_V[o] + (PATH_V[o + 3] - PATH_V[o]) * r;
        const vy = PATH_V[o + 1] + (PATH_V[o + 4] - PATH_V[o + 1]) * r;
        const vz = PATH_V[o + 2] + (PATH_V[o + 5] - PATH_V[o + 2]) * r;
        const behind = vz < 0;
        const show = front ? !behind : behind && !hidden(vx, vy, vz);
        if (!show) {
          pen = false;
          continue;
        }
        const x = cam.sx(vx);
        const y = cam.sy(vy);
        if (!pen) p.mv(x, y);
        else p.ln(x, y);
        pen = true;
        zs += vz;
        zn++;
      }
      if (!zn) continue;
      if (front) {
        p.dash(DASH[mode]);
        const z = zs / zn;
        p.stroke(0.95 * (flight ? 0.7 + 0.3 * clamp01(z * 2) : cue(z)), flight ? 1.25 : mode === "ship" ? 2.2 : 1.5, false, 0.55);
      } else {
        p.dash([2, 4]);
        p.stroke(0.3, 1, false, 0);
      }
      p.dash(null);
    }
    // Fresh ink: the last stretch burns hot while the pen is still on it.
    if (pt < 1) {
      let n = 0;
      let tipX = NaN;
      let tipY = NaN;
      for (let k = TIP_N - 1; k >= 0; k--) {
        const u = Math.max(0, fEnd - k * 0.9);
        const j = Math.min(PATH_N - 2, Math.floor(u));
        const r = u - j;
        const o = j * 3;
        const vx = PATH_V[o] + (PATH_V[o + 3] - PATH_V[o]) * r;
        const vy = PATH_V[o + 1] + (PATH_V[o + 4] - PATH_V[o + 1]) * r;
        const vz = PATH_V[o + 2] + (PATH_V[o + 5] - PATH_V[o + 2]) * r;
        if (vz < 0 && (!flight || hidden(vx, vy, vz))) continue;
        TIP[n * 2] = cam.sx(vx);
        TIP[n * 2 + 1] = cam.sy(vy);
        tipX = TIP[n * 2];
        tipY = TIP[n * 2 + 1];
        n++;
      }
      if (n > 1) {
        p.open(true);
        p.mv(TIP[0], TIP[1]);
        for (let k = 1; k < n; k++) p.ln(TIP[k * 2], TIP[k * 2 + 1]);
        p.stroke(1, 1.5, true, 0.9);
      }
      if (tipX === tipX) p.head(tipX, tipY, 1);
    }
  }
}

function ringAt(f: GlobeFrame, src: Float32Array, a: number, width: number, hot: boolean, t = 1, glow = 0.8): boolean {
  const { p, cam } = f;
  cam.view(src, RING_N + 1, RING_V);
  const m = Math.max(1, Math.floor(t * RING_N));
  p.open(glow > 0);
  let pen = false;
  let any = false;
  let zs = 0;
  for (let i = 0; i <= m; i++) {
    const o = i * 3;
    if (RING_V[o + 2] <= 0.01) {
      pen = false;
      continue;
    }
    const x = cam.sx(RING_V[o]);
    const y = cam.sy(RING_V[o + 1]);
    if (!pen) p.mv(x, y);
    else p.ln(x, y);
    pen = true;
    any = true;
    zs += RING_V[o + 2];
  }
  if (any) p.stroke(a * cue(zs / (m + 1)), width, hot, glow);
  return any;
}

/**
 * Home is not a place anyone went, so it is not drawn as a pin: it is a
 * datum, the point the drawing is measured from. A ring with four ticks,
 * plotted round, and a dot at its centre.
 */
function drawHome(f: GlobeFrame): void {
  const t = f.home;
  if (t <= 0) return;
  const { p, cam } = f;
  ringAt(f, HOME_RING, 0.95, 1.2, false, t, 0.8);
  cam.pt(Math.cos(HOME.lat * DEG) * Math.sin(HOME.lon * DEG), Math.sin(HOME.lat * DEG), Math.cos(HOME.lat * DEG) * Math.cos(HOME.lon * DEG), Q);
  if (Q[2] <= 0.02) return;
  const x = cam.sx(Q[0]);
  const y = cam.sy(Q[1]);
  const k = clamp01((t - 0.55) / 0.45);
  if (k > 0) {
    // Ticks run out from the ring, foreshortened with it.
    const r0 = 0.034 * cam.R * (0.4 + 0.6 * Q[2]) + 3;
    const r1 = r0 + 8 * k;
    p.open(false);
    p.mv(x - r1, y);
    p.ln(x - r0, y);
    p.mv(x + r0, y);
    p.ln(x + r1, y);
    p.mv(x, y - r1);
    p.ln(x, y - r0);
    p.mv(x, y + r0);
    p.ln(x, y + r1);
    p.stroke(0.9 * k, 1, true, 0);
  }
  if (t >= 1) {
    p.dot(x, y, 1.8, 1, true, 5);
    if (f.homePing > 0) {
      const q = f.homePing;
      p.circle(x, y, 10 + q * 26, 0.6 * (1 - q), 1, true, 0.6);
    }
  }
}

/** A trip's pin: a solid light with a rim, as the app draws one. */
function drawPins(f: GlobeFrame): void {
  const { p, cam } = f;
  for (let ti = 0; ti < TRIPS.length; ti++) {
    const arrive = clamp01((f.path[ti] - 0.94) / 0.06);
    const T = TRIPS[ti];
    const la = T.lat * DEG;
    const lo = T.lon * DEG;
    cam.pt(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo), Q);
    pinXY[ti * 3] = cam.sx(Q[0]);
    pinXY[ti * 3 + 1] = cam.sy(Q[1]);
    pinXY[ti * 3 + 2] = Q[2] > 0.03 && arrive > 0 ? arrive * clamp01(Q[2] / 0.12) : 0;
    if (arrive <= 0 || Q[2] <= 0.01) continue;
    ringAt(f, PIN_RIM[ti], arrive, 1.2, false, 1, 0.8);
    const r = 0.017 * cam.R * (0.45 + 0.55 * Q[2]);
    p.dot(pinXY[ti * 3], pinXY[ti * 3 + 1], Math.max(2, r), arrive, true, 7);
    const k = f.ping[ti];
    if (k > 0) p.circle(pinXY[ti * 3], pinXY[ti * 3 + 1], 9 + k * 30, 0.7 * (1 - k), 1, true, 0.7);
  }
}

/* ─── Callouts ─── */

const slots: { y: number; ti: number; x: number; py: number; a: number }[] = [];

function drawCallouts(f: GlobeFrame): void {
  const { p, cam } = f;
  const size = f.compact ? 9 : 10;
  const lh = f.compact ? 13 : 15;
  slots.length = 0;

  // Home.
  if (f.homeLabel > 0 && f.home >= 1) {
    cam.pt(Math.cos(HOME.lat * DEG) * Math.sin(HOME.lon * DEG), Math.sin(HOME.lat * DEG), Math.cos(HOME.lat * DEG) * Math.cos(HOME.lon * DEG), Q);
    if (Q[2] > 0.05) slots.push({ y: cam.sy(Q[1]), ti: -1, x: cam.sx(Q[0]), py: cam.sy(Q[1]), a: f.homeLabel * clamp01(Q[2] / 0.2) });
  }
  if (f.tripLabel > 0) {
    for (let ti = 0; ti < TRIPS.length; ti++) {
      const a = pinXY[ti * 3 + 2];
      if (a <= 0) continue;
      slots.push({ y: pinXY[ti * 3 + 1], ti, x: pinXY[ti * 3], py: pinXY[ti * 3 + 1], a: a * f.tripLabel });
    }
  }
  if (!slots.length) return;
  slots.sort((a, b) => a.y - b.y);

  const column = f.calloutX === f.calloutX;
  const lines = f.compact ? 2 : 3;
  const block = lh * (lines - 1) + 24;
  // Stack without overlap, keeping each block as near its pin as it can.
  for (let i = 1; i < slots.length; i++) {
    if (slots[i].y < slots[i - 1].y + block) slots[i].y = slots[i - 1].y + block;
  }
  const over = slots[slots.length - 1].y - (f.bottom - lh * lines);
  if (over > 0) for (const s of slots) s.y -= over;
  // Clear of the figure block above.
  const floor = f.top + (f.plot === f.plot && !f.compact ? 132 : 12);
  if (slots[0].y < floor) {
    const d = floor - slots[0].y;
    for (const s of slots) s.y += d;
  }

  // The column never runs past the sheet's right edge: it moves in by however
  // much its longest line would overhang.
  let colX = f.calloutX;
  if (column) {
    let mw = 0;
    for (const s of slots) {
      if (s.ti < 0) {
        mw = Math.max(mw, p.measure(`HOME · ${HOME.name.toUpperCase()}`, size), p.measure("FROM YOUR MAIN CURRENCY", size - 1));
        if (lines > 2) mw = Math.max(mw, p.measure("NO LOCATION PERMISSION", size - 1));
      } else {
        const L = LABEL[s.ti];
        mw = Math.max(mw, p.measure(L.a, size), p.measure(L.b, size - 1));
        if (lines > 2) mw = Math.max(mw, p.measure(L.c, size - 1));
      }
    }
    colX = Math.min(colX, f.edge - mw);
  }

  for (const s of slots) {
    // Beside the pin on a narrow stage: on whichever side has the room.
    const left = !column && s.x > f.edge * 0.55;
    const lx = column ? colX : left ? s.x - 26 : s.x + 26;
    const ly = column ? s.y : s.y - 18;
    const align = left ? "r" : "l";
    // Leader: from the pin out, then level into the label.
    const ex = left ? lx + 10 : lx - 10;
    p.open(false);
    p.mv(s.x + (ex > s.x ? 5 : -5), s.py);
    p.ln(left ? ex + 10 : ex - 10, ly);
    p.ln(ex, ly);
    p.stroke(0.34 * s.a, 1, false, 0);
    p.dot(ex, ly, 1.4, 0.8 * s.a, true, 0);
    if (s.ti < 0) {
      p.label(`HOME · ${HOME.name.toUpperCase()}`, lx, ly, s.a, { hot: true, size, align });
      p.label("FROM YOUR MAIN CURRENCY", lx, ly + lh, 0.8 * s.a, { size: size - 1, align });
      if (lines > 2) p.label("NO LOCATION PERMISSION", lx, ly + lh * 2, 0.6 * s.a, { size: size - 1, align });
    } else {
      const L = LABEL[s.ti];
      p.label(L.a, lx, ly, s.a, { hot: true, size, align });
      p.label(L.b, lx, ly + lh, 0.8 * s.a, { size: size - 1, align });
      if (lines > 2) p.label(L.c, lx, ly + lh * 2, 0.6 * s.a, { size: size - 1, align });
    }
  }
}

/* ─── Legend: how each mode is drawn ─── */

const LEGEND = ["FLIGHT · ARCS OVER THE EARTH", "CAR · ALONG THE GROUND", "TRAIN · DASHED", "SHIP · DOTTED"] as const;

function drawLegend(f: GlobeFrame): void {
  const a = f.legend;
  if (a <= 0 || f.compact) return;
  const { p } = f;
  const w = 40;
  // Set flush right on the sheet's edge, as the figure block above it is:
  // the block is as wide as its longest line.
  let lw = 0;
  for (const name of LEGEND) lw = Math.max(lw, p.measure(name, 9));
  const x0 = f.edge - lw - w - 12;
  let y = f.bottom - 4 * 17;
  const samples: ((x: number, y: number) => void)[] = [
    (x, yy) => {
      p.open(true);
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const px = x + t * w;
        const py = yy - Math.sin(t * Math.PI) * 7;
        if (i === 0) p.mv(px, py);
        else p.ln(px, py);
      }
      p.stroke(0.9 * a, 1.3, true, 0.6);
    },
    (x, yy) => p.line(x, yy, x + w, yy, 0.85 * a, 1.5, false, 0.5),
    (x, yy) => {
      for (let i = 0; i < 4; i++) p.line(x + i * 10, yy, x + i * 10 + 7, yy, 0.85 * a, 1.5, false, 0.5);
    },
    (x, yy) => {
      for (let i = 0; i < 6; i++) p.dot(x + 2 + i * 7.2, yy, 0.9, 0.85 * a, false, 0);
    },
  ];
  for (let i = 0; i < LEGEND.length; i++) {
    samples[i](x0, y);
    p.label(LEGEND[i], x0 + w + 12, y, 0.8 * a, { size: 9 });
    y += 17;
  }
}

/* ─── Warming ─── */

/**
 * Every label this scene can draw, at the size and ink it draws it, for the
 * painter to cut while the browser is idle (GlobePainter.warm) rather than on
 * the frame a callout first appears. Keep in step with the draw calls here.
 * The phone's compact frame draws fewer: no figure block, legend or readout,
 * and two lines per callout.
 */
export function warmGlobe(p: GlobePainter, compact: boolean, countries: number): void {
  const size = compact ? 9 : 10;
  const labels: [string, number, boolean][] = [
    [`HOME · ${HOME.name.toUpperCase()}`, size, true],
    ["FROM YOUR MAIN CURRENCY", size - 1, false],
  ];
  for (const L of LABEL) labels.push([L.a, size, true], [L.b, size - 1, false]);
  const glyphs: [string, number, boolean][] = [];
  if (!compact) {
    labels.push(["NO LOCATION PERMISSION", size - 1, false]);
    for (const L of LABEL) labels.push([L.c, size - 1, false]);
    labels.push(
      ["FIG. 04", size, true],
      ["TRIPS · ORTHOGRAPHIC", size, false],
      ["PLOT · COMPLETE", 9, true],
      [`${countries} COUNTRIES · NATURAL EARTH`, 9, false],
      ["TRIPS · PICO'S DEMO BOOK", 9, false],
      ["CAPITAL · IN THE APP, OFFLINE", 9, false],
      ["IN THE APP, OFFLINE", 9, false],
    );
    for (const name of LEGEND) labels.push([name, 9, false]);
    glyphs.push(["PLOT·%0123456789OFCITIES,", 9, false], ["ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.°·", 10, true]);
  }
  p.warm(labels, glyphs);
}

/* ─── Figure block ─── */

function drawFigure(f: GlobeFrame): void {
  const b = f.plot;
  if (!(b === b)) return;
  const { p } = f;
  const C = f.cities;
  const x1 = f.edge;
  const y = f.top + 8;
  const size = f.compact ? 9 : 10;
  p.label("FIG. 04", x1, y, 1, { hot: true, align: "r", size });
  p.label("TRIPS · ORTHOGRAPHIC", x1, y + 16, 0.75, { align: "r", size });
  const ry = y + 37;
  const x0 = x1 - 112;
  const fx = x0 + (x1 - x0) * b;
  p.open(false);
  p.mv(x0, ry);
  p.ln(x1, ry);
  for (let i = 0; i <= 4; i++) {
    const tx = x0 + ((x1 - x0) * i) / 4;
    const th = i % 4 === 0 ? 4 : 2;
    p.mv(tx, ry - th);
    p.ln(tx, ry + th);
  }
  p.stroke(0.3, 1, false, 0);
  if (b > 0) {
    p.line(x0, ry, fx, ry, 0.9, 1, true, 0.55);
    if (b < 1) p.dot(fx, ry, 1.7, 1, true);
  }
  const done = b >= 1;
  if (done) p.label("PLOT · COMPLETE", x1, ry + 13, 0.9, { align: "r", size: 9, hot: true });
  else p.labelLive(`PLOT · ${String(Math.floor(b * 100)).padStart(3, "0")}%`, x1, ry + 13, 0.7, { align: "r", size: 9 });
  if (C && !f.compact) {
    const shown = f.print > 0 ? printed : 0;
    p.labelLive(`${shown.toLocaleString("en-US").padStart(5, " ")} OF ${C.n.toLocaleString("en-US")} CITIES`, x1, ry + 34, 0.7, { align: "r", size: 9 });
    p.label(`${C.countries} COUNTRIES · NATURAL EARTH`, x1, ry + 48, 0.5, { align: "r", size: 9 });
    p.label("TRIPS · PICO'S DEMO BOOK", x1, ry + 62, 0.5, { align: "r", size: 9 });
  }
}

/* ─── Pointer: the catalogue, one dot at a time ─── */

function drawReadout(f: GlobeFrame): void {
  const C = f.cities;
  if (!C || f.compact || !(f.mx === f.mx) || f.print < 1) return;
  const { p, cam } = f;
  const dx0 = f.mx - cam.cx;
  const dy0 = f.my - cam.cy;
  if (dx0 * dx0 + dy0 * dy0 > cam.R * cam.R) return;
  let best = -1;
  let bd = 14 * 14;
  for (let i = 0; i < C.n; i++) {
    const z = CITY_V[i * 3 + 2];
    if (z <= 0.05) continue;
    const dx = cam.sx(CITY_V[i * 3]) - f.mx;
    const dy = cam.sy(CITY_V[i * 3 + 1]) - f.my;
    const d = dx * dx + dy * dy;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  if (best < 0) return;
  const x = cam.sx(CITY_V[best * 3]);
  const y = cam.sy(CITY_V[best * 3 + 1]);
  p.circle(x, y, 6, 0.9, 1, true, 0.6);
  p.line(x + 7, y - 7, x + 20, y - 20, 0.6, 1, false, 0);
  const la = C.ll[best * 2];
  const lo = C.ll[best * 2 + 1];
  const cc = C.cc.slice(best * 2, best * 2 + 2);
  const ns = `${Math.abs(la).toFixed(1)}° ${la >= 0 ? "N" : "S"}`;
  const ew = `${Math.abs(lo).toFixed(1)}° ${lo >= 0 ? "E" : "W"}`;
  p.labelLive(`${cc} · ${ns} · ${ew}`, x + 24, y - 22, 1, { hot: true, size: 10 });
  p.label(C.cap[best] ? "CAPITAL · IN THE APP, OFFLINE" : "IN THE APP, OFFLINE", x + 24, y - 8, 0.7, { size: 9 });
}

/* ─── X-ray: the drawing's own construction ─── */

function drawXray(f: GlobeFrame): void {
  const { p, cam } = f;
  const { cx, cy, R } = cam;
  // The projection's frame and axes.
  p.open(false);
  p.mv(cx - R, cy - R);
  p.ln(cx + R, cy - R);
  p.ln(cx + R, cy + R);
  p.ln(cx - R, cy + R);
  p.ln(cx - R, cy - R);
  p.mv(cx - R - 24, cy);
  p.ln(cx + R + 24, cy);
  p.mv(cx, cy - R - 24);
  p.ln(cx, cy + R + 24);
  p.stroke(0.28, 1, false, 0);
  p.labelLive(`R ${Math.round(R)} PX`, cx + R * 0.5, cy - 8, 0.8, { align: "c", size: 9 });
  // The rotation axis, through the poles.
  cam.pt(0, 1.18, 0, Q);
  const nx = cam.sx(Q[0]);
  const ny = cam.sy(Q[1]);
  cam.pt(0, -1.18, 0, Q);
  p.line(nx, ny, cam.sx(Q[0]), cam.sy(Q[1]), 0.6, 1, true, 0.4);
  p.label("N", nx + 8, ny, 0.9, { hot: true, size: 10 });
  // The far side's cities, faint: what the sphere hides.
  const C = f.cities;
  if (C && f.print > 0) {
    const c = p.c;
    c.beginPath();
    for (let i = 0; i < C.n; i++) {
      if (CITY_V[i * 3 + 2] > 0) continue;
      c.rect(cam.sx(CITY_V[i * 3]) - 0.5, cam.sy(CITY_V[i * 3 + 1]) - 0.5, 1, 1);
    }
    c.globalAlpha = 0.16 * p.alpha;
    c.fillStyle = p.pal.lit;
    c.fill();
  }
}
