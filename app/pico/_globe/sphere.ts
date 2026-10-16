/**
 * The geometry the /pico globe needs, in the app's own convention so a pin
 * lands where the app would put it (pico-ios Pico/Core/Domain/Geo.swift):
 *
 *   +Y is north, +Z is the prime meridian facing the viewer, +X is 90° east.
 *   Orientation is yaw about Y, then pitch about X, so "face this place" is
 *   yaw = −lon, pitch = lat (GlobeScene.swift).
 *
 * The projection is orthographic: the earth seen from far away, a disc of
 * radius R. A surface point is visible when it faces the viewer (z > 0); a
 * point lifted off the surface (a flight's arc) is also visible beyond the
 * limb, where the disc does not cover it.
 */

export const DEG = Math.PI / 180;

/** Unit vector for a latitude/longitude in degrees (Geo.unitVector). */
export function unit(lat: number, lon: number, out: Float32Array, o = 0): void {
  const la = lat * DEG;
  const lo = lon * DEG;
  const c = Math.cos(la);
  out[o] = c * Math.sin(lo);
  out[o + 1] = Math.sin(la);
  out[o + 2] = c * Math.cos(lo);
}

/** Great-circle angle between two places, radians (the app's haversine). */
export function angle(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = lat1 * DEG;
  const p2 = lat2 * DEG;
  const dp = p2 - p1;
  const dl = (lon2 - lon1) * DEG;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, h))));
}

/** Kilometres, as the app prints them under a trip (Geo.distanceKm). */
export const EARTH_KM = 6371.0088;

/**
 * Points along the great circle from a to b, lifted off the sphere in the
 * middle by `lift` (Geo.arcPoints: full lift by a quarter turn), then scaled
 * by `surface` (GlobeArc.Style.surface: ground paths sit a hair above it).
 * Writes n points, stride 3.
 */
export function arcPoints(
  a: [number, number],
  b: [number, number],
  n: number,
  lift: number,
  surface: number,
): Float32Array {
  const va = new Float32Array(3);
  const vb = new Float32Array(3);
  unit(a[0], a[1], va);
  unit(b[0], b[1], vb);
  const d = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  const omega = Math.acos(d);
  const height = lift * Math.min(1, (omega / Math.PI) * 2);
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    let x: number, y: number, z: number;
    if (omega < 1e-4) {
      x = va[0] + (vb[0] - va[0]) * t;
      y = va[1] + (vb[1] - va[1]) * t;
      z = va[2] + (vb[2] - va[2]) * t;
      const l = Math.hypot(x, y, z) || 1;
      x /= l;
      y /= l;
      z /= l;
    } else {
      const s0 = Math.sin((1 - t) * omega) / Math.sin(omega);
      const s1 = Math.sin(t * omega) / Math.sin(omega);
      x = s0 * va[0] + s1 * vb[0];
      y = s0 * va[1] + s1 * vb[1];
      z = s0 * va[2] + s1 * vb[2];
    }
    const k = (1 + height * Math.sin(t * Math.PI)) * surface;
    out[i * 3] = x * k;
    out[i * 3 + 1] = y * k;
    out[i * 3 + 2] = z * k;
  }
  return out;
}

/**
 * A small circle of angular radius `r` (radians) around a place: the outline
 * of a pin or a ring lying on the surface, which the projection foreshortens
 * into an ellipse toward the limb. n + 1 points, closed, stride 3.
 */
export function smallCircle(lat: number, lon: number, r: number, n: number, lift = 1): Float32Array {
  const c = new Float32Array(3);
  unit(lat, lon, c);
  // Two tangents at the centre: east and north.
  const lo = lon * DEG;
  const la = lat * DEG;
  const ex = Math.cos(lo);
  const ez = -Math.sin(lo);
  const nx = -Math.sin(la) * Math.sin(lo);
  const ny = Math.cos(la);
  const nz = -Math.sin(la) * Math.cos(lo);
  const cr = Math.cos(r);
  const sr = Math.sin(r);
  const out = new Float32Array((n + 1) * 3);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    out[i * 3] = (c[0] * cr + (ex * ct + nx * st) * sr) * lift;
    out[i * 3 + 1] = (c[1] * cr + ny * st * sr) * lift;
    out[i * 3 + 2] = (c[2] * cr + (ez * ct + nz * st) * sr) * lift;
  }
  return out;
}

/** The camera: yaw, pitch, and where the disc sits on screen. */
export class Ortho {
  cx = 0;
  cy = 0;
  R = 1;
  private cyw = 1;
  private syw = 0;
  private cp = 1;
  private sp = 0;

  set(yaw: number, pitch: number, cx: number, cy: number, R: number): void {
    this.cyw = Math.cos(yaw);
    this.syw = Math.sin(yaw);
    this.cp = Math.cos(pitch);
    this.sp = Math.sin(pitch);
    this.cx = cx;
    this.cy = cy;
    this.R = R;
  }

  /** Rotate world points into view space (x right, y up, z toward the
   *  viewer). In place is fine: out may alias src. */
  view(src: Float32Array, n: number, out: Float32Array): Float32Array {
    const { cyw, syw, cp, sp } = this;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const x = src[o];
      const y = src[o + 1];
      const z = src[o + 2];
      const x1 = x * cyw + z * syw;
      const z1 = -x * syw + z * cyw;
      out[o] = x1;
      out[o + 1] = y * cp - z1 * sp;
      out[o + 2] = y * sp + z1 * cp;
    }
    return out;
  }

  /** One point into view space. */
  pt(x: number, y: number, z: number, out: Float32Array): Float32Array {
    const x1 = x * this.cyw + z * this.syw;
    const z1 = -x * this.syw + z * this.cyw;
    out[0] = x1;
    out[1] = y * this.cp - z1 * this.sp;
    out[2] = y * this.sp + z1 * this.cp;
    return out;
  }

  sx(vx: number): number {
    return this.cx + vx * this.R;
  }
  sy(vy: number): number {
    return this.cy - vy * this.R;
  }
}

/** A view-space point is hidden when it is behind the sphere's disc. */
export const hidden = (vx: number, vy: number, vz: number) => vz < 0 && vx * vx + vy * vy < 1;

/** Shortest signed difference between two angles in radians. */
export function dAngle(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
