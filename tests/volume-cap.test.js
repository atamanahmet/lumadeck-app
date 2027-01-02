import assert from "node:assert/strict";
import { test } from "node:test";
import { createVolumeCap } from "../src/state/volume-cap.js";

function setup(answer, now = 50) {
  const sent = [];
  const asked = [];
  const cap = createVolumeCap({
    current: () => now,
    send: async (max) => sent.push(max),
    confirm: async (max) => {
      asked.push(max);
      return answer;
    },
    onChange: () => {},
  });
  return { cap, sent, asked };
}

test("lowering is sent without a question", async () => {
  const { cap, sent, asked } = setup(false);
  await cap.request(30);
  await cap.request(0);
  assert.deepEqual([sent, asked], [[30, 1], []]);
});

test("raising is asked first, Cancel puts the marker back", async () => {
  const refused = setup(false);
  const done = refused.cap.request(80);
  assert.equal(refused.cap.value(), 80);
  await done;
  assert.deepEqual([refused.sent, refused.asked, refused.cap.value()], [[], [80], 50]);
  const allowed = setup(true);
  await allowed.cap.request(80);
  assert.deepEqual(allowed.sent, [80]);
});

test("a player without a cap gets nothing", async () => {
  const { cap, sent } = setup(true, null);
  await cap.request(40);
  assert.deepEqual([sent, cap.value()], [[], null]);
});
