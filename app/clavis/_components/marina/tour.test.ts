import assert from "node:assert/strict";
import { test } from "node:test";

import { diveFloor, done, isStop, nextClips, openClip, plan, request, start, targetIndex, walkClip, type Director } from "./tour.ts";

test("targetIndex rounds with hysteresis", () => {
  assert.equal(targetIndex(0, 0), 0);
  assert.equal(targetIndex(0.11, 0), 0); // pos 0.55 < 0.6
  assert.equal(targetIndex(0.13, 0), 1); // pos 0.65
  assert.equal(targetIndex(0.11, 1), 1); // |0.55 - 1| < 0.6
  assert.equal(targetIndex(0.07, 1), 0); // pos 0.35
  assert.equal(targetIndex(1, 0), 5);
  assert.equal(targetIndex(-0.2, 3), 0);
  assert.equal(targetIndex(1.4, 3), 5);
});

test("plan by zone", () => {
  assert.deepEqual(plan("hub", "desk"), ["dive"]);
  assert.deepEqual(plan("desk", "room"), ["cut"]);
  assert.deepEqual(plan("close", "morning"), ["diveOut", "dawn"]);
  assert.deepEqual(plan("morning", "desk"), ["undawn", "dive"]);
  assert.deepEqual(plan("hub", "morning"), ["dawn"]);
  assert.deepEqual(plan("morning", "hub"), ["undawn"]);
  assert.deepEqual(plan("floor:12", "hub"), ["diveOut"]);
  assert.deepEqual(plan("floor:3", "room"), ["cut"]);
  assert.deepEqual(plan("desk", "desk"), []);
});

test("start then arrive", () => {
  const [d1, e1] = request(start(), "desk");
  assert.deepEqual(e1, { type: "start", kind: "dive", from: "hub", to: "desk" });
  const [d2, e2] = done(d1);
  assert.equal(d2.at, "desk");
  assert.equal(d2.run, null);
  assert.deepEqual(e2, [{ type: "arrived", at: "desk" }]);
});

test("a two-move plan runs both, then arrives", () => {
  let [d] = request(start(), "close");
  [d] = done(d); // at close
  const [d1, e1] = request(d, "morning");
  assert.deepEqual(e1, { type: "start", kind: "diveOut", from: "close", to: "morning" });
  const [d2, e2] = done(d1);
  assert.deepEqual(e2, [{ type: "start", kind: "dawn", from: "close", to: "morning" }]);
  const [d3, e3] = done(d2);
  assert.equal(d3.at, "morning");
  assert.deepEqual(e3, [{ type: "arrived", at: "morning" }]);
});

test("fling coalesces", () => {
  let d: Director;
  let e;
  [d] = request(start(), "desk");
  [d, e] = request(d, "room");
  assert.deepEqual(e, { type: "hurry" });
  [d, e] = request(d, "close");
  assert.deepEqual(e, { type: "hurry" });
  [d, e] = request(d, "morning");
  assert.deepEqual(e, { type: "hurry" });
  assert.equal(d.queued, "morning");
  assert.equal(d.hurried, true);

  const [d2, effects] = done(d);
  assert.equal(d2.at, "desk");
  assert.deepEqual(effects, [
    { type: "arrived", at: "desk" },
    { type: "start", kind: "diveOut", from: "desk", to: "morning" },
  ]);
  assert.equal(d2.hurried, false);
  assert.equal(d2.queued, null);

  // The second run is the last one: diveOut then dawn, and nothing after.
  const [d3] = done(d2);
  const [d4, last] = done(d3);
  assert.equal(d4.at, "morning");
  assert.deepEqual(last, [{ type: "arrived", at: "morning" }]);
});

test("reverse while running", () => {
  let [d] = request(start(), "desk");
  let e;
  [d, e] = request(d, "hub");
  assert.deepEqual(e, { type: "hurry" });
  assert.equal(d.queued, "hub");
  const [d2, effects] = done(d);
  assert.deepEqual(effects, [
    { type: "arrived", at: "desk" },
    { type: "start", kind: "diveOut", from: "desk", to: "hub" },
  ]);
  const [d3] = done(d2);
  assert.equal(d3.at, "hub");
});

test("asking for where a run is already going just hurries nothing", () => {
  const [d] = request(start(), "desk");
  const [d2, e] = request(d, "desk");
  assert.deepEqual(e, { type: "none" });
  assert.equal(d2.queued, null);
});

test("same target is a no-op", () => {
  let [d] = request(start(), "desk");
  [d] = done(d);
  const [, e] = request(d, "desk");
  assert.deepEqual(e, { type: "none" });
});

test("dives go through the right window", async () => {
  const { diveFloor } = await import("./tour.ts");
  assert.equal(diveFloor("desk"), 0);
  assert.equal(diveFloor("close"), 0);
  assert.equal(diveFloor("room"), 3);
  assert.equal(diveFloor("request"), 3);
  assert.equal(diveFloor("floor:12"), 12);
  assert.equal(diveFloor("hub"), -1);
  assert.equal(diveFloor("morning"), -1);
});

test("the night's rooms are on the floor it happens on", () => {
  assert.equal(diveFloor("desk"), 0);
  assert.equal(diveFloor("close", 12), 0);
  assert.equal(diveFloor("room"), 3);
  assert.equal(diveFloor("room", 12), 12);
  assert.equal(diveFloor("request", 12), 12);
  assert.equal(diveFloor("floor:7", 12), 7);
  assert.equal(diveFloor("hub"), -1);
});

test("neighbours along the walk are joined by a clip, played either way", () => {
  assert.deepEqual(walkClip("desk", "room"), { id: "up", reverse: false });
  assert.deepEqual(walkClip("room", "desk"), { id: "up", reverse: true });
  assert.deepEqual(walkClip("room", "request"), { id: "along", reverse: false });
  assert.deepEqual(walkClip("close", "request"), { id: "down", reverse: true });
  // Anything further apart, or not at eye level, has none: that move is a cut through light.
  assert.equal(walkClip("desk", "request"), null);
  assert.equal(walkClip("floor:3", "room"), null);
  assert.equal(walkClip("hub", "desk"), null);
  assert.equal(walkClip("desk", "desk"), null);
});

test("the open ground floor is joined to the desk and the back office", () => {
  assert.deepEqual(openClip("desk", true), { id: "enter", reverse: false });
  assert.deepEqual(openClip("desk", false), { id: "enter", reverse: true });
  assert.deepEqual(openClip("close", false), { id: "leave", reverse: false });
  assert.deepEqual(openClip("close", true), { id: "leave", reverse: true });
  assert.equal(openClip("room", true), null);
  assert.ok(isStop("request") && !isStop("hub") && !isStop("floor:4"));
});

test("the clips fetched ahead are the way on, and the way back", () => {
  assert.deepEqual(nextClips("hub"), [{ id: "enter", reverse: false }, null]);
  assert.deepEqual(nextClips("floor:9"), [{ id: "enter", reverse: false }, null]);
  assert.deepEqual(nextClips("desk"), [{ id: "up", reverse: false }, { id: "enter", reverse: true }]);
  assert.deepEqual(nextClips("request"), [{ id: "down", reverse: false }, { id: "along", reverse: true }]);
  assert.deepEqual(nextClips("close"), [{ id: "leave", reverse: false }, { id: "down", reverse: true }]);
  // From the morning there is only a way back: the page itself goes on below.
  assert.deepEqual(nextClips("morning"), [null, { id: "leave", reverse: true }]);
});
