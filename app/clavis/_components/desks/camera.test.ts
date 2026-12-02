import assert from "node:assert/strict";
import { test } from "node:test";

import { CAP, frame } from "./camera.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);
/** Where a capture point lands in the window, as fractions. */
const onScreen = (shot: ReturnType<typeof frame>, x: number, y: number) => [shot.tx + shot.s * (x / CAP.w), shot.ty + shot.s * (y / CAP.h)];

test("no rect, or the whole capture, is the whole screen", () => {
  assert.deepEqual(frame(null, 1.7), { s: 1, tx: 0, ty: 0 });
  assert.deepEqual(frame({ x: 0, y: 0, w: CAP.w, h: CAP.h }, 1.7), { s: 1, tx: 0, ty: 0 });
});

test("a small part in the middle is zoomed to the limit and centred", () => {
  const shot = frame({ x: 1150, y: 700, w: 100, h: 100 }, 1.7);
  near(shot.s, 1.7);
  const [cx, cy] = onScreen(shot, 1200, 750);
  near(cx, 0.5);
  near(cy, 0.5);
});

test("a wide part is zoomed only as far as it fits, with the margin", () => {
  const shot = frame({ x: 200, y: 600, w: 1800, h: 200 }, 1.7);
  near(shot.s, 0.9 / (1800 / CAP.w));
});

test("near an edge the camera stops at the capture's edge rather than show past it", () => {
  const corner = frame({ x: 2300, y: 1400, w: 100, h: 100 }, 1.7);
  near(corner.tx, 1 - corner.s);
  near(corner.ty, 1 - corner.s);
  const [right, bottom] = onScreen(corner, CAP.w, CAP.h);
  near(right, 1);
  near(bottom, 1);
  const origin = frame({ x: 0, y: 0, w: 100, h: 100 }, 1.7);
  assert.equal(origin.tx, 0);
  assert.equal(origin.ty, 0);
});

test("it never zooms out past the whole screen", () => {
  assert.equal(frame({ x: -500, y: -500, w: 4000, h: 3000 }, 1.7).s, 1);
});
