import assert from "node:assert/strict";
import { test } from "node:test";

import { revealed, slice, stepAt, visibleLength } from "./script.ts";

const t = "I can send **307** some towels.";

test("visible length leaves the bold markers out", () => {
  assert.equal(visibleLength("I can send **307**"), 14);
  assert.equal(visibleLength(t), 27);
});

test("revealed counts characters at the streaming rate", () => {
  assert.equal(revealed("I can send **307**", 0), 0);
  assert.equal(revealed(t, 250, 40), 10);
  assert.equal(revealed(t, 10_000), visibleLength(t));
  assert.equal(revealed(t, -50), 0);
});

test("bold markers never half-open", () => {
  for (let ms = 0; ms <= 1000; ms += 25) {
    const parts = slice(t, revealed(t, ms));
    const text = parts.map((p) => p.text).join("");
    assert.ok(!text.includes("*"), `stray marker at ${ms} ms: ${text}`);
    assert.equal(text.length, revealed(t, ms));
  }
});

test("slice keeps what is bold bold", () => {
  assert.deepEqual(slice(t, 13), [
    { text: "I can send ", bold: false },
    { text: "30", bold: true },
  ]);
  assert.deepEqual(slice("**31 arrivals** today.", 99), [
    { text: "31 arrivals", bold: true },
    { text: " today.", bold: false },
  ]);
});

test("stepAt finds the step in play", () => {
  const steps = [{ at: 0 }, { at: 500 }, { at: 900 }];
  assert.equal(stepAt(steps, 600), 1);
  assert.equal(stepAt(steps, 0), 0);
  assert.equal(stepAt(steps, 5000), 2);
  assert.equal(stepAt(steps, -1), -1);
});
