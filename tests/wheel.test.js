import assert from "node:assert/strict";
import { test } from "node:test";
import { createNotches } from "../src/state/notches.js";
import { createWheelGesture, hasScroll, stepValue } from "../src/state/wheel.js";

const box = (scrollTop, scrollHeight = 500) => ({ scrollTop, clientHeight: 100, scrollHeight });

test("a box that scrolls stays a scroll area at both ends", () => {
  assert.deepEqual([0, 200, 400].map((top) => hasScroll(box(top))), [true, true, true]);
  assert.equal(hasScroll(box(0, 100.5)), false);
});

test("a gesture that scrolled turns no volume until the wheel rests", () => {
  const free = createWheelGesture();
  assert.equal(free(0, false), true);
  assert.equal(free(100, true), false);
  assert.equal(free(500, false), false);
  assert.equal(free(900, false), false);
  assert.equal(free(1400, false), true);
});

test("one notch is one step of the slider, inside its limits", () => {
  const notches = createNotches();
  const lyrics = { min: -3000, max: 3000, step: 100 };
  assert.equal(stepValue(0, notches({ deltaY: -100 }), lyrics), 100);
  assert.equal(stepValue(0, notches({ deltaY: 100 }), lyrics), -100);
  assert.equal(stepValue(3000, 1, lyrics), 3000);
  assert.equal(stepValue(1, -1, { min: 1, max: 100, step: 1 }), 1);
});

test("a page scroll passing over a slider stays a page scroll until it rests", () => {
  const free = createWheelGesture();
  free(0, true);
  assert.deepEqual([50, 300, 700].map((time) => free(time, false)), [false, false, false]);
  assert.equal(free(1300, false), true);
});
