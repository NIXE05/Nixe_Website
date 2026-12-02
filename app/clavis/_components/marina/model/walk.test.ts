import assert from "node:assert/strict";
import { test } from "node:test";

import { P } from "../iso.ts";
import { floorBox } from "./layout.ts";
import { CLIPS, CLIP_IDS, FRAME, OPEN, STOP, clipFrames, framingOf, openPose, project, type Framing, type Pose, type Vec3 } from "./walk.ts";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);
const same = (a: Vec3, b: Vec3) => a.forEach((v, i) => close(v, b[i], 1e-3));
const FRAMINGS: Framing[] = ["wide", "tall"];

test("a wide screen and an upright one get their own framing", () => {
  assert.equal(framingOf(1440, 800), "wide");
  assert.equal(framingOf(390, 760), "tall");
  assert.equal(framingOf(900, 900), "wide");
});

test("a point of the hotel is projected into a still", () => {
  // Standing at the origin, looking north (−y on the plan): east (+x) is to the right, up is up.
  const pose: Pose = { pos: [0, 0, 1.5], look: [0, -10, 1.5], fov: 40 };
  assert.deepEqual(project(pose, 16 / 9, [0, -10, 1.5]), [0.5, 0.5]);
  const right = project(pose, 16 / 9, [2, -10, 1.5]);
  const up = project(pose, 16 / 9, [0, -10, 3]);
  assert.ok(right && right[0] > 0.5 && right[1] === 0.5);
  assert.ok(up && up[0] === 0.5 && up[1] < 0.5);
  // The top of the frame is half the field of view up.
  const edge = project(pose, 16 / 9, [0, -10, 1.5 + 10 * Math.tan((20 * Math.PI) / 180)]);
  close(edge![1], 0);
  assert.equal(project(pose, 16 / 9, [0, 4, 1.5]), null); // behind the camera
});

test("the open floor's pose shows exactly its part of the floor's own picture", () => {
  for (const f of FRAMINGS) {
    const b = OPEN[f];
    close(b.w / b.h, FRAME[f].w / FRAME[f].h);
    const fb = floorBox(0);
    assert.ok(b.x >= fb.x && b.x + b.w <= fb.x + fb.w, `${f}: within the picture across`);
    const pose = openPose(f);
    assert.equal(pose.persp, 0);
    assert.equal(pose.rise, 0);
    // It looks at the middle of the part, along the model's own line of sight.
    const c = P(...pose.look);
    close(c[0], b.x + b.w / 2);
    close(c[1], b.y + b.h / 2);
    const d = pose.pos.map((v, i) => v - pose.look[i]);
    close(d[0], d[1]);
    close(d[1], d[2]);
  }
});

test("the clips join the stops, end to end", () => {
  for (const f of FRAMINGS) {
    const ends = { enter: [openPose(f), STOP.desk[f]], up: [STOP.desk[f], STOP.room[f]], along: [STOP.room[f], STOP.request[f]], down: [STOP.request[f], STOP.close[f]], leave: [STOP.close[f], openPose(f)] };
    for (const id of CLIP_IDS) {
      const frames = clipFrames(CLIPS[f][id]);
      const [from, to] = ends[id];
      same(frames[0].a.pos, from.pos);
      same(frames[0].a.look, from.look);
      same(frames[frames.length - 1].b.pos, to.pos);
      same(frames[frames.length - 1].b.look, to.look);
      // At rest at both ends: the shutter sees almost no movement there, so the frame is the still.
      for (const fr of [frames[0], frames[frames.length - 1]]) assert.ok(Math.hypot(...fr.a.pos.map((v, i) => v - fr.b.pos[i])) < 0.02, `${f}/${id} is at rest at its ends`);
      for (const fr of frames) assert.ok(fr.a.fov > 20 && fr.a.fov < 90);
    }
    // Through light: the picture is all light where the floor changes, so the cut is not seen.
    for (const id of ["up", "down"] as const) {
      const frames = clipFrames(CLIPS[f][id]);
      const cut = frames.findIndex((fr, i) => i > 0 && fr.scene !== frames[i - 1].scene);
      assert.ok(cut > 0, `${id} changes floor`);
      assert.ok((frames[cut - 1].b.veil ?? 0) > 0.97 && (frames[cut].a.veil ?? 0) > 0.97, `${id} cuts in light`);
      assert.equal(frames[0].a.veil, 0);
      assert.equal(frames[frames.length - 1].b.veil, 0);
    }
  }
});

test("the camera never goes through the floor or the ceiling it is under", () => {
  for (const f of FRAMINGS)
    for (const id of ["up", "along", "down"] as const)
      for (const fr of clipFrames(CLIPS[f][id])) assert.ok(fr.a.pos[2] > 1 && fr.a.pos[2] < 2.4, `${f}/${id} at ${fr.a.pos[2]}`);
});
