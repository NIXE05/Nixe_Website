/**
 * The luminous-blueprint painter, in the page's theme.
 *
 * A copy of the Services engine's Painter (components/services/scene/engine.ts),
 * which draws in NIXE's blueprint blue from constants. This one takes its
 * colours from the theme primitives (lib/theme.ts readTheme()) when it is
 * created, so on /courtsy the court is plotted in system blue and the court
 * paint glows the night's own pale. The scene unmounts with the route, so a
 * colour read at construction is never carried into another theme.
 *
 * Same two-canvas trick as the original:
 *
 *   crisp  full resolution (capped at 2x). Every line, 1-1.5px.
 *   glow   a quarter of the linear resolution, upscaled by CSS: the same lines
 *          drawn wide there become a soft bloom for free. No shadowBlur, no
 *          CSS filter, no blur pass.
 *
 * Both draw with `lighter`, so crossings burn toward white, the way light does.
 * Added here: dashed strokes (construction and ghost courts) and a fill that
 * can land on the glow canvas (a court surface lit from inside).
 */

import { mix, readTheme, type RGB } from "@/lib/theme";

const NO_DASH: number[] = [];

/** Linear resolution of the glow canvas relative to CSS pixels. */
export const GLOW_SCALE = 0.25;

type Sprite = { c: HTMLCanvasElement; w: number; h: number };

const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

export type Palette = {
  hot: string;
  schem: string;
  glowCool: string;
  glowHot: string;
  /** The ground, for knockouts that must read as background. */
  ground: string;
  lit: RGB;
  hotRGB: RGB;
  deep: RGB;
};

/** The night palette, read from the theme now. */
export function readPalette(): Palette {
  const th = readTheme();
  const lit = th.schemLit;
  const hotRGB = th.nightFg;
  return {
    hot: css(hotRGB),
    schem: css(lit),
    // The bloom leans toward the deep drawing colour, as NIXE's does (its
    // #8EA2FF glows rgb(84,112,255)), and the hot bloom toward the pale.
    glowCool: css(mix(lit, th.schem, 0.38)),
    glowHot: css(mix(lit, hotRGB, 0.48)),
    ground: css(th.night),
    lit,
    hotRGB,
    deep: th.schem,
  };
}

export class Painter {
  readonly c: CanvasRenderingContext2D;
  readonly g: CanvasRenderingContext2D;
  readonly pal: Palette;
  w = 1;
  h = 1;
  dpr = 1;
  /** Global multiplier, for dissolves. */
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
  private disposed = false;
  private dashed = false;

  constructor(crisp: HTMLCanvasElement, glow: HTMLCanvasElement) {
    const c = crisp.getContext("2d");
    const g = glow.getContext("2d");
    if (!c || !g) throw new Error("2d context unavailable");
    this.c = c;
    this.g = g;
    this.pal = readPalette();
    this.blob = makeBlob(this.pal);
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim();
    if (fam) this.mono = fam;
    // Labels are cached as bitmaps; a cache built on the fallback face is
    // dropped once the real one arrives.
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
    if (this.dashed) this.dash(null);
  }

  /** Dashed strokes until `dash(null)`. Lengths in CSS px. */
  dash(pattern: readonly number[] | null): void {
    const p = (pattern ?? NO_DASH) as number[];
    this.c.setLineDash(p);
    this.g.setLineDash(p);
    this.dashed = p.length > 0;
  }

  /* ── feathering and bands (destination-out gradients) ── */

  private knock(ctx: CanvasRenderingContext2D, gr: CanvasGradient, x: number, y: number, w: number, h: number, a = 1): void {
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = a;
    ctx.fillStyle = gr;
    ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
  }

  fadeLeft(x0: number, w: number): void {
    for (const ctx of [this.c, this.g]) {
      const gr = ctx.createLinearGradient(x0, 0, x0 + w, 0);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      this.knock(ctx, gr, x0 - 4, this.oy - 4, w + 4, this.h + 8);
    }
  }

  fadeTop(y0: number, h: number): void {
    for (const ctx of [this.c, this.g]) {
      const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      this.knock(ctx, gr, this.ox - 4, y0 - 4, this.w + 8, h + 4);
    }
  }

  fadeBottom(y1: number, h: number): void {
    for (const ctx of [this.c, this.g]) {
      const gr = ctx.createLinearGradient(0, y1 - h, 0, y1);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(1, "rgba(0,0,0,1)");
      this.knock(ctx, gr, this.ox - 4, y1 - h, this.w + 8, h + 4);
    }
  }

  /** Knock the linework back to `keep` across a horizontal band (behind a giant title). */
  dimBand(y0: number, y1: number, keep: number, feather = 22): void {
    if (!(y1 > y0) || keep >= 1) return;
    const H = y1 - y0 + feather * 2;
    const f = feather / H;
    for (const ctx of [this.c, this.g]) {
      const gr = ctx.createLinearGradient(0, y0 - feather, 0, y1 + feather);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(f, "rgba(0,0,0,1)");
      gr.addColorStop(1 - f, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      this.knock(ctx, gr, this.ox - 4, y0 - feather, this.w + 8, H, 1 - keep);
    }
  }

  /** Knock back an elliptical clearing (behind copy), soft at the edge. */
  clearing(x: number, y: number, rx: number, ry: number, keep: number): void {
    if (keep >= 1 || rx <= 0 || ry <= 0) return;
    for (const ctx of [this.c, this.g]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(0.55, "rgba(0,0,0,0.85)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1 - keep;
      ctx.fillStyle = gr;
      ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
      ctx.restore();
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
  close(): void {
    this.c.closePath();
    if (this.glowOn) this.g.closePath();
  }

  /** Stroke the open path. `glow` scales the bloom (0 skips it). */
  stroke(a: number, width = 1.2, hot = false, glow = 1): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = hot ? this.pal.hot : this.pal.schem;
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

  /** Fill the open path: crisp by default, or into the bloom too. */
  fill(a: number, hot = false, glow = 0): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    this.c.globalAlpha = A > 1 ? 1 : A;
    this.c.fillStyle = hot ? this.pal.hot : this.pal.schem;
    this.c.fill();
    if (glow > 0 && this.glowOn) {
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

  /**
   * Stroke the part of a projected polyline between parameters `t0` and `t1`
   * (0..1 along its vertices). The ink that follows a plotted outline is the
   * range [0, ink]; the outline still ahead of it is [ink, t]. Returns the
   * end point in `tip` when the range stops short of the end.
   */
  polyRange(
    buf: Float32Array,
    n: number,
    t0: number,
    t1: number,
    a: number,
    width = 1.2,
    hot = false,
    glow = 1,
    tip?: Float32Array,
  ): boolean {
    if (n < 2 || t1 <= t0 || t1 <= 0) return false;
    const f0 = Math.max(0, t0) * (n - 1);
    const f1 = Math.min(1, t1) * (n - 1);
    const i0 = Math.floor(f0);
    const i1 = Math.floor(f1);
    this.open(glow > 0);
    {
      const r = f0 - i0;
      const o = i0 * 3;
      const x = i0 < n - 1 ? buf[o] + (buf[o + 3] - buf[o]) * r : buf[o];
      const y = i0 < n - 1 ? buf[o + 1] + (buf[o + 4] - buf[o + 1]) * r : buf[o + 1];
      this.mv(x, y);
    }
    for (let i = i0 + 1; i <= i1; i++) this.ln(buf[i * 3], buf[i * 3 + 1]);
    let partial = false;
    if (i1 < n - 1) {
      const r = f1 - i1;
      const o = i1 * 3;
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

  line(x1: number, y1: number, x2: number, y2: number, a: number, width = 1, hot = false, glow = 1): void {
    this.open(glow > 0);
    this.mv(x1, y1);
    this.ln(x2, y2);
    this.stroke(a, width, hot, glow);
  }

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

  /** An arc of a screen-space circle, from angle a0 through `sweep`. */
  arc(x: number, y: number, r: number, a0: number, sweep: number, a: number, width = 1, hot = false, glow = 1): void {
    if (r <= 0.2 || sweep <= 0) return;
    this.c.beginPath();
    this.c.arc(x, y, r, a0, a0 + sweep);
    this.glowOn = glow > 0;
    if (this.glowOn) {
      this.g.beginPath();
      this.g.arc(x, y, r, a0, a0 + sweep);
    }
    this.stroke(a, width, hot, glow);
  }

  /** A lit dot. `halo` is the bloom's reach beyond the dot (px, drawn on the
   *  quarter-resolution glow canvas): 7 for a plotter's nib, small for an
   *  anchor that must not read as a light. */
  dot(x: number, y: number, r: number, a: number, hot = true, halo = 7): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.fillStyle = hot ? this.pal.hot : this.pal.schem;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    if (halo <= 0) return;
    const g = this.g;
    g.globalAlpha = Math.min(1, A * (halo >= 7 ? 0.9 : 0.5));
    g.fillStyle = hot ? this.pal.glowHot : this.pal.glowCool;
    g.beginPath();
    g.arc(x, y, r + halo, 0, Math.PI * 2);
    g.fill();
  }

  /** A filled disc on the crisp canvas only: a surface, not a light. */
  disc(x: number, y: number, r: number, a: number, hot = true): void {
    const A = a * this.alpha;
    if (A <= 0.003 || r <= 0.2) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.fillStyle = hot ? this.pal.hot : this.pal.schem;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  /** A hairline rectangle in the drawing colour (a tag's frame). */
  rect(x: number, y: number, w: number, h: number, a: number): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = this.pal.schem;
    c.lineWidth = 1;
    c.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
  }

  /** Soft radial light. A large one goes on the glow canvas, where it is cheap. */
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
    c.strokeStyle = this.pal.hot;
    c.lineWidth = 1;
    if (this.dashed) c.setLineDash([]);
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

  /**
   * Mono label, cached as a bitmap. `align` is the anchor: l, r or c. A label
   * knocks a gap out of whatever runs under it first, as drafting lettering
   * interrupts the line it sits on. Returns its width.
   */
  label(
    text: string,
    x: number,
    y: number,
    a: number,
    opts: { hot?: boolean; align?: "l" | "r" | "c"; size?: number; weight?: number; knock?: number } = {},
  ): number {
    const A = a * this.alpha * this.labelK;
    const size = opts.size ?? 10;
    const weight = opts.weight ?? 500;
    const s = this.sprite(text, size, !!opts.hot, weight);
    if (A <= 0.01) return s.w;
    const dx = opts.align === "r" ? -s.w : opts.align === "c" ? -s.w / 2 : 0;
    const lx = Math.round(x + dx);
    const ly = Math.round(y - s.h / 2);
    if (ly + s.h > this.noLabel0 && ly < this.noLabel1) return s.w;
    const k = (A > 1 ? 1 : A) * (opts.knock ?? 0.92);
    if (k > 0) {
      for (const ctx of [this.c, this.g]) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = k;
        ctx.fillStyle = "#000";
        ctx.fillRect(lx - 5, ly + 1, s.w + 10, s.h - 2);
        ctx.globalCompositeOperation = "lighter";
      }
    }
    const c = this.c;
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = A > 1 ? 1 : A;
    c.drawImage(s.c, lx, ly, s.w, s.h);
    c.globalCompositeOperation = "lighter";
    return s.w;
  }

  measure(text: string, size = 10, weight = 500): number {
    return this.sprite(text, size, false, weight).w;
  }

  private sprite(text: string, size: number, hot: boolean, weight: number): Sprite {
    const key = `${size}|${weight}|${hot ? 1 : 0}|${text}`;
    const hit = this.sprites.get(key);
    if (hit) return hit;
    const dpr = this.dpr;
    const track = size * 0.16;
    const font = `${weight} ${size}px ${this.mono}`;
    const m = document.createElement("canvas").getContext("2d")!;
    m.font = font;
    let w = 0;
    for (const ch of text) w += m.measureText(ch).width + track;
    w = Math.ceil(w - track + 2);
    const h = Math.ceil(size * 1.5);
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    const x = cv.getContext("2d")!;
    x.scale(dpr, dpr);
    x.font = font;
    x.textBaseline = "middle";
    x.fillStyle = hot ? this.pal.hot : this.pal.schem;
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

function makeBlob(pal: Palette): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const x = cv.getContext("2d")!;
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  const [hr, hg, hb] = pal.hotRGB;
  const pale = mix(pal.lit, pal.hotRGB, 0.55);
  const deep = mix(pal.lit, pal.deep, 0.35);
  gr.addColorStop(0, `rgba(${hr},${hg},${hb},0.95)`);
  gr.addColorStop(0.12, `rgba(${pale[0]},${pale[1]},${pale[2]},0.55)`);
  gr.addColorStop(0.35, `rgba(${pal.lit[0]},${pal.lit[1]},${pal.lit[2]},0.22)`);
  gr.addColorStop(0.7, `rgba(${deep[0]},${deep[1]},${deep[2]},0.06)`);
  gr.addColorStop(1, `rgba(${deep[0]},${deep[1]},${deep[2]},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return cv;
}
