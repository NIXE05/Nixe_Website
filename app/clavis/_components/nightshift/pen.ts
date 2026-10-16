/**
 * The Night Shift's painter: the Services engine's two-canvas luminous line
 * art (components/services/scene/engine.ts, `Painter`), in the page's theme
 * instead of NIXE's blueprint blue.
 *
 *   crisp  full resolution (capped at 2x). Every line, 1-1.5px.
 *   glow   a quarter of the linear resolution, upscaled by CSS: the same
 *          lines drawn wide, which the compositor's bilinear upscale turns
 *          into bloom for free.
 *
 * Both draw with `lighter` compositing, so where lines cross they add up and
 * burn toward white, the way light does. On /clavis that is amber burning
 * toward the ivory of the page's text.
 *
 * The colours come from the --th-* primitives (lib/theme.ts `readTheme`),
 * read when the canvas is activated, never cached across a navigation: the
 * host hook constructs one Pen per mount. Geometry helpers (View, fitBox, the
 * easing functions) are imported from the Services engine unchanged; only
 * the painter needed a variant, because its colours are module constants
 * there.
 */

import { mix, readTheme, rgba, type RGB } from "@/lib/theme";

/** Linear resolution of the glow canvas relative to CSS pixels. */
export const GLOW_SCALE = 0.25;

export type Palette = {
  /** The hottest highlight: the night's pale, warmed a touch by the lit colour. */
  hot: string;
  /** The lit drawing colour. */
  ink: string;
  /** Bloom under ordinary lines: the lit colour leaning into the deep one. */
  glowCool: string;
  /** Bloom under hot lines: the lit colour lifted toward the pale. */
  glowHot: string;
  /** The soft radial light used for cores and plotter heads. */
  blob: [RGB, RGB, RGB];
};

/**
 * The page's palette, as the Services engine derives NIXE's: there HOT is the
 * night's pale (#EEF2FF), SCHEM the lit colour (#8EA2FF), and the two blooms
 * are the lit colour mixed about halfway to the deep drawing colour and a
 * third of the way to the pale. Same sums here, from whatever theme is on.
 */
export function readPalette(): Palette {
  const th = readTheme();
  const lit = th.schemLit;
  return {
    hot: rgba(mix(th.nightFg, lit, 0.1)),
    ink: rgba(lit),
    glowCool: rgba(mix(lit, th.schem, 0.5)),
    glowHot: rgba(mix(lit, th.nightFg, 0.32)),
    blob: [mix(th.nightFg, lit, 0.12), lit, mix(lit, th.schem, 0.45)],
  };
}

type Sprite = { c: HTMLCanvasElement; w: number; h: number };

export class Pen {
  readonly c: CanvasRenderingContext2D;
  readonly g: CanvasRenderingContext2D;
  readonly pal: Palette;
  w = 1;
  h = 1;
  dpr = 1;
  /** Global multiplier. */
  alpha = 1;
  /** Extra multiplier for labels. */
  labelK = 1;
  /** Rows where labels are not drawn: the giant title's band. */
  noLabel0 = NaN;
  noLabel1 = NaN;
  /** Where the canvas's top-left sits in drawing space, in CSS px. */
  ox = 0;
  oy = 0;
  private glowOn = true;
  private mono = "monospace";
  private sprites = new Map<string, Sprite>();
  private blob: HTMLCanvasElement;
  private mist: HTMLCanvasElement;
  private disposed = false;

  constructor(crisp: HTMLCanvasElement, glow: HTMLCanvasElement, pal: Palette) {
    const c = crisp.getContext("2d");
    const g = glow.getContext("2d");
    if (!c || !g) throw new Error("2d context unavailable");
    this.c = c;
    this.g = g;
    this.pal = pal;
    this.blob = makeBlob(pal.blob);
    this.mist = makeMist(pal.blob);
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim();
    if (fam) this.mono = fam;
    // Labels are cached as bitmaps, so a cache built on the fallback face has
    // to be dropped once the real one arrives.
    document.fonts
      ?.load(`500 10px ${this.mono}`)
      .then(() => {
        if (!this.disposed) this.sprites.clear();
      })
      .catch(() => {});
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
    c.setLineDash([]);

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(GLOW_SCALE, 0, 0, GLOW_SCALE, -this.ox * GLOW_SCALE, -this.oy * GLOW_SCALE);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    g.lineJoin = "round";
    g.setLineDash([]);
    this.alpha = 1;
    this.labelK = 1;
  }

  /** Feather an edge of the canvas, so nothing ends on a hard line. */
  private feather(x: number, y: number, w: number, h: number, gx0: number, gy0: number, gx1: number, gy1: number): void {
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      const gr = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, w, h);
      ctx.globalCompositeOperation = "lighter";
    }
  }
  fadeLeft(x0: number, w: number): void {
    this.feather(x0 - 4, this.oy - 4, w + 4, this.h + 8, x0, 0, x0 + w, 0);
  }
  fadeTop(y0: number, h: number): void {
    this.feather(this.ox - 4, y0 - 4, this.w + 8, h + 4, 0, y0, 0, y0 + h);
  }
  fadeBottom(y1: number, h: number): void {
    this.feather(this.ox - 4, y1 - h, this.w + 8, h + 4, 0, y1, 0, y1 - h);
  }

  /** Knock the linework back to `keep` of its strength across a band. */
  dimBand(y0: number, y1: number, keep: number, feather = 22): void {
    if (!(y1 > y0) || keep >= 1) return;
    const H = y1 - y0 + feather * 2;
    const f = feather / H;
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1 - keep;
      const gr = ctx.createLinearGradient(0, y0 - feather, 0, y1 + feather);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(f, "rgba(0,0,0,1)");
      gr.addColorStop(1 - f, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(this.ox - 4, y0 - feather, this.w + 8, H);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 1;
    }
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
  /** Close the open subpath on both canvases. */
  close(): void {
    this.c.closePath();
    if (this.glowOn) this.g.closePath();
  }
  /** A dash pattern for the next strokes (null for solid). In CSS px. */
  dash(on: number[] | null): void {
    const d = on ?? [];
    this.c.setLineDash(d);
    this.g.setLineDash(d);
  }
  /** Stroke the open path. `glow` scales the bloom (0 skips it). */
  stroke(a: number, width = 1.2, hot = false, glow = 1): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = hot ? this.pal.hot : this.pal.ink;
    c.lineWidth = width;
    c.stroke();
    if (this.glowOn && glow > 0) {
      const g = this.g;
      const ga = A * glow * (hot ? 0.95 : 0.8);
      g.globalAlpha = ga > 1 ? 1 : ga;
      g.strokeStyle = hot ? this.pal.glowHot : this.pal.glowCool;
      g.lineWidth = 6 + width * 2;
      g.stroke();
    }
  }
  /** Fill the open path on the crisp canvas; `glow` also lays it on the glow canvas. */
  fill(a: number, hot = false, glow = 0): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    this.c.globalAlpha = A > 1 ? 1 : A;
    this.c.fillStyle = hot ? this.pal.hot : this.pal.ink;
    this.c.fill();
    if (this.glowOn && glow > 0) {
      const ga = A * glow;
      this.g.globalAlpha = ga > 1 ? 1 : ga;
      this.g.fillStyle = hot ? this.pal.glowHot : this.pal.glowCool;
      this.g.fill();
    }
  }

  /**
   * Stroke a projected polyline (stride 3), drawing only the first `t` of it
   * by parameter. Returns true when it stopped part-way, with the tip in
   * `tip`, so the caller can put a plotter head there.
   */
  poly(buf: Float32Array, n: number, t: number, a: number, width = 1.2, hot = false, glow = 1, tip?: Float32Array): boolean {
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

  /** A bare segment. */
  line(x1: number, y1: number, x2: number, y2: number, a: number, width = 1, hot = false, glow = 1): void {
    this.open(glow > 0);
    this.mv(x1, y1);
    this.ln(x2, y2);
    this.stroke(a, width, hot, glow);
  }

  /** A segment drawn only to its first `t`; returns the tip. */
  lineTo(x1: number, y1: number, x2: number, y2: number, t: number, a: number, width = 1, hot = false, glow = 1, tip?: Float32Array): boolean {
    if (t <= 0) return false;
    const k = t > 1 ? 1 : t;
    const ex = x1 + (x2 - x1) * k;
    const ey = y1 + (y2 - y1) * k;
    this.line(x1, y1, ex, ey, a, width, hot, glow);
    if (tip) {
      tip[0] = ex;
      tip[1] = ey;
    }
    return k < 1;
  }

  /** Screen-space rectangle outline. */
  rect(x: number, y: number, w: number, h: number, a: number, width = 1, hot = false, glow = 1): void {
    this.open(glow > 0);
    this.mv(x, y);
    this.ln(x + w, y);
    this.ln(x + w, y + h);
    this.ln(x, y + h);
    this.close();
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

  /** Screen-space arc, from angle a0 to a1 (radians, canvas convention). */
  arc(x: number, y: number, r: number, a0: number, a1: number, a: number, width = 1, hot = false, glow = 1): void {
    if (r <= 0.2 || a1 <= a0) return;
    this.c.beginPath();
    this.c.arc(x, y, r, a0, a1);
    this.glowOn = glow > 0;
    if (this.glowOn) {
      this.g.beginPath();
      this.g.arc(x, y, r, a0, a1);
    }
    this.stroke(a, width, hot, glow);
  }

  /** Solid dot with bloom. */
  dot(x: number, y: number, r: number, a: number, hot = true): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.fillStyle = hot ? this.pal.hot : this.pal.ink;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    const g = this.g;
    g.globalAlpha = Math.min(1, A * 0.9);
    g.fillStyle = hot ? this.pal.glowHot : this.pal.glowCool;
    g.beginPath();
    g.arc(x, y, r + 7, 0, Math.PI * 2);
    g.fill();
  }

  /** Soft radial light. A large one goes on the glow canvas, where it costs a sixteenth. */
  bloom(x: number, y: number, r: number, a: number): void {
    const A = a * this.alpha;
    if (A <= 0.003 || r < 1) return;
    const ctx = r >= 48 ? this.g : this.c;
    ctx.globalAlpha = A > 1 ? 1 : A;
    ctx.drawImage(this.blob, x - r, y - r, r * 2, r * 2);
  }

  /**
   * Low, wide light with no hot core: the evening and the morning on the
   * horizon. An ellipse of the haze texture, on the glow canvas only, where
   * it costs a sixteenth and the upscale softens it further.
   */
  haze(x: number, y: number, rx: number, ry: number, a: number): void {
    const A = a * this.alpha;
    if (A <= 0.003 || rx < 1 || ry < 1) return;
    const g = this.g;
    g.globalAlpha = A > 1 ? 1 : A;
    g.drawImage(this.mist, x - rx, y - ry, rx * 2, ry * 2);
  }

  /** A plotter head: hot core, crosshair ticks, bloom. */
  head(x: number, y: number, a = 1): void {
    const A = a * this.alpha;
    if (A <= 0.01) return;
    this.bloom(x, y, 16, a * 0.9);
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = this.pal.hot;
    c.lineWidth = 1;
    c.setLineDash([]);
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
  label(text: string, x: number, y: number, a: number, opts: { hot?: boolean; align?: "l" | "r" | "c"; size?: number; knock?: boolean } = {}): number {
    const A = a * this.alpha * this.labelK;
    const size = opts.size ?? 10;
    const s = this.sprite(text, size, !!opts.hot);
    if (A <= 0.01) return s.w;
    const dx = opts.align === "r" ? -s.w : opts.align === "c" ? -s.w / 2 : 0;
    const lx = Math.round(x + dx);
    const ly = Math.round(y - s.h / 2);
    if (ly + s.h > this.noLabel0 && ly < this.noLabel1) return s.w;
    const c = this.c;
    // A drafting label interrupts whatever runs under it: knock a gap out of
    // the lines and their glow first.
    if (opts.knock !== false) {
      const k = (A > 1 ? 1 : A) * 0.92;
      for (const ctx of [c, this.g]) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = k;
        ctx.fillStyle = "#000";
        ctx.fillRect(lx - 5, ly + 1, s.w + 10, s.h - 2);
        ctx.globalCompositeOperation = "lighter";
      }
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
    x.fillStyle = hot ? this.pal.hot : this.pal.ink;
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

/** The haze: the lit colour warming toward the pale at its middle, no core. */
function makeMist([core, lit, deep]: [RGB, RGB, RGB]): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const x = cv.getContext("2d")!;
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, rgba(mix(lit, core, 0.25), 0.5));
  gr.addColorStop(0.3, rgba(lit, 0.3));
  gr.addColorStop(0.62, rgba(deep, 0.1));
  gr.addColorStop(1, rgba(deep, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return cv;
}

function makeBlob([core, lit, deep]: [RGB, RGB, RGB]): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const x = cv.getContext("2d")!;
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, rgba(core, 0.95));
  gr.addColorStop(0.12, rgba(lit, 0.55));
  gr.addColorStop(0.35, rgba(deep, 0.22));
  gr.addColorStop(0.7, rgba(deep, 0.06));
  gr.addColorStop(1, rgba(deep, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return cv;
}
