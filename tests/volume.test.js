import assert from "node:assert/strict";
import { test } from "node:test";
import { createLatest } from "../src/state/latest.js";
import { createNotches } from "../src/state/notches.js";

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("one send runs at a time, then only the newest value is sent", async () => {
  const sent = [];
  const open = [];
  let settled = 0;
  const latest = createLatest((value) => new Promise((resolve) => {
    sent.push(value);
    open.push(resolve);
  }), () => (settled += 1));
  latest.set(41);
  latest.set(42);
  latest.set(43);
  assert.deepEqual([sent, latest.value()], [[41], 43]);
  open.shift()();
  await settle();
  assert.deepEqual(sent, [41, 43]);
  open.shift()();
  await settle();
  assert.deepEqual([latest.value(), settled], [null, 1]);
});

test("a wheel notch is one step, small touchpad events add up to one", () => {
  const step = createNotches();
  assert.equal(step({ deltaY: -100, deltaMode: 0 }), 1);
  assert.equal(step({ deltaY: 3, deltaMode: 1 }), -1);
  assert.deepEqual([12, 12, 12, 12].map((deltaY) => step({ deltaY, deltaMode: 0 })), [0, 0, -1, 0]);
  assert.equal(step({ deltaY: -20, deltaMode: 0 }), 0);
});
