/**
 * The theme primitives (the --th-* colours on :root, app/globals.css) for code
 * that cannot use a CSS variable: canvas drawing and generated bitmaps.
 *
 * Read them when you draw, not once at mount. The overlays in the root layout
 * (X-ray, the cursor, plot marks) outlive client-side navigation, and the
 * theme changes with the route (/clavis draws in amber, / in blueprint blue),
 * so a colour cached across a navigation paints the previous page's palette.
 * One read is a getComputedStyle on <html>: cheap, but not per frame.
 */

export type RGB = [number, number, number];

const VARS = {
  paper: "--th-paper",
  bone: "--th-bone",
  fg: "--th-fg",
  night: "--th-night",
  nightRaise: "--th-night-raise",
  nightFg: "--th-night-fg",
  ink: "--th-ink",
  schem: "--th-schem",
  schemLit: "--th-schem-lit",
  schemBg: "--th-schem-bg",
  schemBgDark: "--th-schem-bg-dark",
  shadow: "--th-shadow",
  accent: "--th-accent",
} as const;

export type Theme = Record<keyof typeof VARS, RGB>;

/** NIXE's own values: used only if a primitive is missing or unreadable. */
const NIXE: Theme = {
  paper: [244, 246, 250],
  bone: [233, 237, 245],
  fg: [11, 16, 32],
  night: [5, 10, 28],
  nightRaise: [11, 18, 48],
  nightFg: [238, 242, 255],
  ink: [7, 12, 29],
  schem: [43, 75, 242],
  schemLit: [142, 162, 255],
  schemBg: [238, 242, 254],
  schemBgDark: [8, 16, 50],
  shadow: [24, 36, 90],
  accent: [11, 16, 32],
};

let probe: CanvasRenderingContext2D | null | undefined;

/**
 * Any CSS colour as a triple. Hex and rgb() are parsed directly; anything else
 * goes through a canvas, which normalises it. That matters because the CSS
 * pipeline minifies the primitives as it sees fit (#000000 arrives as #000,
 * and a value that happens to equal a named colour would arrive as its name).
 */
export function parseRGB(v: string): RGB | null {
  const s = v.trim();
  if (!s) return null;
  const hit = direct(s);
  if (hit) return hit;
  if (probe === undefined) probe = document.createElement("canvas").getContext("2d");
  if (!probe) return null;
  probe.fillStyle = "#010203";
  probe.fillStyle = s;
  const out = String(probe.fillStyle);
  // An unparseable value leaves the sentinel in place.
  return out === "#010203" ? null : direct(out);
}

function direct(s: string): RGB | null {
  let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const h = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  return m ? [+m[1], +m[2], +m[3]] : null;
}

/** The current page's theme. Call it at draw or activation time. */
export function readTheme(): Theme {
  const cs = getComputedStyle(document.documentElement);
  const out = { ...NIXE };
  for (const k of Object.keys(VARS) as (keyof Theme)[]) {
    out[k] = parseRGB(cs.getPropertyValue(VARS[k])) ?? NIXE[k];
  }
  return out;
}

/**
 * The relative luminance of NIXE's drawing colour, #2B4BF2. X-ray draws type
 * on its light sheets in the theme's drawing colour deepened to no lighter
 * than this, so every theme's sheet reads at NIXE's contrast (xray.css,
 * --xr-ink).
 */
export const XR_INK_LUMINANCE = 0.1196;

const toLinear = (v: number) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const toByte = (l: number) =>
  Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055));

/**
 * `c` scaled in linear light until its relative luminance is at most `y`: the
 * same hue, deeper. The canvas twin of xray.css's --xr-ink.
 */
export function deepen(c: RGB, y: number): RGB {
  const l = c.map(toLinear);
  const lum = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  const k = lum > y ? y / lum : 1;
  return [toByte(l[0] * k), toByte(l[1] * k), toByte(l[2] * k)];
}

/**
 * Development check. A product's theme marker (`<div data-theme="clavis">`,
 * its layout.tsx) only works as a direct child of <body>: the theme swap on
 * <html> (`:root:has(> body > [data-theme=…])`, globals.css) and X-ray's rules
 * for a product's nav all look for it there. Wrapping the root layout's
 * children in anything would drop every product's theme without an error,
 * so say so in the console instead.
 */
export function checkThemeMarker(): void {
  const marker = document.querySelector("[data-theme]");
  if (marker && marker.parentElement !== document.body) {
    console.error(
      `[theme] <${marker.tagName.toLowerCase()} data-theme="${marker.getAttribute("data-theme")}"> is not a direct child of <body>, so its theme does not apply. See app/globals.css, "THEME → TONES".`,
    );
  }
}

/** `a` moved `t` of the way to `b`: CSS `color-mix(in srgb, a (1-t), b t)`. */
export const mix = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

export const rgba = (c: RGB, a = 1): string => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
