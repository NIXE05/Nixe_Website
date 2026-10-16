/**
 * The /pico globe's painter: the luminous-blueprint renderer of the homepage
 * Services scenes (components/services/scene/engine.ts), redrawn in the
 * page's theme instead of NIXE blue. That engine's colours are constants, so
 * this is a variant rather than an import.
 *
 * Two stacked canvases, as there:
 *
 *   crisp  full resolution (capped at 2x): every line and dot.
 *   glow   a quarter of the linear resolution, upscaled by CSS. The same
 *          strokes drawn wide; the compositor's bilinear upscale turns them
 *          into bloom for free. No shadowBlur, no filter, no blur pass.
 *
 * Both draw with `lighter` compositing, so where light overlaps it adds up
 * and burns toward white: a dense run of cities glows the way a coast at
 * night does.
 *
 * Colours come from readTheme() (lib/theme.ts), read when the host mounts a
 * painter, so the globe is teal on /pico because the page is, not because
 * this file says so.
 */
import { mix, type RGB, type Theme } from "@/lib/theme";

export const GLOW_SCALE = 0.25;

type Sprite = { c: HTMLCanvasElement; w: number; h: number };

const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
const cssA = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export type Palette = {
  /** The lit drawing colour (--th-schem-lit). */
  lit: string;
  /** Near-white, tinted toward the drawing: the hottest lines and labels. */
  hot: string;
  glowCool: string;
  glowHot: string;
  /** The page's night, for knocking gaps under labels. */
  night: string;
  litRGB: RGB;
  hotRGB: RGB;
};

export function paletteFrom(t: Theme): Palette {
  const hot = mix(t.nightFg, t.schemLit, 0.14);
  return {
    lit: css(t.schemLit),
    hot: css(hot),
    glowCool: css(mix(t.schemLit, t.schem, 0.38)),
    glowHot: css(mix(t.nightFg, t.schemLit, 0.55)),
    night: css(t.night),
    litRGB: t.schemLit,
    hotRGB: hot,
  };
}

export class GlobePainter {
  readonly c: CanvasRenderingContext2D;
  readonly g: CanvasRenderingContext2D;
  w = 1;
  h = 1;
  dpr = 1;
  /** Global multiplier, for fades. */
  alpha = 1;
  pal: Palette;
  private mono = "monospace";
  private sprites = new Map<string, Sprite>();
  private blob: HTMLCanvasElement;
  private halo: HTMLCanvasElement | null = null;
  private haloKey = "";
  private glowOn = true;
  private disposed = false;
  /** Resolves once the mono face is in (or failed to load). */
  private ready: Promise<void>;
  /** Advance widths, so measuring never cuts a bitmap. */
  private widths = new Map<string, number>();
  private mctx: CanvasRenderingContext2D | null = null;

  constructor(crisp: HTMLCanvasElement, glow: HTMLCanvasElement, theme: Theme) {
    const c = crisp.getContext("2d");
    const g = glow.getContext("2d");
    if (!c || !g) throw new Error("2d context unavailable");
    this.c = c;
    this.g = g;
    this.pal = paletteFrom(theme);
    this.blob = makeBlob(theme);
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim();
    if (fam) this.mono = fam;
    // Labels are cached bitmaps: a cache cut from the fallback face is
    // dropped once the real one is in.
    this.ready = (document.fonts ? document.fonts.load(`500 10px ${this.mono}`) : Promise.resolve([]))
      .then(() => {
        if (this.disposed) return;
        this.sprites.clear();
        this.glyphs.clear();
        this.widths.clear();
      })
      .catch(() => {});
  }

  /**
   * Cut label bitmaps ahead of need, a few per idle slice, once the face is
   * in. A label first drawn mid-scroll otherwise cuts its canvas on that
   * frame: measured on /pico, the frame where the trips' callouts first
   * appear ran to 33 ms. `glyphs` are character sets for the live labels.
   */
  warm(
    labels: readonly (readonly [string, number, boolean])[],
    glyphs: readonly (readonly [string, number, boolean])[] = [],
  ): void {
    void this.ready.then(() => {
      if (this.disposed) return;
      const jobs: (() => void)[] = [];
      for (const [t, size, hot] of labels) jobs.push(() => void this.sprite(t, size, hot));
      for (const [chars, size, hot] of glyphs) {
        for (const ch of new Set(chars)) if (ch !== " ") jobs.push(() => void this.glyph(ch, size, hot));
      }
      const idle = typeof window.requestIdleCallback === "function";
      const slice = (deadline?: IdleDeadline) => {
        if (this.disposed) return;
        const end = performance.now() + (deadline ? Math.max(1, deadline.timeRemaining() - 1) : 5);
        do jobs.shift()!();
        while (jobs.length && performance.now() < end);
        if (jobs.length) next();
      };
      const next = () => {
        if (idle) window.requestIdleCallback(slice, { timeout: 1500 });
        else window.setTimeout(() => slice(), 40);
      };
      if (jobs.length) next();
    });
  }

  private measurer(size: number): CanvasRenderingContext2D {
    if (!this.mctx) this.mctx = document.createElement("canvas").getContext("2d")!;
    this.mctx.font = `500 ${size}px ${this.mono}`;
    return this.mctx;
  }

  dispose(): void {
    this.disposed = true;
    this.sprites.clear();
    this.glyphs.clear();
    this.widths.clear();
  }

  resize(w: number, h: number, dpr: number): void {
    this.w = w;
    this.h = h;
    if (dpr !== this.dpr) {
      this.sprites.clear();
      this.glyphs.clear();
    }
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
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineJoin = "round";

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(GLOW_SCALE, 0, 0, GLOW_SCALE, 0, 0);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    g.lineJoin = "round";
    this.alpha = 1;
  }

  /* ── paths ── */

  /** A dash pattern in CSS px for the strokes that follow (null for solid).
   *  Dashes are set in screen space, so a train reads as a train at any
   *  scale. */
  dash(pattern: number[] | null): void {
    this.c.setLineDash(pattern ?? []);
    this.g.setLineDash(pattern ?? []);
  }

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
  stroke(a: number, width = 1.1, hot = false, glow = 1): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = hot ? this.pal.hot : this.pal.lit;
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

  /** An arc of a screen circle from angle a0 to a1 (radians, clockwise). */
  arcPath(x: number, y: number, r: number, a0: number, a1: number, a: number, width = 1, hot = false, glow = 1): void {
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
  dot(x: number, y: number, r: number, a: number, hot = true, bloom = 7): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.fillStyle = hot ? this.pal.hot : this.pal.lit;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    if (bloom > 0) {
      const g = this.g;
      g.globalAlpha = Math.min(1, A * 0.9);
      g.fillStyle = hot ? this.pal.glowHot : this.pal.glowCool;
      g.beginPath();
      g.arc(x, y, r + bloom, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** Soft radial light. Large ones go on the glow canvas, where they cost a
   *  sixteenth of the pixels. */
  bloom(x: number, y: number, r: number, a: number): void {
    const A = a * this.alpha;
    if (A <= 0.003 || r < 1) return;
    const ctx = r >= 48 ? this.g : this.c;
    ctx.globalAlpha = A > 1 ? 1 : A;
    ctx.drawImage(this.blob, x - r, y - r, r * 2, r * 2);
  }

  /** The atmosphere: a ring of light just outside the limb, on the glow
   *  canvas. Cached per radius, so a frame costs one drawImage. */
  atmosphere(x: number, y: number, r: number, a: number): void {
    const A = a * this.alpha;
    if (A <= 0.003 || r < 4) return;
    const key = `${Math.round(r)}`;
    if (!this.halo || this.haloKey !== key) {
      this.halo = makeHalo(r, this.pal.litRGB);
      this.haloKey = key;
    }
    const s = this.halo.width / GLOW_SCALE;
    this.g.globalAlpha = A > 1 ? 1 : A;
    this.g.drawImage(this.halo, x - s / 2, y - s / 2, s, s);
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
   * Mono label, cached as a bitmap. `align` is the anchor. It knocks a gap
   * out of whatever runs under it first, as a drafting label interrupts the
   * line it sits on.
   */
  label(
    text: string,
    x: number,
    y: number,
    a: number,
    opts: { hot?: boolean; align?: "l" | "r" | "c"; size?: number; knock?: boolean } = {},
  ): number {
    const A = a * this.alpha;
    const size = opts.size ?? 10;
    const s = this.sprite(text, size, !!opts.hot);
    if (A <= 0.01) return s.w;
    const dx = opts.align === "r" ? -s.w : opts.align === "c" ? -s.w / 2 : 0;
    const lx = Math.round(x + dx);
    const ly = Math.round(y - s.h / 2);
    const c = this.c;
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
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = A > 1 ? 1 : A;
    c.drawImage(s.c, lx, ly, s.w, s.h);
    c.globalCompositeOperation = "lighter";
    return s.w;
  }

  /**
   * A label whose text changes from frame to frame (a percentage, a count, a
   * coordinate), set a character at a time from cached glyph sprites. A
   * sprite per value would mint hundreds of bitmaps during a print and
   * flush the cache, re-cutting every static label in one frame.
   */
  labelLive(
    text: string,
    x: number,
    y: number,
    a: number,
    opts: { hot?: boolean; align?: "l" | "r" | "c"; size?: number } = {},
  ): number {
    const A = a * this.alpha;
    const size = opts.size ?? 10;
    const hot = !!opts.hot;
    const adv = this.glyph("0", size, hot).adv;
    const w = Math.ceil(text.length * adv - size * 0.16 + 2);
    if (A <= 0.01) return w;
    const dx = opts.align === "r" ? -w : opts.align === "c" ? -w / 2 : 0;
    const lx = Math.round(x + dx);
    const h = Math.ceil(size * 1.5);
    const ly = Math.round(y - h / 2);
    const c = this.c;
    const k = (A > 1 ? 1 : A) * 0.92;
    for (const ctx of [c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = k;
      ctx.fillStyle = "#000";
      ctx.fillRect(lx - 5, ly + 1, w + 10, h - 2);
      ctx.globalCompositeOperation = "lighter";
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = A > 1 ? 1 : A;
    let px = lx;
    for (const ch of text) {
      if (ch !== " ") {
        const g = this.glyph(ch, size, hot);
        c.drawImage(g.c, px, ly, g.w, g.h);
      }
      px += adv;
    }
    c.globalCompositeOperation = "lighter";
    return w;
  }

  /** A label's width as `label()` sets it, without cutting its bitmap. */
  measure(text: string, size = 10): number {
    const key = `${size}|${text}`;
    const hit = this.widths.get(key);
    if (hit !== undefined) return hit;
    const m = this.measurer(size);
    const track = size * 0.16;
    let w = 0;
    for (const ch of text) w += m.measureText(ch).width + track;
    w = Math.ceil(w - track + 2);
    this.widths.set(key, w);
    return w;
  }

  private glyphs = new Map<string, Sprite & { adv: number }>();
  private glyph(ch: string, size: number, hot: boolean): Sprite & { adv: number } {
    const key = `${size}|${hot ? 1 : 0}|${ch}`;
    const hit = this.glyphs.get(key);
    if (hit) return hit;
    const dpr = this.dpr;
    const adv = this.measurer(size).measureText("0").width + size * 0.16;
    const w = Math.ceil(adv + 2);
    const h = Math.ceil(size * 1.5);
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    const x = cv.getContext("2d")!;
    x.scale(dpr, dpr);
    x.font = `500 ${size}px ${this.mono}`;
    x.textBaseline = "middle";
    x.fillStyle = hot ? this.pal.hot : this.pal.lit;
    x.fillText(ch, 1, h / 2 + 0.5);
    const g = { c: cv, w, h, adv };
    this.glyphs.set(key, g);
    return g;
  }

  private sprite(text: string, size: number, hot: boolean): Sprite {
    const key = `${size}|${hot ? 1 : 0}|${text}`;
    const hit = this.sprites.get(key);
    if (hit) return hit;
    const dpr = this.dpr;
    const track = size * 0.16;
    const w = this.measure(text, size);
    const h = Math.ceil(size * 1.5);
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    const x = cv.getContext("2d")!;
    x.scale(dpr, dpr);
    x.font = `500 ${size}px ${this.mono}`;
    x.textBaseline = "middle";
    x.fillStyle = hot ? this.pal.hot : this.pal.lit;
    let px = 1;
    for (const ch of text) {
      x.fillText(ch, px, h / 2 + 0.5);
      px += x.measureText(ch).width + track;
    }
    const s = { c: cv, w, h };
    if (this.sprites.size > 300) this.sprites.clear();
    this.sprites.set(key, s);
    return s;
  }
}

function makeBlob(t: Theme): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const x = cv.getContext("2d")!;
  const hot = mix(t.nightFg, t.schemLit, 0.14);
  const mid = mix(t.nightFg, t.schemLit, 0.6);
  const lit = t.schemLit;
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, cssA(hot, 0.95));
  gr.addColorStop(0.12, cssA(mid, 0.55));
  gr.addColorStop(0.35, cssA(lit, 0.22));
  gr.addColorStop(0.7, cssA(lit, 0.06));
  gr.addColorStop(1, cssA(lit, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return cv;
}

/** A ring of light hugging radius r, at the glow canvas's resolution. */
function makeHalo(r: number, lit: RGB): HTMLCanvasElement {
  const R = r * 1.32;
  const size = Math.max(8, Math.ceil(R * 2 * GLOW_SCALE));
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const x = cv.getContext("2d")!;
  const c = size / 2;
  const k = size / (R * 2);
  const gr = x.createRadialGradient(c, c, r * 0.86 * k, c, c, R * k);
  gr.addColorStop(0, cssA(lit, 0));
  gr.addColorStop(0.22, cssA(lit, 0.16));
  gr.addColorStop(0.42, cssA(lit, 0.34));
  gr.addColorStop(0.58, cssA(lit, 0.14));
  gr.addColorStop(1, cssA(lit, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, size, size);
  return cv;
}
