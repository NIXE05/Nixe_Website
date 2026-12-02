/**
 * The walkthrough's camera, in plain numbers. A scene is drawn with
 * preserveAspectRatio "xMidYMid meet" across the stage; the camera is a CSS
 * transform on its layer (origin top-left), so it runs on the compositor.
 * Pure: `node --test` loads it as it is.
 */
export type Box = { x: number; y: number; w: number; h: number };
/** A layer's transform: moved by (x, y) px, then scaled by s about its top-left corner. */
export type Cam = { x: number; y: number; s: number };
/** How the page sets the exterior on the stage: shrunk by `s` about the centre, moved by fractions of the stage. */
export type Fit = { s: number; tx: number; ty: number };

/** Parse an SVG viewBox string. */
export function vb(s: string): Box {
  const [x, y, w, h] = s.split(/\s+/).map(Number);
  return { x, y, w, h };
}

/** Where a point of the drawing lands on the stage (CSS px), before any camera. */
export function toStage(p: [number, number], box: Box, W: number, H: number): [number, number] {
  const k = Math.min(W / box.w, H / box.h);
  const ox = (W - box.w * k) / 2 - box.x * k;
  const oy = (H - box.h * k) / 2 - box.y * k;
  return [ox + p[0] * k, oy + p[1] * k];
}

/** The camera that brings a drawing point to `focus` (fractions of the stage) at `zoom`. */
export function cameraAt(p: [number, number], zoom: number, box: Box, W: number, H: number, focus: [number, number]): Cam {
  const [px, py] = toStage(p, box, W, H);
  return { x: focus[0] * W - zoom * px, y: focus[1] * H - zoom * py, s: zoom };
}

/**
 * An open floor as it sits in the tower. The floor's own layer fits its
 * drawing (`inner`) to the stage; outside, the same drawing is set into the
 * exterior's (`outer`) at `at`, and the exterior is fitted by `fit`. This is
 * the camera that puts the floor's layer exactly on the floor in the tower.
 */
export function seated(inner: Box, outer: Box, at: [number, number], fit: Fit, W: number, H: number): Cam {
  const s = (Math.min(W / outer.w, H / outer.h) * fit.s) / Math.min(W / inner.w, H / inner.h);
  const [cx, cy] = toStage([inner.x, inner.y], inner, W, H);
  const [ox, oy] = toStage([inner.x + at[0], inner.y + at[1]], outer, W, H);
  const ex = W / 2 + fit.s * (ox - W / 2) + fit.tx * W;
  const ey = H / 2 + fit.s * (oy - H / 2) + fit.ty * H;
  return { x: ex - s * cx, y: ey - s * cy, s };
}

/**
 * What the exterior's layer must do for a floor seated in it at `seat` to
 * arrive at camera `to`: the two layers then move as one picture.
 */
export function carry(seat: Cam, to: Cam): Cam {
  const s = to.s / seat.s;
  return { x: to.x - s * seat.x, y: to.y - s * seat.y, s };
}

/** A frame of `aspect` (width over height) laid over the stage so that it covers it, centred: where the walk's stills and clips sit. */
export function cover(aspect: number, W: number, H: number): Box {
  const w = Math.max(W, H * aspect);
  const h = w / aspect;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/**
 * The camera that lays `part` of a drawing exactly over `frame`, a rectangle
 * of the stage in px: how the open floor's picture is set under the first
 * frame of a clip that begins on it.
 */
export function onto(part: Box, frame: Box, box: Box, W: number, H: number): Cam {
  const s = frame.w / (part.w * Math.min(W / box.w, H / box.h));
  const [px, py] = toStage([part.x, part.y], box, W, H);
  return { x: frame.x - s * px, y: frame.y - s * py, s };
}

/** Part of the way from one camera to another. */
export const between = (a: Cam, b: Cam, u: number): Cam => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, s: a.s + (b.s - a.s) * u });

const round = (n: number, d = 100) => Math.round(n * d) / d;
export const css = (c: Cam) => `translate(${round(c.x)}px, ${round(c.y)}px) scale(${round(c.s, 10000)})`;
