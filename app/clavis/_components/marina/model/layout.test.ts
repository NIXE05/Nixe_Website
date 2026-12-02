import assert from "node:assert/strict";
import { test } from "node:test";

import { FACADE, LIFE, MODEL_IMAGES, SILL, SKIES, crownBox, doorStop, exteriorBox, exteriorImage, floorBandFaces, floorBox, floorOverview, floorSeat, floorZ, lifeAtlas, lifeSrc, liftOutline, modelSrc, moverBox, roomRect, roomStop, skyAt, windowPanes } from "./layout.ts";

const inside = (p: [number, number], b: { x: number; y: number; w: number; h: number }) =>
  p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h;

test("eight rooms tile a guest floor without overlapping", () => {
  const rects = Array.from({ length: 8 }, (_, i) => roomRect(i + 1));
  for (let i = 0; i < 8; i++)
    for (let j = i + 1; j < 8; j++) {
      const a = rects[i];
      const b = rects[j];
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.d <= b.y || b.y + b.d <= a.y;
      assert.ok(apart, `rooms ${i + 1} and ${j + 1} overlap`);
    }
  assert.deepEqual(roomRect(4), { x: 18, y: 8, w: 6, d: 6, side: "lit" });
  assert.deepEqual(roomRect(7), { x: 6, y: 0, w: 6, d: 6, side: "back" });
});

test("floors stack upward on the exterior", () => {
  assert.ok(floorZ(2) > floorZ(1));
  assert.ok(floorSeat(12)[1] < floorSeat(3)[1]); // higher floor, higher on screen
});

test("everything the page draws on the exterior is inside its picture", () => {
  const ext = exteriorBox();
  for (let n = 0; n <= 20; n++) for (const p of liftOutline(n)) assert.ok(inside(p, ext), `lift outline, floor ${n}`);
  for (let n = 1; n <= 20; n++) {
    const panes = windowPanes(n);
    assert.equal(panes.length, 7); // four rooms on the long face; 04, the corridor and 05 on the end
    for (const { face } of panes) for (const p of face) assert.ok(inside(p, ext), `window, floor ${n}`);
  }
});

test("what lifts off a floor starts at its sill and overlaps what stays", () => {
  // The outline's near-left foot is the cut: a floor's own sill, the fins' depth out from the wall.
  const foot = liftOutline(3)[0];
  assert.deepEqual(foot.map((v) => Math.round(v * 1000)), [(-FACADE.r - (14 + FACADE.r)) * Math.cos(Math.PI / 6), (-FACADE.r + 14 + FACADE.r) / 2 - floorZ(3) - SILL].map((v) => Math.round(v * 1000)));
  assert.ok(liftOutline(3, 0.15)[0][1] < foot[1]); // raised, so higher on screen
  assert.equal(liftOutline(0).length, 10); // the podium's outline and the tower's, as one
});

test("a model image's file is named by its width only where there are two", () => {
  assert.equal(modelSrc(MODEL_IMAGES.exteriorNight), "/apps/clavis/model/exterior-night.webp");
  const [small, full] = MODEL_IMAGES.guest.widths;
  assert.equal(small * 2, full);
  assert.equal(modelSrc(MODEL_IMAGES.guest), `/apps/clavis/model/floor-guest-${full}.webp`);
  assert.equal(modelSrc(MODEL_IMAGES.guest, small), `/apps/clavis/model/floor-guest-${small}.webp`);
});

test("everything the camera aims at is in its scene", () => {
  const ext = exteriorBox();
  for (const f of floorBandFaces(20)) for (const p of f) assert.ok(inside(p, ext));
  for (let i = 1; i <= 8; i++) {
    assert.ok(inside(roomStop(i).at, floorBox(3)), `room ${i}`);
    assert.ok(inside(doorStop(i).at, floorBox(3)), `door ${i}`);
    // One zoom for every stop on a floor: the layer is never drawn again at another.
    assert.equal(roomStop(i).zoom, doorStop(i).zoom);
  }
  assert.ok(inside(floorOverview().at, floorBox(7)));
});

test("the time of day follows the visitor's clock", () => {
  assert.deepEqual([0.5, 5.4, 5.5, 7.4, 7.5, 12, 17.4, 17.5, 19.9, 20, 23.9].map(skyAt), ["night", "night", "dawn", "dawn", "day", "day", "day", "dusk", "dusk", "night", "night"]);
  for (const sky of SKIES) {
    assert.equal(modelSrc(exteriorImage(sky)), `/apps/clavis/model/exterior-${sky}.webp`);
    assert.equal(lifeSrc(sky, "life"), `/apps/clavis/model/exterior-${sky}-life.webp`);
  }
});

test("what comes and goes outside is cut from the picture, each on its own, and its loop has no jump", () => {
  const ext = exteriorBox();
  const boxes = LIFE.movers.map((m) => moverBox(m.kind, m.at));
  for (const [i, b] of boxes.entries()) {
    assert.ok(inside([b.x, b.y], ext) && inside([b.x + b.w, b.y + b.h], ext), `${LIFE.movers[i].id} is in the picture`);
    for (const [j, c] of boxes.entries()) if (j > i) assert.ok(b.x + b.w <= c.x || c.x + c.w <= b.x || b.y + b.h <= c.y || c.y + c.h <= b.y, `${LIFE.movers[i].id} and ${LIFE.movers[j].id} are cut apart`);
  }
  for (const m of LIFE.movers) {
    assert.equal(m.way[0].t, 0);
    assert.equal(m.way[m.way.length - 1].t, 1);
    // Out of sight where the loop joins, so nothing is seen to jump back to its start.
    assert.ok(m.way[0].gone && m.way[m.way.length - 1].gone, `${m.id} starts and ends out of sight`);
    for (let i = 1; i < m.way.length; i++) assert.ok(m.way[i].t > m.way[i - 1].t, `${m.id}'s way runs forward`);
  }
  for (const t of LIFE.trees) {
    const b = crownBox(t);
    assert.ok(inside([b.x, b.y], ext) && inside([b.x + b.w, b.y + b.h], ext));
    assert.ok(b.pivot[0] > 0.3 && b.pivot[0] < 0.7 && b.pivot[1] > 0.5 && b.pivot[1] < 1, "a crown sways about the top of its trunk");
  }
});

test("the forecourt's cut-outs are kept side by side, each the whole pixels its box covers", () => {
  const vb = exteriorBox();
  for (const part of ["life", "leaf"] as const) {
    const atlas = lifeAtlas(part);
    const boxes = part === "life" ? LIFE.movers.map((m) => moverBox(m.kind, m.at)) : LIFE.trees.map((t) => crownBox(t));
    assert.equal(atlas.cuts.length, boxes.length);
    assert.ok(atlas.w * atlas.h < 400_000, `${part} is a small picture (${atlas.w} × ${atlas.h})`);
    for (const [i, c] of atlas.cuts.entries()) {
      const b = boxes[i];
      // It covers its box in the exterior's pixels...
      assert.ok(c.sx <= (b.x - vb.x) * atlas.scale && c.sx + c.sw >= (b.x + b.w - vb.x) * atlas.scale - 1e-6);
      assert.ok(c.sy <= (b.y - vb.y) * atlas.scale && c.sy + c.sh >= (b.y + b.h - vb.y) * atlas.scale - 1e-6);
      // ...and is kept whole, clear of the next.
      assert.ok(c.ax >= 0 && c.ax + c.sw <= atlas.w && c.ay + c.sh <= atlas.h);
      if (i > 0) assert.ok(atlas.cuts[i - 1].ax + atlas.cuts[i - 1].sw + 2 <= c.ax);
    }
  }
});
