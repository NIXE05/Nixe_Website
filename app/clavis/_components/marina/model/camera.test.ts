import assert from "node:assert/strict";
import { test } from "node:test";

import { between, cameraAt, carry, cover, css, onto, seated, toStage, vb, type Cam } from "./camera.ts";

const apply = (c: Cam, p: [number, number]): [number, number] => [c.x + c.s * p[0], c.y + c.s * p[1]];
const near = (a: [number, number], b: [number, number]) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, `${a} is not ${b}`);

test("meet fit centres the drawing", () => {
  const box = vb("0 0 100 50");
  // A 2:1 drawing on a 1000×1000 stage: 10 px a unit, 250 px of margin top and bottom.
  assert.deepEqual(toStage([0, 0], box, 1000, 1000), [0, 250]);
  assert.deepEqual(toStage([100, 50], box, 1000, 1000), [1000, 750]);
  assert.deepEqual(toStage([50, 25], box, 1000, 1000), [500, 500]);
});

test("the camera puts the point at the focus", () => {
  const box = vb("-10 -10 20 20");
  const c = cameraAt([5, 5], 2, box, 800, 800, [0.25, 0.5]);
  // The point is at (600, 600) on the stage; scaled by 2 it must land at (200, 400).
  assert.equal(css(c), "translate(-1000px, -800px) scale(2)");
});

test("a seated floor lands where the exterior shows it, and the two layers stay one picture through a dive", () => {
  const inner = vb("-20 -5 46 30");
  const outer = vb("-40 -80 76 108");
  const at: [number, number] = [0, -15];
  const fit = { s: 0.92, tx: 0.04, ty: 0 };
  const [W, H] = [1440, 900];
  const seat = seated(inner, outer, at, fit, W, H);
  // A point of the floor, through its own layer and through the exterior.
  const q: [number, number] = [3.5, 11];
  const outside = (p: [number, number]): [number, number] => {
    const [x, y] = toStage([p[0] + at[0], p[1] + at[1]], outer, W, H);
    return [W / 2 + fit.s * (x - W / 2) + fit.tx * W, H / 2 + fit.s * (y - H / 2) + fit.ty * H];
  };
  near(apply(seat, toStage(q, inner, W, H)), outside(q));

  const to = cameraAt([8, 9], 1.5, inner, W, H, [0.44, 0.56]);
  const end = carry(seat, to);
  for (const u of [0, 0.3, 0.7, 1]) {
    const ext = between({ x: 0, y: 0, s: 1 }, end, u);
    near(apply(ext, outside(q)), apply(between(seat, to, u), toStage(q, inner, W, H)));
  }
});

test("a frame covers the stage, centred", () => {
  assert.deepEqual(cover(16 / 9, 1600, 900), { x: 0, y: 0, w: 1600, h: 900 });
  const tall = cover(16 / 9, 900, 900);
  assert.equal(tall.h, 900);
  assert.equal(Math.round(tall.w), 1600);
  assert.equal(Math.round(tall.x), -350);
  const wide = cover(9 / 16, 900, 900);
  assert.equal(wide.w, 900);
  assert.equal(Math.round(wide.y), -350);
});

test("a part of a drawing is laid exactly over a frame of the stage", () => {
  const box = vb("-20 -5 46 30");
  const [W, H] = [1440, 800];
  const part = { x: -12, y: 2, w: 32, h: 18 };
  const frame = cover(16 / 9, W, H);
  const c = onto(part, frame, box, W, H);
  near(apply(c, toStage([part.x, part.y], box, W, H)), [frame.x, frame.y]);
  near(apply(c, toStage([part.x + part.w, part.y + part.h], box, W, H)), [frame.x + frame.w, frame.y + frame.h]);
});
