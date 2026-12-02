/**
 * What the four acts share (team/Crafts.tsx): where a person's name stands on the stage, how it is set, how long
 * each act takes to land, and the colours. The acts themselves are in this folder, one a person: Akash is generated
 * (generated.ts), Abishek arrives (arriving.ts), Sivaram is connected (connected.ts), Harish is decrypted
 * (decrypted.ts). No three.js here, so the stage can read the timings without loading it.
 */

/** A rectangle on the stage, in CSS px from its top left. */
export type Box = { x: number; y: number; w: number; h: number };

/** One person's reveal. Times are ms on the clock of performance.now(). */
export interface Act {
  /** Begin the reveal at t0. */
  start(t0: number): void;
  /** Its finished state, at once (no motion, or a stage that had to redraw). */
  rest(): void;
  /** Draw the frame at t; false once nothing on it moves, so the loop may sleep until something does. */
  frame(t: number): boolean;
  /** The pointer over the stage, in CSS px from its top left; NaN once it has left. */
  pointer(x: number, y: number): void;
  /** The stage's size in CSS px, its pixel ratio, and where the name stands. */
  resize(w: number, h: number, dpr: number, box: Box): void;
  /** Before the stage is seen: compile and upload whatever the act's first frame would, so it costs nothing then. */
  warm?(): void;
  dispose(): void;
}

/** How long each act takes before its person's words come up, and the finale (ms). A step asked for sooner waits. */
export const LAND = { generated: 2650, arriving: 2400, connected: 3600, decrypted: 2050, finale: 2300 } as const;
export type Craft = Exclude<keyof typeof LAND, "finale">;

/** Each person's craft, by slug. */
export const CRAFT: Record<string, { act: Craft; label: string }> = {
  akash: { act: "generated", label: "Generated" },
  abishek: { act: "arriving", label: "Arriving" },
  sivaram: { act: "connected", label: "Connected" },
  harish: { act: "decrypted", label: "Decrypted" },
};

/** sRGB, 0 to 1. Ink is read from the stage at run time (the plate's own tone), so a painted canvas never shows its edge. */
export type RGB = readonly [number, number, number];
export const IVORY: RGB = [0.961, 0.945, 0.91];
export const GOLD: RGB = [0.906, 0.694, 0.353];
export const AMBER: RGB = [0.961, 0.62, 0.043];
export const css = (c: RGB, a = 1) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;

/** Jakarta 800's cap height as a fraction of its size (measured in the browser; CLAUDE.md, "Drafted headlines"). */
export const CAP = 0.745;

/** Where the name stands: the upper middle of the stage, clear of the head above and the words below. */
export function nameBox(w: number, h: number): Box {
  if (w < 900) return { x: 20, y: Math.max(112, h * 0.17), w: w - 40, h: h * 0.3 };
  return { x: w * 0.06, y: h * 0.17, w: w * 0.88, h: h * 0.44 };
}

export type NameSet = { s1: number; s2: number; y1: number; y2: number; cx: number };

/**
 * First name over last, upper case, Plus Jakarta Sans 800, centred in the box, as large as fits. The last name is
 * set at 0.56 of the first, or smaller if it would be wider than the box. y1 and y2 are baselines.
 */
export function setName(width: (text: string) => number, first: string, last: string, box: Box): NameSet {
  const w1 = width(first);
  const w2 = width(last);
  const gap = 0.26;
  let r = 0.56;
  let s1 = Math.min(box.w / w1, box.h / (CAP + gap + CAP * r), 230);
  if (s1 * r * w2 > box.w) r = box.w / (s1 * w2);
  s1 = Math.min(s1, box.h / (CAP + gap + CAP * r));
  const s2 = Math.min(s1 * r, box.w / w2);
  const total = CAP * s1 + gap * s1 + CAP * s2;
  const y1 = box.y + (box.h - total) / 2 + CAP * s1;
  return { s1, s2, y1, y2: y1 + gap * s1 + CAP * s2, cx: box.x + box.w / 2 };
}

/** A measure for setName: the width of a text at 1 px of Jakarta 800. */
export function measurer(g: CanvasRenderingContext2D, family: string) {
  g.font = `800 100px ${family}`;
  return (text: string) => g.measureText(text).width / 100;
}

/** A CSS colour as sRGB 0 to 1 ("rgb(15, 23, 42)" and the like, as getComputedStyle gives it). */
export function rgbOf(color: string): RGB {
  const m = color.match(/[\d.]+/g);
  if (!m || m.length < 3) return [0.06, 0.08, 0.13];
  return [+m[0] / 255, +m[1] / 255, +m[2] / 255];
}

export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
