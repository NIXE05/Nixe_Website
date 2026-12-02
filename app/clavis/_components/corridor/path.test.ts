import assert from "node:assert/strict";
import { test } from "node:test";

import { HW, RX, YL } from "./dims.ts";
import { GLIDE, PACE, glideStep, keyframes, paceOf, shotAt, type Key, type Shot } from "./path.ts";
import { BEATS, BRIEF_STOP, DESK_DELAY, GUIDE_STOP, DOOR_AT, END, PLACES, STOPS, morphAt, placeAt } from "./story.ts";

/** The desk monitor's shot as the scene works it out from the lobby's mesh (lobby.ts: the monitor stands at
    (-1.35, top, -8.12), turned 0.32 rad; the camera backs off along its normal). Close enough for the path. */
const monitor = (d: number): Shot => {
  const n = [Math.sin(0.32), 0, Math.cos(0.32)];
  const at: [number, number, number] = [-1.352, YL + 1.13 + 0.42, -8.127];
  return { pos: [at[0] + n[0] * d, at[1] + 0.02, at[2] + n[2] * d], tgt: at, fov: 40 };
};
/** Each frame shape's keys, and how long each one-place move takes (s) at PACE: change these with PACE, on purpose. */
const FRAMES: { name: string; keys: Key[]; moves: number[] }[] = [
  { name: "wide", keys: keyframes(false, monitor(1.1)), moves: [4.4, 7.4, 5.1, 0.4, 4.3, 3.4, 1.0, 5.9, 0] },
  { name: "tall", keys: keyframes(true, monitor(2.0)), moves: [4.6, 7.8, 5.0, 0.4, 3.9, 3.5, 1.0, 5.8, 0] },
];
/** The night, end to end, played one place at a time (s). */
const NIGHT = [30, 35];
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const heading = (s: Shot) => {
  const d = [s.tgt[0] - s.pos[0], s.tgt[1] - s.pos[1], s.tgt[2] - s.pos[2]];
  const l = Math.hypot(d[0], d[1], d[2]);
  return d.map((x) => x / l);
};
const angle = (a: Shot, b: Shot) => {
  const f0 = heading(a);
  const f1 = heading(b);
  return (Math.acos(Math.min(1, f0[0] * f1[0] + f0[1] * f1[1] + f0[2] * f1[2])) * 180) / Math.PI;
};
/** The same shot, to within the arithmetic's noise. */
const same = (a: Shot, b: Shot) => dist(a.pos, b.pos) < 1e-9 && dist(a.tgt, b.tgt) < 1e-9 && Math.abs(a.fov - b.fov) < 1e-9;

/** A one-place move, as the stage plays it: every 1/120 s, the camera's place, speed, turn and whether it cut. */
function fly(keys: Key[], pace: ReturnType<typeof paceOf>, from: number, to: number) {
  const g = { c: pace.at(from), r: 0, rd: 0 };
  const cs = pace.at(to);
  const dt = 1 / 120;
  const out: { t: number; s: Shot; v: number; w: number; cut: boolean }[] = [];
  let prev = shotAt(from, keys);
  let t = 0;
  let landed = false;
  while (!landed && t < 60) {
    landed = glideStep(g, cs, false, dt);
    t += dt;
    const s = shotAt(pace.p(g.c), keys);
    const step = dist(s.pos, prev.pos);
    out.push({ t, s, v: step / dt, w: angle(s, prev) / dt, cut: step > 1 });
    prev = s;
  }
  return { t, out, g, cs };
}

for (const { name, keys, moves } of FRAMES) {
  const pace = paceOf(keys, PACE, END);

  test(`${name}: keys run forward, and a cut shares its moment with the key before it`, () => {
    for (let i = 1; i < keys.length; i++) {
      assert.ok(keys[i].p >= keys[i - 1].p, `key ${i} goes back`);
      if (keys[i].cut) assert.equal(keys[i].p, keys[i - 1].p, `cut ${i}`);
    }
  });

  test(`${name}: the path passes through every key, and holds still between two of the same`, () => {
    for (const k of keys) if (!k.cut) assert.ok(dist(shotAt(k.p, keys).pos, k.s.pos) < 1e-9 || keys.some((o) => o !== k && o.p === k.p));
    for (let i = 1; i < keys.length; i++) {
      const [a, b] = [keys[i - 1], keys[i]];
      if (!same(a.s, b.s)) continue;
      for (let u = 0; u <= 1; u += 0.1) assert.ok(dist(shotAt(a.p + u * (b.p - a.p), keys).pos, a.s.pos) < 1e-9, `hold ${i} drifts`);
    }
  });

  test(`${name}: the camera never stops at a key it only passes (no stop-and-go)`, () => {
    for (let i = 1; i < keys.length - 1; i++) {
      const [a, k, b] = [keys[i - 1], keys[i], keys[i + 1]];
      if (k.cut || b.cut || same(a.s, k.s) || same(k.s, b.s)) continue;
      const e = 1e-4;
      const v = dist(shotAt(k.p + e, keys).pos, shotAt(k.p - e, keys).pos) / (2 * e);
      assert.ok(v > 1, `the camera stops at key ${i} (${v.toFixed(3)} m per unit of p)`);
    }
  });

  test(`${name}: through 304's and 302's doors, the camera keeps to the middle of the opening`, () => {
    const doors = [
      { z: -6.2, from: STOPS[1], to: STOPS[3] },
      { z: -2.6, from: STOPS[4], to: STOPS[5] },
    ];
    for (const door of doors) {
      let crossed = false;
      for (let p = door.from; p <= door.to; p += 0.00005) {
        const s = shotAt(p, keys);
        if (s.pos[0] < HW - 0.03 || s.pos[0] > RX + 0.03) continue;
        crossed = true;
        // The opening is a metre wide: 0.12 m off its middle leaves 0.38 m to either jamb.
        assert.ok(Math.abs(s.pos[2] - door.z) <= 0.12, `at p ${p.toFixed(4)} the camera is ${Math.abs(s.pos[2] - door.z).toFixed(2)} m off the door's middle`);
      }
      assert.ok(crossed, `the camera never went through the door at z ${door.z}`);
    }
  });

  test(`${name}: every stop is in a still hold, after its light has landed`, () => {
    for (const s of STOPS) for (const e of [-0.002, 0.002]) assert.ok(same(shotAt(s + e, keys), shotAt(s, keys)), `the camera moves near the stop at ${s}`);
    const light: [number, readonly [number, number], number][] = [
      [STOPS[1], BEATS.desk, DESK_DELAY],
      [STOPS[3], BEATS.request, 0],
      [STOPS[5], BEATS.service, 0],
      [STOPS[6], BEATS.audit, 0],
    ];
    for (const [stop, beat, delay] of light) {
      const m = morphAt(stop, beat, delay);
      assert.equal(m.out, 1, `the light at ${stop} is still out`);
      // (The desk's screen stays until it turns to light and rises, whatever its beat's exit says.)
      if (!delay) assert.equal(m.exit, 0, `the screen at ${stop} is already leaving`);
    }
    // The guide's stop is the request's frame once the guest's chat has gone.
    assert.ok(morphAt(STOPS[GUIDE_STOP], BEATS.request).exit > 0.99, "the request's chat is still up at the guide's stop");
    // 304's door is passed, not rested at: it must have swung open before the camera steps in (CorridorScene `wide`).
    assert.ok(DOOR_AT + 0.044 <= BEATS.door[1] - 0.002, "304's door is still swinging as the camera steps in");
  });

  test(`${name}: each move goes at a pace the eye can follow, and sets off and draws up smoothly`, () => {
    let night = 0;
    for (let i = 0; i < STOPS.length - 1; i++) {
      const { t, out, g, cs } = fly(keys, pace, STOPS[i], STOPS[i + 1]);
      night += t;
      assert.ok(g.c === cs && g.r === 0, `move ${i} did not land on its stop`);
      if (moves[i] > 0) assert.ok(Math.abs(t - moves[i]) <= 0.05 * moves[i] + 0.05, `move ${i}: ${t.toFixed(2)} s, not about ${moves[i]}`);
      // Ahead and across can come together, so the speed's own bound is their hypotenuse (quicker in the lobby).
      const top = Math.hypot(PACE.ahead, PACE.across);
      for (let j = 0; j < out.length; j++) {
        const f = out[j];
        if (f.cut) continue;
        const lobby = f.s.pos[1] < -5;
        assert.ok(f.v <= top * (lobby ? PACE.lobby : 1), `move ${i}: ${f.v.toFixed(2)} m/s`);
        assert.ok(f.w <= PACE.turn * 1.02, `move ${i}: ${f.w.toFixed(1)}°/s`);
        const back = (k: number) => out.slice(Math.max(0, j - k), j + 1).some((x) => x.cut);
        if (j >= 6 && !back(6)) assert.ok(Math.abs(f.v - out[j - 6].v) / 0.05 <= PACE.speedUp * 1.15, `move ${i}: ${(Math.abs(f.v - out[j - 6].v) / 0.05).toFixed(2)} m/s² over 50 ms`);
        if (j >= 12 && !back(12)) {
          assert.ok(Math.abs(f.v - out[j - 12].v) <= PACE.speedUp * 0.1 * 1.1, `move ${i}: speed changed ${Math.abs(f.v - out[j - 12].v).toFixed(2)} m/s in 100 ms`);
          assert.ok(Math.abs(f.w - out[j - 12].w) <= PACE.turnUp * 0.1 * 1.05, `move ${i}: turn changed ${Math.abs(f.w - out[j - 12].w).toFixed(1)}°/s in 100 ms`);
        }
      }
    }
    assert.ok(night >= NIGHT[0] && night <= NIGHT[1], `the night takes ${night.toFixed(1)} s`);
  });

  test(`${name}: the timeline runs forward, and its inverse finds the same place`, () => {
    let last = -1;
    for (let p = 0; p <= END; p += 0.001) {
      const c = pace.at(p);
      assert.ok(c >= last, `the timeline goes back at ${p}`);
      last = c;
      assert.ok(Math.abs(pace.p(c) - p) < 1e-6, `inverse at ${p}`);
    }
  });

  test(`${name}: where the camera is still, the story's rate changes gently`, () => {
    const dt = 1 / 240;
    for (let c = dt; c < pace.at(END) - 2 * dt; c += dt) {
      const [p0, p1, p2] = [pace.p(c - dt), pace.p(c), pace.p(c + dt)];
      if (!same(shotAt(p0, keys), shotAt(p2, keys))) continue;
      const q0 = p1 - p0;
      const q1 = p2 - p1;
      assert.ok(Math.abs(q1 - q0) <= 0.03 * Math.max(q0, q1) + 1e-12, `the story's rate jumps ${((100 * Math.abs(q1 - q0)) / q0).toFixed(1)}% at ${p1.toFixed(4)}`);
    }
  });
}

test("the glide starts at full rate, bends without a jolt, reverses through zero, and never overshoots", () => {
  const dt = 1 / 60;
  // From rest: full rate at once.
  const g = { c: 0, r: 0, rd: 0 };
  glideStep(g, 10, false, dt);
  assert.equal(g.r, 1);
  // Hurried mid-move: the rate eases up, 1.2 a second at most.
  for (let k = 0; k < 30; k++) {
    const r = g.r;
    glideStep(g, 10, true, dt);
    assert.ok(Math.abs(g.r - r) <= GLIDE.slew * dt + 1e-12);
  }
  // Going back: the rate passes through zero, never jumping, until it lands (where it stops, in a still hold).
  let crossed = false;
  for (let k = 0; k < 600; k++) {
    const r = g.r;
    if (glideStep(g, 0.2, false, dt)) break;
    assert.ok(Math.abs(g.r - r) <= GLIDE.slew * dt + 1e-12, `the rate jumped from ${r} to ${g.r}`);
    if (r > 0 && g.r <= 0) crossed = true;
  }
  assert.ok(crossed && g.c === 0.2 && g.r === 0);
});

test("whatever the visitor asks, the glide comes to rest on the last place asked for", () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let run = 0; run < 500; run++) {
    const g = { c: rnd() * 60, r: 0, rd: 0 };
    let goal = 0;
    let fast = false;
    for (let k = 0; k < 20000; k++) {
      if (k % 37 === 0 && k < 600) ((goal = rnd() * 70), (fast = rnd() < 0.5));
      const before = g.c;
      const landed = glideStep(g, goal, fast, 1 / 60);
      // Never past the place asked for, going toward it.
      if (!landed && Math.sign(goal - before) * Math.sign(goal - g.c) < 0) assert.fail(`run ${run} passed ${goal}`);
      if (landed && k >= 600) break;
    }
    assert.ok(g.c === goal && g.r === 0, `run ${run} ended at ${g.c} moving ${g.r}, not at rest on ${goal}`);
  }
});

test("the morning and the owner's brief are one place", () => {
  assert.equal(PLACES.length, STOPS.length - 1);
  assert.equal(placeAt(STOPS[BRIEF_STOP]), placeAt(STOPS[BRIEF_STOP - 1]));
  assert.equal(placeAt(STOPS[3]), 3);
  assert.ok(Math.abs(placeAt((STOPS[3] + STOPS[4]) / 2) - 3.5) < 1e-9);
});
