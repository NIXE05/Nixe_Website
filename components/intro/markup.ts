import {
  APERTURE_MS,
  CLOCK_EVENT,
  DONE_MS,
  HANDOVER_MS,
  INTRO_X_MAX,
  INTRO_X_VW,
  SKIP_EVENT,
} from "@/lib/intro";
import { INK, MARK_H, MARK_W, SKELETON, X_NODE } from "@/lib/mark";

import { coBoot } from "./boot";
import { coFilm } from "./film";
import { LANDSCAPE, PORTRAIT, type SysLayout } from "./system";

/**
 * Builds the cold open's overlay markup: a canvas and the inline script that
 * plays the film on it. Server-side only; ColdOpen.tsx calls it during SSR.
 *
 * The script is real TypeScript serialised with Function.prototype.toString
 * (boot.ts runs it, film.ts is the engine it hands to a worker), followed by
 * the film's data as JSON: the mark's geometry from lib/mark.ts, the timeline,
 * the corner labels and the system layouts from system.ts.
 */

/** Absolute M/L/H/V path data to a flat [x0, y0, x1, y1, …] polyline. */
function polyline(d: string): number[] {
  const out: number[] = [];
  let x = 0;
  let y = 0;
  for (const [, cmd, args] of d.matchAll(/([MLHV])([^MLHV]*)/g)) {
    const n = args.trim().split(/[\s,]+/).map(Number);
    if (cmd === "H") x = n[0];
    else if (cmd === "V") y = n[0];
    else [x, y] = n;
    out.push(x, y);
  }
  return out;
}

// The X's strokes, measured from the vertical: ∠32.6°.
const [xa, ya, xb, yb] = polyline(INK[2].d);
const X_ANGLE = (Math.atan2(xb - xa, yb - ya) * 180) / Math.PI;

const HUD = {
  tl: "NIXE LABS · DRAWING 00 · IDENTITY",
  tr: "REV 2.0 · 2026",
  bl: "43.8561° N · 79.2673° W / 12.9716° N · 77.5946° E",
  /** Around the live scale readout. */
  br: ["SCALE ", " · SHEET 00"],
};

function layoutText(l: SysLayout): string {
  return [
    ...l.boxes.flatMap((b) => [b.n, b.l]),
    ...l.links.map((k) => k.l ?? ""),
    ...l.zones.map((z) => z.l),
    ...l.notes.map((n) => n.l),
  ].join("");
}

/** Film timeline, seconds. The aperture and the handover are the intro contract's. */
const TM = {
  h0: 0, h1: 0.26, // ignition: the horizontal streak
  v0: 0.07, v1: 0.31, // the vertical
  x0: 0.13, // the crosshair blooms
  g0: 0.12, g1: 0.85, // grid lights up from the crossing
  reg: 0.3, lab: 0.3, // registration marks, labels typing
  // Skeleton strokes: N, I, X, X, E stem, E bars [start, duration].
  sk: [[0.6, 0.5], [0.7, 0.3], [0.78, 0.32], [0.84, 0.32], [0.92, 0.28], [1.0, 0.24], [1.04, 0.22], [1.08, 0.24]],
  dim: 1.12, // dimensions snap in
  // Ink: start, per-stroke duration, stagger per LETTER (a letter's strokes
  // grow together, so the E is never read as an F on the way).
  ink0: 1.48, inkD: 0.3, inkS: 0.045,
  bloom: 1.74, // bloom at the X node
  pull0: 1.86, pull1: 2.56, // the pull-back
  sys0: 1.9, sysS: 0.42, // the system draws outward over this span
  ring0: 2.1, // the outer ring, cropped by the frame
  sel: 2.3, // brackets snap onto the mark and measure it
  // The push back to the mark runs pull1 → hit; the X opens at the hit; the
  // camera punches through it from punch0 to dive1.
  hit: APERTURE_MS / 1000,
  punch0: APERTURE_MS / 1000 + 0.09,
  dive1: HANDOVER_MS / 1000,
  end: HANDOVER_MS / 1000 + 0.05,
  hand: HANDOVER_MS,
  done: DONE_MS,
};

const CFG = {
  tm: TM,
  sk: SKELETON.map((s) => polyline(s.d)),
  ink: INK.map((s) => ({ q: polyline(s.d), w: s.w, l: s.letter })),
  node: [X_NODE.x, X_NODE.y],
  mw: MARK_W,
  mh: MARK_H,
  ang: Math.round(X_ANGLE * 100) / 100,
  /** The aperture's framing (lib/intro.ts introXFrame): [fraction of vw, max px]. */
  xf: [INTRO_X_VW, INTRO_X_MAX],
  land: LANDSCAPE,
  port: PORTRAIT,
  hud: HUD,
  ev: SKIP_EVENT,
  cev: CLOCK_EVENT,
  /** Review aids (?intro=T freeze, &film=main, &costats) work in development only. */
  dev: process.env.NODE_ENV !== "production",
  /** Every character the glyph atlas has to rasterise. */
  text: [HUD.tl, HUD.tr, HUD.bl, ...HUD.br, "345CAP 100STEM 21×", "00 · CORE", layoutText(LANDSCAPE), layoutText(PORTRAIT)].join(""),
};

/** JSON that is also safe inside a <script> element (and pure ASCII). */
function scriptJson(v: unknown): string {
  return JSON.stringify(v).replace(
    /[<>&\u007f-￿]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}

let markup: string | null = null;

/** The overlay's inner HTML: a canvas and the film's inline script. */
export function coldOpenMarkup(): string {
  if (markup) return markup;
  const script = `(${coBoot.toString()})(${coFilm.toString()},${scriptJson(CFG)})`;
  if (/<\/script|<!--/i.test(script)) {
    throw new Error("ColdOpen: the inline film script contains a sequence that would end its <script> element.");
  }
  markup = `<canvas class="co-canvas" aria-hidden="true"></canvas><script>${script}</script>`;
  return markup;
}
