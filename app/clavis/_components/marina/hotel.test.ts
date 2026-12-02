import assert from "node:assert/strict";
import { test } from "node:test";

import { FLOORS, floorRead, formatINR, occupancyLine, revpar, storyOf, tonight, type RoomState } from "./hotel.ts";

test("160 rooms on 20 floors of 8", () => {
  assert.equal(FLOORS.length, 20);
  for (const f of FLOORS) assert.equal(f.rooms.length, 8);
  const numbers = FLOORS.flatMap((f) => f.rooms.map((r) => r.number));
  assert.equal(new Set(numbers).size, 160);
  assert.equal(FLOORS[11].rooms[3].number, "1204");
});

test("floor 3 tells the story unless another is chosen", () => {
  assert.deepEqual(storyOf(), { floor: 3, arrival: "304", request: "307", arrivalRoom: 4, requestRoom: 7 });
  const lines = floorRead(3).lines;
  assert.ok(lines.includes("304 checking in now"));
  assert.ok(lines.includes("307 asked for towels"));
  // Once floor 12 is chosen the night is there, and floor 3 is an ordinary floor.
  assert.ok(floorRead(12, 12).lines.includes("1207 checking in now"));
  assert.ok(!floorRead(3, 12).lines.some((l) => l.includes("checking in")));
});

test("every floor can carry the night", () => {
  for (const f of FLOORS) {
    const s = storyOf(f.n);
    assert.equal(s.floor, f.n);
    assert.equal(f.rooms[s.arrivalRoom - 1].number, s.arrival);
    assert.equal(f.rooms[s.arrivalRoom - 1].state, "ready", `floor ${f.n} has a room ready for the arrival`);
    assert.equal(f.rooms[s.requestRoom - 1].number, s.request);
    assert.equal(f.rooms[s.requestRoom - 1].state, "occupied", `floor ${f.n}'s request comes from a guest who is in`);
  }
  // 1602 is kept for its early arrival: the night's guest gets another room there.
  assert.equal(storyOf(16).arrival, "1608");
  assert.equal(storyOf(1).request, "101");
  // A floor that is not there falls back to the story's own.
  assert.deepEqual(storyOf(0), storyOf(3));
  assert.deepEqual(storyOf(21), storyOf(3));
});

test("no two floors look alike", () => {
  assert.equal(new Set(FLOORS.map((f) => f.rooms.map((r) => r.state).join())).size, 20);
});

test("tonight adds up", () => {
  const t = tonight("night");
  assert.deepEqual(t, { rooms: 160, occupied: 118, sellable: 160, pct: 74, toClean: 9, requestsOpen: 1, arrivalsLeft: 1 });
  const count = (s: RoomState) => FLOORS.flatMap((f) => f.rooms).filter((r) => r.state === s).length;
  assert.equal(count("occupied"), 118);
  assert.equal(count("dirty"), 9);
  assert.equal(count("cleaning"), 2);
  assert.equal(count("ready"), 27);
  assert.equal(count("clean"), 4);
  assert.equal(count("blocked"), 0);
  assert.equal(occupancyLine(t), "118 of 160 rooms occupied right now · 74%");
});

test("morning counts the arrival in", () => {
  const m = tonight("morning");
  assert.equal(m.occupied, 119);
  assert.equal(m.pct, 74);
});

test("night close", () => {
  assert.equal(revpar(), Math.round((6450 * 119) / 160));
  assert.equal(revpar(), 4797);
  assert.equal(formatINR(246800), "₹2,46,800");
});

test("every floor's read agrees with its rooms", () => {
  for (const f of FLOORS) {
    const read = floorRead(f.n);
    const total = Object.values(read.counts).reduce((a, b) => a + (b ?? 0), 0);
    assert.equal(total, 8, `floor ${f.n}`);
  }
});
