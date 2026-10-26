/**
 * The Services set piece draws its four assemblies as projected 3D line art,
 * in the luminous-blueprint language: pale blue lines that glow, near-white
 * highlights, plotter heads at the tip of every line still being drawn, and
 * JetBrains Mono labels.
 *
 * Rendering is two stacked canvases:
 *
 *   crisp  full resolution (capped at 2x). Every line, 1-1.5px.
 *   glow   a quarter of the linear resolution, upscaled by CSS. The same
 *          lines drawn about 1.5 low-res pixels wide; the compositor's
 *          bilinear upscale turns them into a soft bloom for free. No
 *          shadowBlur, no CSS filter, no per-frame blur pass.
 *
 * Both draw with `lighter` compositing, so wherever lines cross they add up
 * and burn toward white, the way light does.
 *
 * Everything here is immediate mode and allocation-free per frame: scenes
 * transform their own geometry into scratch buffers, project it through a
 * `View`, and stroke it. Nothing is retained between frames, so a scene is a
 * pure function of (build progress, time, camera), which is what lets the
 * scroll scrub it backwards and forwards.
 */

export const HOT = "#EEF2FF";
export const SCHEM = "#8EA2FF";
const GLOW_COOL = "rgb(84,112,255)";
const GLOW_HOT = "rgb(170,186,255)";
/** Linear resolution of the glow canvas relative to CSS pixels. */
export const GLOW_SCALE = 0.25;

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Sub-progress of `b` across the window [s, e]. */
export const seg = (b: number, s: number, e: number) => clamp01((b - s) / (e - s));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeOut = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
/** A bump over [0, 1]: up fast, down slow. For beats replayed by a tap. */
export const pulse = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * Math.pow(t, 0.6)));
/** Shortest-way interpolation between two angles. */
export function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
/** Deterministic hash in [0, 1). Threats and pulses are stateless functions
 *  of time, so they survive pauses, skipped frames and scrubbing. */
export function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/* ─── 3x3 matrices (row-major), for orienting rings and parts ─── */

export type Mat3 = Float32Array;

export function mat3(): Mat3 {
  return new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
}

/** out = a · b. `out` may alias neither input. */
export function mul3(out: Mat3, a: Mat3, b: Mat3): Mat3 {
  for (let r = 0; r < 3; r++) {
    const a0 = a[r * 3], a1 = a[r * 3 + 1], a2 = a[r * 3 + 2];
    out[r * 3] = a0 * b[0] + a1 * b[3] + a2 * b[6];
    out[r * 3 + 1] = a0 * b[1] + a1 * b[4] + a2 * b[7];
    out[r * 3 + 2] = a0 * b[2] + a1 * b[5] + a2 * b[8];
  }
  return out;
}

export function rotX(out: Mat3, a: number): Mat3 {
  const c = Math.cos(a), s = Math.sin(a);
  out[0] = 1; out[1] = 0; out[2] = 0;
  out[3] = 0; out[4] = c; out[5] = -s;
  out[6] = 0; out[7] = s; out[8] = c;
  return out;
}

export function rotY(out: Mat3, a: number): Mat3 {
  const c = Math.cos(a), s = Math.sin(a);
  out[0] = c; out[1] = 0; out[2] = s;
  out[3] = 0; out[4] = 1; out[5] = 0;
  out[6] = -s; out[7] = 0; out[8] = c;
  return out;
}

/** out = Ry(y) · Rx(x) · Rz(z). Written out, because this runs per ring per frame. */
export function eulerYXZ(out: Mat3, x: number, y: number, z: number): Mat3 {
  const cx = Math.cos(x), sx = Math.sin(x);
  const cy = Math.cos(y), sy = Math.sin(y);
  const cz = Math.cos(z), sz = Math.sin(z);
  // Rx·Rz
  const a00 = cz, a01 = -sz, a02 = 0;
  const a10 = cx * sz, a11 = cx * cz, a12 = -sx;
  const a20 = sx * sz, a21 = sx * cz, a22 = cx;
  // Ry·(Rx·Rz)
  out[0] = cy * a00 + sy * a20;
  out[1] = cy * a01 + sy * a21;
  out[2] = cy * a02 + sy * a22;
  out[3] = a10;
  out[4] = a11;
  out[5] = a12;
  out[6] = -sy * a00 + cy * a20;
  out[7] = -sy * a01 + cy * a21;
  out[8] = -sy * a02 + cy * a22;
  return out;
}

/* ─── Geometry helpers (all local points are stride-3 Float32Arrays) ─── */

/** A closed unit circle in the XY plane: n segments, n + 1 points. */
export function unitCircle(n: number): Float32Array {
  const out = new Float32Array((n + 1) * 3);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    out[i * 3] = Math.cos(a);
    out[i * 3 + 1] = Math.sin(a);
  }
  return out;
}

/** A closed rounded rectangle centred on the origin in the XY plane. */
export function roundRect(w: number, h: number, r: number, perCorner = 6): Float32Array {
  const pts: number[] = [];
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  const corners: [number, number, number][] = [
    [hw, hh, 0],
    [-hw, hh, Math.PI / 2],
    [-hw, -hh, Math.PI],
    [hw, -hh, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= perCorner; i++) {
      const a = a0 + (i / perCorner) * (Math.PI / 2);
      pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0);
    }
  }
  pts.push(pts[0], pts[1], pts[2]);
  return new Float32Array(pts);
}

export function polyFrom(points: [number, number][], z = 0, close = false): Float32Array {
  const out: number[] = [];
  for (const [x, y] of points) out.push(x, y, z);
  if (close) out.push(points[0][0], points[0][1], z);
  return new Float32Array(out);
}

/**
 * Transform local points into world space: out = M · (p · s) + t.
 * `m` may be null for a pure scale + translate.
 */
export function xform(
  src: Float32Array,
  n: number,
  m: Mat3 | null,
  s: number,
  tx: number,
  ty: number,
  tz: number,
  out: Float32Array,
): Float32Array {
  for (let i = 0; i < n; i++) {
    const o = i * 3;
    const x = src[o] * s;
    const y = src[o + 1] * s;
    const z = src[o + 2] * s;
    if (m) {
      out[o] = m[0] * x + m[1] * y + m[2] * z + tx;
      out[o + 1] = m[3] * x + m[4] * y + m[5] * z + ty;
      out[o + 2] = m[6] * x + m[7] * y + m[8] * z + tz;
    } else {
      out[o] = x + tx;
      out[o + 1] = y + ty;
      out[o + 2] = z + tz;
    }
  }
  return out;
}

/* ─── Camera ─── */

/**
 * A perspective camera orbiting the origin. Positive pitch looks down on the
 * scene. `project` writes screen x, y and the rotated depth (positive is
 * toward the viewer), which drives depth cueing.
 */
export class View {
  cx = 0;
  cy = 0;
  focal = 1;
  dist = 4;
  /** Scene radius used to normalise depth cueing. */
  radius = 1.2;
  private cyw = 1;
  private syw = 0;
  private cp = 1;
  private sp = 0;

  set(yaw: number, pitch: number, dist: number, focal: number, cx: number, cy: number): void {
    this.cyw = Math.cos(yaw);
    this.syw = Math.sin(yaw);
    this.cp = Math.cos(pitch);
    this.sp = Math.sin(pitch);
    this.dist = dist;
    this.focal = focal;
    this.cx = cx;
    this.cy = cy;
  }

  /** Project n world points (stride 3) into `out` (stride 3: sx, sy, depth). */
  project(src: Float32Array, n: number, out: Float32Array): Float32Array {
    const { cyw, syw, cp, sp, dist, focal, cx, cy } = this;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const x = src[o];
      const y = src[o + 1];
      const z = src[o + 2];
      const x1 = x * cyw + z * syw;
      const z1 = -x * syw + z * cyw;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const d = dist - z2;
      const k = focal / (d < 0.2 ? 0.2 : d);
      out[o] = cx + x1 * k;
      out[o + 1] = cy - y2 * k;
      out[o + 2] = z2;
    }
    return out;
  }

  /** Project one point into a 3-slot tuple. */
  pt(x: number, y: number, z: number, out: Float32Array): Float32Array {
    const x1 = x * this.cyw + z * this.syw;
    const z1 = -x * this.syw + z * this.cyw;
    const y2 = y * this.cp - z1 * this.sp;
    const z2 = y * this.sp + z1 * this.cp;
    const d = this.dist - z2;
    const k = this.focal / (d < 0.2 ? 0.2 : d);
    out[0] = this.cx + x1 * k;
    out[1] = this.cy - y2 * k;
    out[2] = z2;
    return out;
  }

  /** Pixels per world unit at the origin's depth. */
  scale(): number {
    return this.focal / this.dist;
  }

  /** A view-space direction (x right, y up, z toward the viewer) in world
   *  space: the inverse of the camera's rotation. */
  unrotate(x1: number, y2: number, z2: number, out: Float32Array): Float32Array {
    const y = y2 * this.cp + z2 * this.sp;
    const z1 = -y2 * this.sp + z2 * this.cp;
    out[0] = x1 * this.cyw - z1 * this.syw;
    out[1] = y;
    out[2] = x1 * this.syw + z1 * this.cyw;
    return out;
  }

  /** Depth cue: far lines fade, near lines read at full strength. */
  cue(depth: number): number {
    const v = 0.62 + 0.38 * (depth / this.radius);
    return v < 0.22 ? 0.22 : v > 1.08 ? 1.08 : v;
  }
}

/* ─── Framing ─── */

export type Extents = { l: number; r: number; t: number; b: number };

/**
 * Screen extents of a set of world points (x, y, z triples) under a camera
 * with a scale of 1 at the origin, unioned over every yaw in `yaws`: the
 * scenes keep orbiting through their hold, and the fit must hold for all of
 * it, not just the rest pose.
 */
export function restExtents(yaws: number[], pitch: number, dist: number, pts: number[]): Extents {
  const v = new View();
  const q = new Float32Array(3);
  const e = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity };
  for (const yaw of yaws) {
    v.set(yaw, pitch, dist, dist, 0, 0);
    for (let i = 0; i < pts.length; i += 3) {
      v.pt(pts[i], pts[i + 1], pts[i + 2], q);
      if (q[0] < e.l) e.l = q[0];
      if (q[0] > e.r) e.r = q[0];
      if (q[1] < e.t) e.t = q[1];
      if (q[1] > e.b) e.b = q[1];
    }
  }
  return e;
}

export type Fit = { k: number; x: number; y: number };

/** The scale, and the screen position of the world origin, that centre
 *  extents `e` (measured at scale 1) in the box [x0, x1] × [y0, y1]. */
export function fitBox(e: Extents, x0: number, x1: number, y0: number, y1: number, out: Fit): Fit {
  const k = Math.max(1, Math.min((x1 - x0) / (e.r - e.l), (y1 - y0) / (e.b - e.t)));
  out.k = k;
  out.x = (x0 + x1) / 2 - ((e.l + e.r) / 2) * k;
  out.y = (y0 + y1) / 2 - ((e.t + e.b) / 2) * k;
  return out;
}

/* ─── Painter ─── */

type Sprite = { c: HTMLCanvasElement; w: number; h: number };

export class Painter {
  readonly c: CanvasRenderingContext2D;
  readonly g: CanvasRenderingContext2D;
  w = 1;
  h = 1;
  dpr = 1;
  /** Global multiplier, set per scene for the dissolve. */
  alpha = 1;
  /** Extra multiplier for labels, so two scenes' callouts never overlap. */
  labelK = 1;
  /** Rows where labels are not drawn: the giant title's band, as far as the
   *  word runs (`noLabelR`). Line art runs on behind the word (dimmed);
   *  lettering behind it would only be noise. */
  noLabel0 = NaN;
  noLabel1 = NaN;
  noLabelR = Infinity;
  /** Where the canvas's top-left sits in drawing space, in CSS px. The
   *  desktop canvas covers only the part of the stage the assemblies use,
   *  but scenes keep drawing in stage coordinates. */
  ox = 0;
  oy = 0;
  private glowOn = true;
  private mono = "monospace";
  private sprites = new Map<string, Sprite>();
  private blob: HTMLCanvasElement;
  private disposed = false;

  constructor(crisp: HTMLCanvasElement, glow: HTMLCanvasElement) {
    const c = crisp.getContext("2d");
    const g = glow.getContext("2d");
    if (!c || !g) throw new Error("2d context unavailable");
    this.c = c;
    this.g = g;
    this.blob = makeBlob();
    if (typeof document !== "undefined") {
      const fam = getComputedStyle(document.documentElement)
        .getPropertyValue("--font-jetbrains")
        .trim();
      if (fam) this.mono = fam;
      // Labels are cached as bitmaps, so a cache built on the fallback face
      // has to be dropped once the real one arrives.
      document.fonts?.load(`500 10px ${this.mono}`).then(() => {
        if (!this.disposed) this.sprites.clear();
      }).catch(() => {});
    }
  }

  dispose(): void {
    this.disposed = true;
    this.sprites.clear();
  }

  resize(w: number, h: number, dpr: number): void {
    this.w = w;
    this.h = h;
    if (dpr !== this.dpr) this.sprites.clear();
    this.dpr = dpr;
    const cw = Math.max(1, Math.round(w * dpr));
    const ch = Math.max(1, Math.round(h * dpr));
    if (this.c.canvas.width !== cw) this.c.canvas.width = cw;
    if (this.c.canvas.height !== ch) this.c.canvas.height = ch;
    const gw = Math.max(1, Math.round(w * GLOW_SCALE));
    const gh = Math.max(1, Math.round(h * GLOW_SCALE));
    if (this.g.canvas.width !== gw) this.g.canvas.width = gw;
    if (this.g.canvas.height !== gh) this.g.canvas.height = gh;
  }

  begin(): void {
    const { c, g } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(this.dpr, 0, 0, this.dpr, -this.ox * this.dpr, -this.oy * this.dpr);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineJoin = "round";

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(GLOW_SCALE, 0, 0, GLOW_SCALE, -this.ox * GLOW_SCALE, -this.oy * GLOW_SCALE);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    g.lineJoin = "round";
    this.alpha = 1;
    this.labelK = 1;
  }

  /** Feather the canvas's left edge, so nothing ends on a hard line. */
  fadeLeft(x0: number, w: number): void {
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      const gr = ctx.createLinearGradient(x0, 0, x0 + w, 0);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(x0 - 4, this.oy - 4, w + 4, this.h + 8);
      ctx.globalCompositeOperation = "lighter";
    }
  }

  /** Feather the canvas's top edge. */
  fadeTop(y0: number, h: number): void {
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(this.ox - 4, y0 - 4, this.w + 8, h + 4);
      ctx.globalCompositeOperation = "lighter";
    }
  }

  /** Feather the canvas's bottom edge. */
  fadeBottom(y1: number, h: number): void {
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      const gr = ctx.createLinearGradient(0, y1 - h, 0, y1);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(1, "rgba(0,0,0,1)");
      ctx.fillStyle = gr;
      ctx.fillRect(this.ox - 4, y1 - h, this.w + 8, h + 4);
      ctx.globalCompositeOperation = "lighter";
    }
  }

  /**
   * Knock the linework back to `keep` of its strength across a horizontal
   * band, feathered at both edges. The giant title sits in front of the
   * assemblies; dimming what runs behind its cap height keeps the word crisp
   * while the machine still reads as passing behind it. A short word dims
   * only as far as it runs (`xEnd`), tailing off over 48px past it, so an
   * assembly standing beside it keeps its full strength.
   */
  dimBand(y0: number, y1: number, keep: number, feather = 22, xEnd = Infinity): void {
    if (!(y1 > y0) || keep >= 1) return;
    const H = y1 - y0 + feather * 2;
    const f = feather / H;
    const l = this.ox - 4;
    const r = this.ox + this.w + 4;
    const solid = Math.min(r, xEnd);
    if (solid <= l) return;
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      const gr = ctx.createLinearGradient(0, y0 - feather, 0, y1 + feather);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(f, "rgba(0,0,0,1)");
      gr.addColorStop(1 - f, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.globalAlpha = 1 - keep;
      ctx.fillRect(l, y0 - feather, solid - l, H);
      for (let i = 0; i < 4 && solid + i * 12 < r; i++) {
        ctx.globalAlpha = (1 - keep) * (0.8 - i * 0.2);
        ctx.fillRect(solid + i * 12, y0 - feather, 12, H);
      }
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 1;
    }
  }

  /** Restrict drawing to the rows [y0, y1] until `unclip`: the scan line
   *  hands the canvas from one assembly to the next at its own height. */
  clipY(y0: number, y1: number): void {
    for (const ctx of [this.c, this.g]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.ox - 4, y0, this.w + 8, y1 - y0);
      ctx.clip();
    }
  }

  unclip(): void {
    this.c.restore();
    this.g.restore();
  }

  /* ── paths ── */

  open(glow = true): void {
    this.c.beginPath();
    this.glowOn = glow;
    if (glow) this.g.beginPath();
  }
  mv(x: number, y: number): void {
    this.c.moveTo(x, y);
    if (this.glowOn) this.g.moveTo(x, y);
  }
  ln(x: number, y: number): void {
    this.c.lineTo(x, y);
    if (this.glowOn) this.g.lineTo(x, y);
  }
  /** Stroke the open path. `glow` scales the bloom (0 skips it). */
  stroke(a: number, width = 1.2, hot = false, glow = 1): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = hot ? HOT : SCHEM;
    c.lineWidth = width;
    c.stroke();
    if (this.glowOn && glow > 0) {
      const g = this.g;
      const ga = A * glow * (hot ? 0.95 : 0.8);
      g.globalAlpha = ga > 1 ? 1 : ga;
      g.strokeStyle = hot ? GLOW_HOT : GLOW_COOL;
      g.lineWidth = 6 + width * 2;
      g.stroke();
    }
  }
  /** Fill the open path (crisp only, used for faint surfaces). */
  fill(a: number, hot = false): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    this.c.globalAlpha = A > 1 ? 1 : A;
    this.c.fillStyle = hot ? HOT : SCHEM;
    this.c.fill();
  }

  /**
   * Stroke a projected polyline (stride 3), drawing only the first `t` of it
   * by parameter. Returns true when it stopped part-way, with the tip in
   * `tip`, so the caller can put a plotter head there.
   */
  poly(
    buf: Float32Array,
    n: number,
    t: number,
    a: number,
    width = 1.2,
    hot = false,
    glow = 1,
    tip?: Float32Array,
  ): boolean {
    if (t <= 0 || n < 2) return false;
    const f = t >= 1 ? n - 1 : t * (n - 1);
    const whole = Math.floor(f);
    this.open(glow > 0);
    this.mv(buf[0], buf[1]);
    for (let i = 1; i <= whole; i++) this.ln(buf[i * 3], buf[i * 3 + 1]);
    let partial = false;
    if (whole < n - 1) {
      const r = f - whole;
      const o = whole * 3;
      const x = buf[o] + (buf[o + 3] - buf[o]) * r;
      const y = buf[o + 1] + (buf[o + 4] - buf[o + 1]) * r;
      this.ln(x, y);
      if (tip) {
        tip[0] = x;
        tip[1] = y;
      }
      partial = true;
    }
    this.stroke(a, width, hot, glow);
    return partial;
  }

  /**
   * Like `poly`, but split into `chunks` runs that each take their alpha from
   * their own depth, so the far side of a ring is dimmer than the near side.
   */
  polyCued(
    view: View,
    buf: Float32Array,
    n: number,
    t: number,
    a: number,
    width: number,
    hot: boolean,
    chunks: number,
    tip?: Float32Array,
    glow = 1,
  ): boolean {
    if (t <= 0 || n < 2) return false;
    const f = t >= 1 ? n - 1 : t * (n - 1);
    const per = Math.max(1, Math.ceil((n - 1) / chunks));
    let partial = false;
    for (let s = 0; s < n - 1; s += per) {
      if (s >= f) break;
      const e = Math.min(n - 1, s + per);
      const mid = ((s + e) >> 1) * 3 + 2;
      this.open(glow > 0);
      this.mv(buf[s * 3], buf[s * 3 + 1]);
      const stop = Math.min(e, Math.floor(f));
      for (let i = s + 1; i <= stop; i++) this.ln(buf[i * 3], buf[i * 3 + 1]);
      if (f < e) {
        const w0 = Math.floor(f);
        const r = f - w0;
        const o = w0 * 3;
        const x = buf[o] + (buf[o + 3] - buf[o]) * r;
        const y = buf[o + 1] + (buf[o + 4] - buf[o + 1]) * r;
        this.ln(x, y);
        if (tip) {
          tip[0] = x;
          tip[1] = y;
        }
        partial = true;
      }
      this.stroke(a * view.cue(buf[mid]), width, hot, glow);
    }
    return partial;
  }

  /** A bare segment. */
  line(x1: number, y1: number, x2: number, y2: number, a: number, width = 1, hot = false, glow = 1): void {
    this.open(glow > 0);
    this.mv(x1, y1);
    this.ln(x2, y2);
    this.stroke(a, width, hot, glow);
  }

  /** Screen-space circle outline. */
  circle(x: number, y: number, r: number, a: number, width = 1, hot = false, glow = 1): void {
    if (r <= 0.2) return;
    this.c.beginPath();
    this.c.arc(x, y, r, 0, Math.PI * 2);
    this.glowOn = glow > 0;
    if (this.glowOn) {
      this.g.beginPath();
      this.g.arc(x, y, r, 0, Math.PI * 2);
    }
    this.stroke(a, width, hot, glow);
  }

  /** Screen-space ellipse outline; `rot` turns its x radius. */
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a: number, width = 1, hot = false, glow = 1): void {
    if (rx <= 0.2 || ry <= 0.2) return;
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    this.glowOn = glow > 0;
    if (this.glowOn) {
      this.g.beginPath();
      this.g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    }
    this.stroke(a, width, hot, glow);
  }

  /** Solid dot with bloom. */
  dot(x: number, y: number, r: number, a: number, hot = true): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.fillStyle = hot ? HOT : SCHEM;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    const g = this.g;
    g.globalAlpha = Math.min(1, A * 0.9);
    g.fillStyle = hot ? GLOW_HOT : GLOW_COOL;
    g.beginPath();
    g.arc(x, y, r + 7, 0, Math.PI * 2);
    g.fill();
  }

  /**
   * Soft radial light, for cores and impacts. A large one goes on the glow
   * canvas: it is soft anyway, and there it costs a sixteenth of the pixels
   * (a full-screen-sized bloom on the crisp canvas at 2x was the most
   * expensive single call in the scenes).
   */
  bloom(x: number, y: number, r: number, a: number): void {
    const A = a * this.alpha;
    if (A <= 0.003 || r < 1) return;
    const ctx = r >= 48 ? this.g : this.c;
    ctx.globalAlpha = A > 1 ? 1 : A;
    ctx.drawImage(this.blob, x - r, y - r, r * 2, r * 2);
  }

  /** A plotter head: hot core, crosshair ticks, bloom. */
  head(x: number, y: number, a = 1): void {
    const A = a * this.alpha;
    if (A <= 0.01) return;
    this.bloom(x, y, 16, a * 0.9);
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = HOT;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x - 9, y);
    c.lineTo(x - 4, y);
    c.moveTo(x + 4, y);
    c.lineTo(x + 9, y);
    c.moveTo(x, y - 9);
    c.lineTo(x, y - 4);
    c.moveTo(x, y + 4);
    c.lineTo(x, y + 9);
    c.stroke();
    this.dot(x, y, 2.1, a, true);
  }

  /** Mono label, cached as a bitmap. `align` is the anchor: l, r or c. */
  label(
    text: string,
    x: number,
    y: number,
    a: number,
    opts: { hot?: boolean; align?: "l" | "r" | "c"; size?: number } = {},
  ): number {
    const A = a * this.alpha * this.labelK;
    const size = opts.size ?? 10;
    const s = this.sprite(text, size, !!opts.hot);
    if (A <= 0.01) return s.w;
    const dx = opts.align === "r" ? -s.w : opts.align === "c" ? -s.w / 2 : 0;
    const lx = Math.round(x + dx);
    const ly = Math.round(y - s.h / 2);
    if (ly + s.h > this.noLabel0 && ly < this.noLabel1 && lx < this.noLabelR) return s.w;
    const c = this.c;
    // A drafting label interrupts whatever runs under it: knock a gap out of
    // the lines and their glow first, so a node or a ring never sits inside
    // the lettering.
    const k = (A > 1 ? 1 : A) * 0.92;
    for (const ctx of [c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = k;
      ctx.fillStyle = "#000";
      ctx.fillRect(lx - 5, ly + 1, s.w + 10, s.h - 2);
      ctx.globalCompositeOperation = "lighter";
    }
    // Labels sit on top of the light, not inside it.
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = A > 1 ? 1 : A;
    c.drawImage(s.c, lx, ly, s.w, s.h);
    c.globalCompositeOperation = "lighter";
    return s.w;
  }

  /** Width in CSS px a label will take. */
  measure(text: string, size = 10): number {
    return this.sprite(text, size, false).w;
  }

  private sprite(text: string, size: number, hot: boolean): Sprite {
    const key = `${size}|${hot ? 1 : 0}|${text}`;
    const hit = this.sprites.get(key);
    if (hit) return hit;
    const dpr = this.dpr;
    const track = size * 0.16;
    const m = document.createElement("canvas").getContext("2d")!;
    m.font = `500 ${size}px ${this.mono}`;
    let w = 0;
    for (const ch of text) w += m.measureText(ch).width + track;
    w = Math.ceil(w - track + 2);
    const h = Math.ceil(size * 1.5);
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    const x = cv.getContext("2d")!;
    x.scale(dpr, dpr);
    x.font = `500 ${size}px ${this.mono}`;
    x.textBaseline = "middle";
    x.fillStyle = hot ? HOT : SCHEM;
    let px = 1;
    for (const ch of text) {
      x.fillText(ch, px, h / 2 + 0.5);
      px += x.measureText(ch).width + track;
    }
    const s = { c: cv, w, h };
    if (this.sprites.size > 400) this.sprites.clear();
    this.sprites.set(key, s);
    return s;
  }
}

function makeBlob(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const x = cv.getContext("2d")!;
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(238,242,255,0.95)");
  gr.addColorStop(0.12, "rgba(200,212,255,0.55)");
  gr.addColorStop(0.35, "rgba(110,136,255,0.22)");
  gr.addColorStop(0.7, "rgba(80,108,255,0.06)");
  gr.addColorStop(1, "rgba(80,108,255,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return cv;
}

/** Everything a scene needs for one frame. */
export interface Frame {
  p: Painter;
  view: View;
  /** Seconds, for idle motion. Frozen under reduced motion. */
  t: number;
  /** Build progress, 0..1, scrubbed by scroll (and completed by the host's
   *  settle once the visitor stops scrolling). */
  b: number;
  /** Leave progress, 0..1: the panel handing over. Scenes disperse with it. */
  leave: number;
  /** The camera's travel through the panel's hold: 0 where the build ends,
   *  1 at the cut out (a little past 1 for the last panel as the plate
   *  leaves). Scenes orbit with it, so the scroll keeps moving the camera
   *  after the assembly is built, and scrolling back reverses it. */
  hold: number;
  /** The box the assembly is fitted into at rest, in drawing px. Its lower
   *  edge runs on behind the giant title. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Top of the free region, for the figure block. */
  top: number;
  /** Lowest y that content which must stay legible may reach: the giant
   *  title's dimension rule. Decoration may run on below it. */
  bottom: number;
  /** Right edge labels may reach, in CSS px. */
  edge: number;
  /** Where this panel's giant title ends, in drawing px (Infinity where the
   *  word is not on the canvas). A short name leaves the corner beside it
   *  free, and an assembly may come down into it. */
  wordR: number;
  /** Smoothed pointer, -1..1 each axis (0 without a fine pointer). */
  px: number;
  py: number;
  /** Raw pointer in drawing coordinates; NaN when there is none. Each scene
   *  answers it directly: the shield ripples where it is probed, a network
   *  node traces its path, the glare follows it across the glass. */
  mx: number;
  my: number;
  /** The latest click or tap on this scene: seconds since it happened
   *  (Infinity for none), and where, in drawing coordinates. Each scene
   *  plays its end-of-build beat from it. */
  poke: number;
  pokeX: number;
  pokeY: number;
  xray: boolean;
  /** Compact layout: fewer labels. */
  compact: boolean;
  /** The pinned desktop layout: the assembly beside the copy, the figure
   *  block in its top-right corner. Otherwise it has a band (tablet) or a
   *  box (phone) to itself. */
  side: boolean;
}

/** A blank frame, reused by the hosts so a frame allocates nothing. */
export function newFrame(p: Painter, view: View): Frame {
  return {
    p, view, t: 0, b: 1, leave: 0, hold: 0.4,
    x0: 0, x1: 1, y0: 0, y1: 1, top: 0, bottom: 1, edge: 1, wordR: Infinity,
    px: 0, py: 0, mx: NaN, my: NaN, poke: Infinity, pokeX: NaN, pokeY: NaN,
    xray: false, compact: false, side: false,
  };
}

export type Scene = (f: Frame) => void;

/** Scratch tuple for single-point projections. */
export const tmp3 = () => new Float32Array(3);

const XP = new Float32Array(3);
const XQ = new Float32Array(3);

/**
 * Corner title block, shared by the scenes, with the plot readout under
 * it: the visitor's scroll is what draws the figure, so the figure says how
 * far along the drawing is, and a plotter head rides the end of the rule.
 */
export function figure(f: Frame, num: string, name: string, a: number): void {
  if (a <= 0) return;
  const { p, b } = f;
  const y = f.top + 8;
  p.label(num, f.edge, y, a, { hot: true, align: "r" });
  p.label(name, f.edge, y + 16, a * 0.75, { align: "r" });
  // A measured rule, not a loading bar: hairline, quarter ticks, and the
  // drawn part in hot ink with a head at its tip while it is still moving.
  const ry = y + 37;
  const x1 = f.edge;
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
  p.stroke(0.3 * a, 1, false, 0);
  if (b > 0) {
    p.line(x0, ry, fx, ry, 0.9 * a, 1, true, 0.55);
    if (b < 1) p.dot(fx, ry, 1.7, a, true);
  }
  const done = b >= 1;
  p.label(done ? "PLOT · COMPLETE" : `PLOT · ${String(Math.floor(b * 100)).padStart(3, "0")}%`, x1, ry + 13, a * (done ? 0.9 : 0.7), {
    align: "r",
    size: 9,
    hot: done,
  });
}

/** X-ray: the assembly's bounding box and axes, the drawing's own scaffolding.
 *  Half-extents rx/ry/rz around (ox, 0, 0). */
export function drawXrayBox(f: Frame, rx: number, ry = rx, rz = rx, ox = 0): void {
  const { p, view } = f;
  const P = XP;
  const Q = XQ;
  const r = Math.max(rx, ry, rz);
  const c: [number, number, number][] = [];
  for (let i = 0; i < 8; i++) c.push([ox + (i & 1 ? rx : -rx), i & 2 ? ry : -ry, i & 4 ? rz : -rz]);
  const edges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  p.open(false);
  for (const [a, b] of edges) {
    view.pt(c[a][0], c[a][1], c[a][2], P);
    view.pt(c[b][0], c[b][1], c[b][2], Q);
    p.mv(P[0], P[1]);
    p.ln(Q[0], Q[1]);
  }
  p.stroke(0.22, 1, false, 0);
  const axes: [number, number, number, string][] = [
    [1, 0, 0, "X"],
    [0, 1, 0, "Y"],
    [0, 0, 1, "Z"],
  ];
  view.pt(ox, 0, 0, P);
  for (const [x, y, z, name] of axes) {
    view.pt(ox + x * r * 0.55, y * r * 0.55, z * r * 0.55, Q);
    p.line(P[0], P[1], Q[0], Q[1], 0.5, 1, false, 0);
    p.label(name, Q[0] + 6, Q[1], 0.8, { hot: true });
  }
}
