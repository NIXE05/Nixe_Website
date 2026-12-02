import assert from "node:assert/strict";
import { test } from "node:test";

import { bounds, box, pts, P } from "./iso.ts";

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test("isometric projection", () => {
  assert.deepEqual(P(0, 0, 0), [0, 0]);
  const [x1, y1] = P(1, 0, 0);
  assert.ok(close(x1, Math.cos(Math.PI / 6)) && close(y1, 0.5)); // +x runs right and down
  const [x2, y2] = P(0, 1, 0);
  assert.ok(close(x2, -Math.cos(Math.PI / 6)) && close(y2, 0.5)); // +y runs left and down
  const [x3, y3] = P(0, 0, 1);
  assert.ok(close(x3, 0) && close(y3, -1)); // +z runs straight up
});

test("a box shows its top and its two near faces", () => {
  const b = box(0, 0, 0, 2, 1, 3);
  assert.equal(b.top.length, 4);
  assert.equal(b.left.length, 4);
  assert.equal(b.right.length, 4);
  // The top face sits higher on screen (smaller y) than the bottom of the near faces.
  const topY = Math.min(...b.top.map((p) => p[1]));
  const baseY = Math.max(...b.left.map((p) => p[1]));
  assert.ok(topY < baseY);
});

test("points format for an SVG polygon", () => {
  assert.equal(pts([[0, 0], [1.5, 2]]), "0,0 1.5,2");
});

test("bounds cover every point", () => {
  const b = bounds([box(0, 0, 0, 2, 1, 3).top, box(5, 5, 0, 1, 1, 1).left]);
  assert.ok(b.w > 0 && b.h > 0);
  for (const p of [...box(0, 0, 0, 2, 1, 3).top, ...box(5, 5, 0, 1, 1, 1).left]) {
    assert.ok(p[0] >= b.x - 1e-9 && p[0] <= b.x + b.w + 1e-9 && p[1] >= b.y - 1e-9 && p[1] <= b.y + b.h + 1e-9);
  }
});
