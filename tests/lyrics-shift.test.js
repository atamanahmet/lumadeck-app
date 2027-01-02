import assert from "node:assert/strict";
import { test } from "node:test";
import { createSongShift } from "../src/state/lyrics-shift.js";

const reply = (shift_ms) => ({ lines: [{ ms: 0, text: "a" }], shift_ms });

function setup() {
  const sent = [];
  const shown = [];
  let answer;
  const shift = createSongShift((path, ms) => {
    sent.push([path, ms]);
    return new Promise((resolve) => (answer = resolve));
  }, (lines) => shown.push(lines), () => {});
  return { shift, sent, shown, answer: (value) => answer(value) };
}

test("a press sends the total shift, one request at a time", async () => {
  const { shift, sent, shown, answer } = setup();
  shift.load("a", reply(1000));
  const first = shift.step(1);
  shift.step(1);
  assert.deepEqual(sent, [["a", 1500]]);
  answer(reply(1500));
  await first;
  assert.equal(shift.value(), 1500);
  assert.equal(shown.length, 1);
});

test("a reply for the song before is dropped", async () => {
  const { shift, shown, answer } = setup();
  shift.load("a", reply(0));
  const first = shift.step(-1);
  shift.load("b", reply(2000));
  answer(reply(-500));
  await first;
  assert.equal(shift.value(), 2000);
  assert.equal(shown.length, 0);
});

test("nothing to shift without lyrics or on an old player", () => {
  const { shift, sent } = setup();
  for (const found of [{ lines: [], shift_ms: 0 }, { lines: [{ ms: 0, text: "a" }] }]) {
    shift.load("a", found);
    assert.equal(shift.value(), null);
    shift.step(1);
  }
  assert.deepEqual(sent, []);
});
