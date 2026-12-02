import assert from "node:assert/strict";
import { test } from "node:test";

import { CITY, LIVE, LIVE_IDS, PLANE, liveEdge, liveRect, stillSize } from "./live.ts";
import { STOP, project, type Framing } from "./walk.ts";

const FRAMINGS: Framing[] = ["wide", "tall"];

test("a place's film is a part of its still, on even pixels", () => {
  for (const f of FRAMINGS) {
    const { W, H } = stillSize(f);
    for (const id of LIVE_IDS) {
      const r = liveRect(id, f);
      assert.ok(r, `${f}/${id} is in the picture`);
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H, `${f}/${id} lies inside the still`);
      for (const v of [r.x, r.y, r.w, r.h]) assert.equal(v % 2, 0, `${f}/${id}: film needs even pixels`);
      // Small against the picture: a film is the part that moves, not the place.
      assert.ok(r.w * r.h < 0.2 * W * H, `${f}/${id} is ${Math.round((100 * r.w * r.h) / (W * H))}% of the still`);
      // Room for it to give way to the still at each edge and still show something whole.
      assert.ok(Math.min(r.w, r.h) > 6 * liveEdge(f), `${f}/${id} is wider than its edges`);
    }
  }
});

test("every solid of a film's boxes falls inside its part of the picture", () => {
  for (const f of FRAMINGS) {
    const { W, H } = stillSize(f);
    for (const id of LIVE_IDS) {
      const r = liveRect(id, f)!;
      for (const [a, b] of LIVE[id].boxes)
        for (const x of [a[0], b[0]])
          for (const y of [a[1], b[1]])
            for (const z of [a[2], b[2]]) {
              const p = project(STOP[id][f], W / H, [x, y, z]);
              if (!p || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1) continue; // off the picture's own edge
              assert.ok(p[0] * W >= r.x && p[0] * W <= r.x + r.w && p[1] * H >= r.y && p[1] * H <= r.y + r.h, `${f}/${id}: a corner is outside`);
            }
    }
  }
});

test("a film that plays once waits before it plays again; one that goes round has whole frames", () => {
  for (const id of LIVE_IDS) {
    const l = LIVE[id];
    assert.ok(l.loop || (l.wait && l.wait[0] > 0 && l.wait[1] >= l.wait[0]), `${id} rests between plays`);
    assert.equal(Math.round(l.seconds * l.fps), l.seconds * l.fps, `${id} is a whole number of frames`);
  }
});

test("the city's lights are in the window, clear of the post between its panes", () => {
  const { W, H } = stillSize("wide");
  const pin = (p: [number, number, number]) => project(STOP.room.wide, W / H, p)!;
  const [post0, post1] = PLANE.post.map((p) => pin(p)[0]);
  for (const c of CITY) {
    const [x, y] = pin(c.at);
    assert.ok(x > 0.64 && x < 1 && y > 0.04 && y < 0.62, `a light at ${x.toFixed(3)}, ${y.toFixed(3)} is in the glass`);
    assert.ok(x + c.size / 3 < post0 || x - c.size / 3 > post1, `a light at ${x.toFixed(3)} is clear of the post`);
  }
  // The aircraft crosses the post on its way.
  const [from, to] = [pin(PLANE.from)[0], pin(PLANE.to)[0]];
  assert.ok(from < post0 && post1 < to);
  // Upright, the picture ends at the post: the pane the bed looks at still has its lights, and the aircraft sets out in it.
  const tall = stillSize("tall");
  const inTall = CITY.filter((c) => {
    const [x, y] = project(STOP.room.tall, tall.W / tall.H, c.at)!;
    return x > 0.7 && x < 1 && y > 0.24 && y < 0.6;
  });
  assert.ok(inTall.length >= 8, `${inTall.length} lights in the upright picture's glass`);
  const start = project(STOP.room.tall, tall.W / tall.H, PLANE.from)!;
  assert.ok(start[0] > 0.7 && start[0] < 0.9);
});
