import assert from "node:assert/strict";
import { test } from "node:test";
import { muteStep } from "../src/state/mute.js";

test("mute remembers the level, and unmute returns it under the cap", () => {
  assert.deepEqual(muteStep(60, null, null), { level: 0, remembered: 60 });
  assert.deepEqual(muteStep(0, 60, null), { level: 60, remembered: null });
  assert.deepEqual(muteStep(0, 60, 45), { level: 45, remembered: null });
  assert.equal(muteStep(0, null, 45), null);
});
