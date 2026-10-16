import {
  APERTURE_MS,
  CLOCK_EVENT,
  DONE_MS,
  HANDOVER_MS,
  INTRO_SLIP_MAX_MS,
  INTRO_SLIP_UNTIL_S,
  INTRO_X_MAX,
  INTRO_X_VW,
  SKIP_EVENT,
} from "@/lib/intro";
import { INK, MARK_H, MARK_W, SKELETON, X_NODE } from "@/lib/mark";

import { coBoot } from "./boot";
import { coFilm } from "./film";
import { LANDSCAPE, PORTRAIT, type SysLayout } from "./system";

/**
 * Builds the cold open's overlay markup: a canvas, the skip affordance and the
 * inline script that plays the film on the canvas. Server-side only;
 * ColdOpen.tsx calls it during SSR.
 *
 * The script is real TypeScript serialised with Function.prototype.toString
 * (boot.ts runs it, film.ts is the engine it hands to a worker), followed by
 * the film's data as JSON: the mark's geometry from lib/mark.ts, the timeline,
 * the sheet's labels and the system layouts from system.ts.
 *
 * Sources. Every word and number the film sets is the site's own:
 * - "NIXE LABS": the name the three privacy policies use (app/clavis/privacy,
 *   app/courtsy/privacy, app/pico/privacy).
 * - The slate's cells: the footer's title block (components/Footer.tsx):
 *   Project nixe.in, Drawn Bangalore · Markham, Rev 2.0 · 2026. Its sheet is
 *   00 / 06 (see SLATE below for why).
 * - The dimensions the film draws (345, CAP 100, STEM 21, ∠ 32.6°): the
 *   mark's measured geometry (lib/mark.ts: MARK_W, MARK_H, STEM, the X's
 *   strokes), the same figures the footer prints under its wordmark.
 * - The layers and their tags: system.ts lists its own sources.
 * - The scale readout and the frame counter are computed from the camera and
 *   the clock; they claim nothing.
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

/**
 * The title block, as the slate and as the sheet's margin.
 *
 * The cells are the footer's title block (components/Footer.tsx), which the
 * film bookends: Project nixe.in, Drawn Bangalore · Markham, Rev 2.0 · 2026.
 * "NIXE Labs" is the name the privacy policies use. The homepage's footer is
 * sheet 06 / 06 and its plates are 01 to 05, so the film, which comes before
 * plate 01, is the cover sheet: 00 / 06. If the footer's revision changes,
 * change it here too.
 */
const SLATE = {
  title: "NIXE LABS",
  cells: [
    ["PROJECT", "NIXE.IN"],
    ["DRAWN", "BANGALORE · MARKHAM"],
    ["SHEET", "00 / 06"],
    ["REV", "2.0 · 2026"],
  ],
};

const HUD = {
  /** Top bar, left: the drawing's title (the short form on a phone). */
  tl: "NIXE LABS · DRAWING 00 · IDENTITY",
  tlS: "NIXE LABS · DRAWING 00",
  /** Top bar, right, around the live scale readout. */
  tr: ["SCALE ", " · SHEET 00 / 06"],
  /** Bottom bar, left: the frame counter, at 24 fps, and the film's length. */
  fr: "FR ",
  /** Bottom bar, centre: the system's layers as they land. */
  cap: ["SECURITY", "INTELLIGENCE", "PRODUCT"],
  capSep: "  ▸  ",
};

/** Film timeline, seconds from the first frame. The aperture and the handover are the intro contract's. */
const TM = {
  // LEADER. The letterbox closes; the sheet's zone ruler draws along it; a
  // sync mark waits where the lines will cross, its axes run out dashed.
  lb: [0, 0.62],
  ru: [0.05, 0.55],
  reg: 0.22, lab: 0.2,
  // IGNITION. The horizontal streak, the vertical, the crosshair, the grid.
  h0: 0.42, h1: 0.72,
  v0: 0.5, v1: 0.8,
  x0: 0.58,
  g0: 0.56, g1: 1.55,
  // SLATE. The title block draws itself on the ignition's line from sl[0],
  // holds, folds shut back onto the line from sl[1] to sl[2] as the sheet's
  // construction sweeps in, and the line cools until sl[3].
  sl: [1.04, 1.96, 2.2, 2.46],
  // THE SHEET. Construction lines, offset from their old start at 0.17 s.
  c0: 1.88,
  // THE MARK. Skeleton strokes: N, I, X, X, E stem, E bars [start, duration].
  sk: [[2.04, 0.86], [2.24, 0.5], [2.4, 0.56], [2.52, 0.56], [2.74, 0.46], [2.92, 0.36], [2.98, 0.32], [3.04, 0.36]],
  dim: 3.06,
  // Camera: landscape drifts from the node to the mark's centre; a phone
  // pans to the N, follows the pen to the E, and steps back for the ink.
  dr: [2.0, 3.6],
  fo: [1.92, 2.14, 3.16],
  cu0: 3.16,
  // The slow push while the mark is drawn: from, to, amount.
  push: [1.0, 4.2, 0.07],
  // INK: start, per-stroke duration, stagger per LETTER (a letter's strokes
  // grow together, so the E is never read as an F on the way).
  ink0: 3.36, inkD: 0.42, inkS: 0.07,
  bloom: 3.8,
  // PULL-BACK, and the three layers: each draws from [0] and lands at [1].
  pull0: 4.2, pull1: 5.75,
  sys0: 4.22,
  L: [[4.3, 4.76], [4.72, 5.18], [5.12, 5.62]],
  ring0: 5.22,
  // BREATH: the camera drifts in this much while the system holds.
  breath: 0.022,
  sel: 6.1,
  // PUSH. The camera goes back in to the mark; the bars open; the X ignites.
  push0: 6.6,
  bo: [6.6, 7.12],
  // The X opens at the hit; the camera punches through it from punch0 to dive1.
  hit: APERTURE_MS / 1000,
  punch0: APERTURE_MS / 1000 + 0.09,
  dive1: HANDOVER_MS / 1000,
  end: HANDOVER_MS / 1000 + 0.05,
  hand: HANDOVER_MS,
  done: DONE_MS,
  /** The leader's frame rate. */
  fps: 24,
  /**
   * The elastic opening (film.ts loop()): a stall before slip[0] s pauses
   * the film rather than skipping it, by up to slip[1] s in all. Every
   * backstop allows for it (lib/intro.ts).
   */
  slip: [INTRO_SLIP_UNTIL_S, INTRO_SLIP_MAX_MS / 1000],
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
  slate: SLATE,
  ev: SKIP_EVENT,
  cev: CLOCK_EVENT,
  /** Review aids (?intro=T freeze, &film=main, &costats) work in development only. */
  dev: process.env.NODE_ENV !== "production",
  /** Every character the glyph atlas has to rasterise, per type size. */
  text: {
    hud: [
      "0123456789·:./ ×°∠",
      HUD.tl,
      HUD.tlS,
      ...HUD.tr,
      HUD.fr,
      "345CAP 100STEM 21",
      ...SLATE.cells.map((c) => c[1]),
    ].join(""),
    small: [
      "0123456789·×/ ",
      "00 · CORE",
      ...SLATE.cells.map((c) => c[0]),
      ...[LANDSCAPE, PORTRAIT].flatMap((l: SysLayout) => [...l.sec.tags, ...l.int.tags, ...l.pro.tags].map((t) => t.l)),
    ].join(""),
    layer: [LANDSCAPE, PORTRAIT].flatMap((l: SysLayout) => [l.sec.title, l.int.title, l.pro.title]).join(""),
    cap: [...HUD.cap, HUD.capSep].join(""),
    slate: SLATE.title,
  },
};

/** JSON that is also safe inside a <script> element (and pure ASCII). */
function scriptJson(v: unknown): string {
  return JSON.stringify(v).replace(
    /[<>&\u007f-￿]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}

/**
 * The skip affordance is markup, not canvas, so it is there from the first
 * frame, before the film has drawn one or its type has loaded. Plain text: any
 * key, click, wheel or touch skips, so it needs no control of its own.
 * cold-open.css shows one of the two by pointer type and sets it in the
 * bottom bar.
 */
const SKIP =
  '<div class="co-skip" aria-hidden="true">' +
  '<span class="co-skip-fine">Skip <span class="co-key">⏎</span></span>' +
  '<span class="co-skip-touch">Tap to skip</span>' +
  "</div>";

let markup: string | null = null;

/** The overlay's inner HTML: the film's canvas, the skip affordance and the film's inline script. */
export function coldOpenMarkup(): string {
  if (markup) return markup;
  const script = `(${coBoot.toString()})(${coFilm.toString()},${scriptJson(CFG)})`;
  if (/<\/script|<!--/i.test(script)) {
    throw new Error("ColdOpen: the inline film script contains a sequence that would end its <script> element.");
  }
  markup = `<canvas class="co-canvas" aria-hidden="true"></canvas>${SKIP}<script>${script}</script>`;
  return markup;
}
