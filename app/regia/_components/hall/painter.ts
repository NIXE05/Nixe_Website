import { mix, readTheme, rgba, type RGB } from "@/lib/theme";

/**
 * The hall's painter. A variant of the Services engine's Painter
 * (components/services/scene/engine.ts, read-only), which hard-codes NIXE's
 * blueprint blue: this one takes its light from the page's theme instead,
 * read through lib/theme.ts when the scene mounts (and again whenever X-ray
 * flips), so on /regia the drawing is the theme's copper and its highlights
 * the night's warm white.
 *
 * Same technique as the engine: two canvases, a crisp one at full resolution
 * and a quarter-resolution glow one that the compositor upscales into a soft
 * bloom for free; `lighter` compositing on both, so where lines cross they add
 * up and burn toward white the way light does. Immediate mode: nothing is
 * retained between frames, so a frame is a pure function of its inputs and the
 * scroll can scrub it backwards and forwards.
 *
 * Added for the hall: batched dots (a whole floor of chairs is one path) and
 * screen-space helpers for stamps and packets.
 */

export const GLOW_SCALE = 0.25;

export type Palette = {
  /** Line colour: the lit drawing colour. */
  line: string;
  /** Highlights: the night's pale, warmed by the drawing colour. */
  hot: string;
  glowCool: string;
  glowHot: string;
  /** The ground, for knock-outs that must read as paper, not as holes. */
  ground: RGB;
  lit: RGB;
  pale: RGB;
};

/** The palette, read from the theme now. Call at mount and on X-ray. */
export function readPalette(): Palette {
  const t = readTheme();
  const lit = t.schemLit;
  const pale = t.nightFg;
  return {
    // The crisp line a touch lighter than the lit colour, so a hairline reads
    // as light rather than as orange; the bloom carries the saturation.
    line: rgba(mix(lit, pale, 0.14)),
    hot: rgba(mix(pale, lit, 0.26)),
    glowCool: rgba(mix(lit, t.schem, 0.3)),
    glowHot: rgba(mix(lit, pale, 0.4)),
    ground: t.night,
    lit,
    pale,
  };
}

type Sprite = { c: HTMLCanvasElement; w: number; h: number };

export class Painter {
  readonly c: CanvasRenderingContext2D;
  readonly g: CanvasRenderingContext2D;
  w = 1;
  h = 1;
  dpr = 1;
  /** Global multiplier, for dissolves. */
  alpha = 1;
  /** Extra multiplier for labels. */
  labelK = 1;
  /** Where the canvas's top-left sits in drawing space, in CSS px. The
   *  pinned stage's canvas covers only the region the plan uses, but the
   *  scene keeps drawing in stage coordinates. */
  ox = 0;
  oy = 0;
  private pal: Palette;
  private glowOn = true;
  private mono = "monospace";
  private sprites = new Map<string, Sprite>();
  private blob: HTMLCanvasElement;
  private disposed = false;

  constructor(crisp: HTMLCanvasElement, glow: HTMLCanvasElement, pal: Palette) {
    const c = crisp.getContext("2d");
    const g = glow.getContext("2d");
    if (!c || !g) throw new Error("2d context unavailable");
    this.c = c;
    this.g = g;
    this.pal = pal;
    this.blob = makeBlob(pal);
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim();
    if (fam) this.mono = fam;
    // Labels are cached as bitmaps, so a cache built on the fallback face
    // has to be dropped once the real one arrives.
    document.fonts
      ?.load(`500 10px ${this.mono}`)
      .then(() => {
        if (!this.disposed) this.sprites.clear();
      })
      .catch(() => {});
  }

  /** New colours (the theme was re-read): labels and the bloom are rebuilt. */
  setPalette(pal: Palette): void {
    this.pal = pal;
    this.blob = makeBlob(pal);
    this.sprites.clear();
  }

  get palette(): Palette {
    return this.pal;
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

  /** Feather an edge of the canvas, so nothing ends on a hard line. */
  fade(edge: "l" | "r" | "t" | "b", at: number, size: number): void {
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      let gr: CanvasGradient;
      if (edge === "l" || edge === "r") {
        gr = edge === "l" ? ctx.createLinearGradient(at, 0, at + size, 0) : ctx.createLinearGradient(at, 0, at - size, 0);
      } else {
        gr = edge === "t" ? ctx.createLinearGradient(0, at, 0, at + size) : ctx.createLinearGradient(0, at, 0, at - size);
      }
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      const x = this.ox - 10;
      const y = this.oy - 10;
      if (edge === "l") ctx.fillRect(at - 4000, y, size + 4000, this.h + 20);
      else if (edge === "r") ctx.fillRect(at - size, y, size + 4000, this.h + 20);
      else if (edge === "t") ctx.fillRect(x, at - 4000, this.w + 20, size + 4000);
      else ctx.fillRect(x, at - size, this.w + 20, size + 4000);
      ctx.globalCompositeOperation = "lighter";
    }
  }

  /** Knock the drawing back to `keep` inside a rectangle (no feather): the
   *  ground under a title block. */
  knock(x0: number, y0: number, x1: number, y1: number, keep = 0): void {
    for (const ctx of [this.c, this.g]) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1 - keep;
      ctx.fillStyle = "#000";
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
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
  arcTo(x: number, y: number, r: number, a0: number, a1: number, ccw = false): void {
    this.c.arc(x, y, r, a0, a1, ccw);
    if (this.glowOn) this.g.arc(x, y, r, a0, a1, ccw);
  }
  /** Stroke the open path. `glow` scales the bloom (0 skips it). */
  stroke(a: number, width = 1.2, hot = false, glow = 1): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.strokeStyle = hot ? this.pal.hot : this.pal.line;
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
  /** Fill the open path (crisp only, for faint surfaces). */
  fill(a: number, hot = false): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    this.c.globalAlpha = A > 1 ? 1 : A;
    this.c.fillStyle = hot ? this.pal.hot : this.pal.line;
    this.c.fill();
  }
  /** Fill the open path on the glow canvas too: a lit floor, a pool of light. */
  fillGlow(a: number, hot = false): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    this.c.globalAlpha = A > 1 ? 1 : A;
    this.c.fillStyle = hot ? this.pal.hot : this.pal.line;
    this.c.fill();
    if (this.glowOn) {
      this.g.globalAlpha = Math.min(1, A * 1.6);
      this.g.fillStyle = hot ? this.pal.glowHot : this.pal.glowCool;
      this.g.fill();
    }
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

  /** Solid dot with bloom. */
  dot(x: number, y: number, r: number, a: number, hot = true): void {
    const A = a * this.alpha;
    if (A <= 0.003) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.fillStyle = hot ? this.pal.hot : this.pal.line;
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

  /**
   * Many dots, one path per canvas: `xy` is stride 2, `n` points. `glowR`
   * is the bloom's radius (0 for none).
   */
  dots(xy: Float32Array, n: number, r: number, a: number, hot = true, glowR = 5): void {
    const A = a * this.alpha;
    if (A <= 0.003 || n <= 0) return;
    const c = this.c;
    c.globalAlpha = A > 1 ? 1 : A;
    c.fillStyle = hot ? this.pal.hot : this.pal.line;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xy[i * 2];
      const y = xy[i * 2 + 1];
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, Math.PI * 2);
    }
    c.fill();
    if (glowR > 0) {
      const g = this.g;
      g.globalAlpha = Math.min(1, A * 0.85);
      g.fillStyle = hot ? this.pal.glowHot : this.pal.glowCool;
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const x = xy[i * 2];
        const y = xy[i * 2 + 1];
        g.moveTo(x + glowR, y);
        g.arc(x, y, glowR, 0, Math.PI * 2);
      }
      g.fill();
    }
  }

  /**
   * Soft radial light. A large one goes on the glow canvas: it is soft anyway,
   * and there it costs a sixteenth of the pixels.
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

  /** Mono label, cached as a bitmap. `align` is the anchor: l, r or c. */
  label(
    text: string,
    x: number,
    y: number,
    a: number,
    opts: { hot?: boolean; align?: "l" | "r" | "c"; size?: number; knock?: boolean } = {},
  ): number {
    const A = a * this.alpha * this.labelK;
    const size = opts.size ?? 10;
    const s = this.sprite(text, size, !!opts.hot);
    if (A <= 0.01) return s.w;
    const dx = opts.align === "r" ? -s.w : opts.align === "c" ? -s.w / 2 : 0;
    const lx = Math.round(x + dx);
    const ly = Math.round(y - s.h / 2);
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

  /** Cut a label's bitmap ahead of time, so the first frame that prints it
   *  does not pay for the text rendering. */
  prime(text: string, size = 10, hot = false): void {
    this.sprite(text, size, hot);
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
    x.fillStyle = hot ? this.pal.hot : this.pal.line;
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
  const hot = mix(pal.pale, pal.lit, 0.12);
  const warm = mix(pal.lit, pal.pale, 0.4);
  gr.addColorStop(0, rgba(hot, 0.95));
  gr.addColorStop(0.12, rgba(warm, 0.55));
  gr.addColorStop(0.35, rgba(pal.lit, 0.22));
  gr.addColorStop(0.7, rgba(pal.lit, 0.06));
  gr.addColorStop(1, rgba(pal.lit, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return cv;
}
