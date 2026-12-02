/**
 * The model's projection: true isometric, the camera high in the south-east.
 * World units are metres: +x runs right and down the page, +y left and down,
 * +z straight up. A box shows three faces: its top, its +y face (the left of
 * the pair) and its +x face (the right). The page draws with this; the
 * renderer that makes the model's pictures (tools/clavis-model) sets its
 * camera to the same projection, so the two agree to the pixel.
 * Pure, so `node --test` loads it as it is.
 */

export type V2 = [number, number];
export type Face = V2[];

const C = Math.cos(Math.PI / 6);

export function P(x: number, y: number, z: number): V2 {
  return [(x - y) * C, (x + y) * 0.5 - z];
}

export function box(x: number, y: number, z: number, w: number, d: number, h: number): { top: Face; left: Face; right: Face } {
  return {
    top: [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)],
    left: [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)],
    right: [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)],
  };
}

/** A flat rectangle on the ground at height z (a floor, a rug, a tinted room). */
export function slab(x: number, y: number, z: number, w: number, d: number): Face {
  return [P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)];
}

export function pts(f: Face): string {
  return f.map((p) => `${Math.round(p[0] * 100) / 100},${Math.round(p[1] * 100) / 100}`).join(" ");
}

export function bounds(faces: Face[]): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const f of faces)
    for (const [x, y] of f) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
