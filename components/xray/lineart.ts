/**
 * Photographs and screenshots, drawn as their own line work.
 *
 * Each <img> is redrawn once as Sobel edges in the drawing's ink (with a
 * bloom on the dark sheets), cached as a blob URL, and shown in place of the
 * photo through CSS `content: url()` on the same element, so object-fit, the
 * box and the layout are untouched. The ink is the page theme's drawing
 * colour, passed in by the caller at the time it draws (XrayOverlay reads it
 * through lib/theme.ts), so /clavis draws its screenshots in amber and the
 * homepage in blue.
 *
 * Why not a live SVG filter (the obvious way)? It was built that way first.
 * Chrome rebuilds an SVG filter's graph on every hit test and pre-paint walk
 * of a filtered element, and the drafting cursor hit-tests on every scroll
 * event: traced at up to 118ms per hit test while scrolling the X-rayed
 * homepage. Promoting the images to layers moved the filter onto the
 * compositor, which then ran it every frame. A bitmap made once costs nothing
 * after that.
 *
 * The edge pass runs in a small inline worker (main-thread fallback), the
 * resize and PNG encode are the browser's. Results are cached per source,
 * size, sheet and ink for the session, so a second X-ray is instant and a
 * theme change can never reuse another theme's drawing.
 */

import type { RGB } from "@/lib/theme";

const GAIN = 2.4;
const CUT = 0.1;
/**
 * Edges are found at twice the device resolution the image is shown at and
 * the browser downsamples them. At 1x a screenshot's UI text is two or three
 * pixels tall and its edges merge into solid blobs; at 2x each glyph keeps
 * its own outline and the result reads as line work.
 */
const SUPERSAMPLE = 2;
/** Longest side of the bitmap the edge pass runs on, whatever the above asks. */
const MAX_SIDE = 2048;

/**
 * Sobel magnitude of luminance (flattened onto black, so a transparent icon's
 * silhouette is an edge too) written as the alpha of a flat ink. Self-contained
 * on purpose: its source is also the worker's.
 */
function sobel(buf: ArrayBuffer, w: number, h: number, r: number, g: number, b: number, gain: number, cut: number): ArrayBuffer {
  const s = new Uint8ClampedArray(buf);
  const n = w * h;
  const L = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    L[i] = ((0.2126 * s[p] + 0.7152 * s[p + 1] + 0.0722 * s[p + 2]) * s[p + 3]) / 65025;
  }
  const out = new Uint8ClampedArray(n * 4);
  for (let y = 0; y < h; y++) {
    const ya = (y > 0 ? y - 1 : 0) * w;
    const yb = y * w;
    const yc = (y < h - 1 ? y + 1 : h - 1) * w;
    for (let x = 0; x < w; x++) {
      const xa = x > 0 ? x - 1 : 0;
      const xc = x < w - 1 ? x + 1 : w - 1;
      const tl = L[ya + xa], tc = L[ya + x], tr = L[ya + xc];
      const ml = L[yb + xa], mr = L[yb + xc];
      const bl = L[yc + xa], bc = L[yc + x], br = L[yc + xc];
      let gx = tr + 2 * mr + br - (tl + 2 * ml + bl);
      let gy = bl + 2 * bc + br - (tl + 2 * tc + tr);
      gx = gx < 0 ? -gx : gx;
      gy = gy < 0 ? -gy : gy;
      if (gx > 1) gx = 1;
      if (gy > 1) gy = 1;
      let a = gain * (gx + gy) - cut;
      if (a <= 0) continue;
      if (a > 1) a = 1;
      const o = (yb + x) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = a * 255;
    }
  }
  return out.buffer;
}

// ── Worker ───────────────────────────────────────────────────────────────────
let worker: Worker | null | undefined;
let seq = 0;
const waiting = new Map<number, (buf: ArrayBuffer | null) => void>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    const src = `const sobel = ${sobel.toString()};
self.onmessage = (e) => {
  const d = e.data;
  const out = sobel(d.buf, d.w, d.h, d.r, d.g, d.b, d.gain, d.cut);
  self.postMessage({ id: d.id, buf: out }, [out]);
};`;
    const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = (e: MessageEvent<{ id: number; buf: ArrayBuffer }>) => {
      waiting.get(e.data.id)?.(e.data.buf);
      waiting.delete(e.data.id);
    };
    worker.onerror = () => {
      // Fall back to the main thread for this and every later image.
      for (const done of waiting.values()) done(null);
      waiting.clear();
      worker?.terminate();
      worker = null;
    };
  } catch {
    worker = null;
  }
  return worker;
}

function edges(buf: ArrayBuffer, w: number, h: number, ink: RGB): Promise<ArrayBuffer> {
  const wk = getWorker();
  const local = () => sobel(buf, w, h, ink[0], ink[1], ink[2], GAIN, CUT);
  if (!wk) return Promise.resolve(local());
  return new Promise((resolve) => {
    const id = ++seq;
    // Keep a copy: a transferred buffer is gone if the worker fails mid-job.
    const backup = buf.slice(0);
    waiting.set(id, (out) => resolve(out ?? sobel(backup, w, h, ink[0], ink[1], ink[2], GAIN, CUT)));
    wk.postMessage({ id, buf, w, h, r: ink[0], g: ink[1], b: ink[2], gain: GAIN, cut: CUT }, [buf]);
  });
}

// ── Public ───────────────────────────────────────────────────────────────────
const cache = new Map<string, Promise<string | null>>();

/** Rendering scale of the image's pixels on screen, from its object-fit. */
function displayScale(img: HTMLImageElement, w: number, h: number): number {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const fit = getComputedStyle(img).objectFit;
  if (fit === "contain" || fit === "scale-down") return Math.min(w / nw, h / nh);
  if (fit === "none") return 1;
  return Math.max(w / nw, h / nh);
}

/**
 * The line art for an image as it is shown right now, in `ink`, or null when
 * it cannot be made (not loaded, zero size, a tainted canvas). `dark` adds the
 * bloom the dark sheets carry.
 */
export function lineArt(img: HTMLImageElement, ink: RGB, dark: boolean): Promise<string | null> {
  if (!img.complete || !img.naturalWidth || !img.naturalHeight) return Promise.resolve(null);
  const box = img.getBoundingClientRect();
  if (box.width < 4 || box.height < 4) return Promise.resolve(null);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  // Supersampled against the size it is shown at, and capped so a large
  // photo cannot cost a multi-megapixel pass. `naturalWidth` is the
  // density-corrected size of whichever srcset candidate loaded, so going past
  // it usually still reads real pixels: next/image picks a candidate for the
  // device, not for this pass.
  const shown = displayScale(img, box.width, box.height) * dpr;
  let s = shown * SUPERSAMPLE;
  const long = Math.max(img.naturalWidth, img.naturalHeight) * s;
  if (long > MAX_SIDE) s *= MAX_SIDE / long;
  const W = Math.max(8, Math.round(img.naturalWidth * s));
  const H = Math.max(8, Math.round(img.naturalHeight * s));
  // Bitmap pixels per device pixel on screen: the bloom is sized in device
  // pixels, so it scales with this.
  const k = Math.max(1, s / Math.max(shown, 1e-3));
  const key = `${img.currentSrc || img.src}|${ink.join(",")}|${dark ? "d" : "l"}|${W}x${H}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const job = (async () => {
    try {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, W, H);
      const src = ctx.getImageData(0, 0, W, H);
      const out = await edges(src.data.buffer, W, H, ink);
      ctx.clearRect(0, 0, W, H);
      ctx.putImageData(new ImageData(new Uint8ClampedArray(out), W, H), 0, 0);

      let final: HTMLCanvasElement = c;
      if (dark) {
        // Luminous lines on the dark sheets: a soft bloom under the stroke.
        const g = document.createElement("canvas");
        g.width = W;
        g.height = H;
        const gx = g.getContext("2d");
        if (gx && "filter" in gx) {
          gx.filter = `blur(${Math.max(1.5, 2.2 * dpr) * k}px)`;
          gx.drawImage(c, 0, 0);
          gx.filter = "none";
          gx.drawImage(c, 0, 0);
          final = g;
        }
      }
      const blob = await new Promise<Blob | null>((res) => final.toBlob(res, "image/png"));
      return blob ? URL.createObjectURL(blob) : null;
    } catch {
      return null;
    }
  })();
  cache.set(key, job);
  return job;
}

/** Apply line art to one image (idempotent per source, ink and sheet). */
export async function drawImageAsLines(img: HTMLImageElement, ink: RGB, dark: boolean): Promise<void> {
  const want = `${img.currentSrc || img.src}|${ink.join(",")}|${dark ? "d" : "l"}`;
  if (img.dataset.xrArt === want) return;
  const url = await lineArt(img, ink, dark);
  if (!url || !img.isConnected) return;
  img.style.setProperty("--xr-art", `url("${url}")`);
  img.dataset.xrArt = want;
}
