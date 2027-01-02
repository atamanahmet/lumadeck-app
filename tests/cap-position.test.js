import assert from "node:assert/strict";
import { test } from "node:test";
import { knobNear } from "../src/state/cap-position.js";

test("the knob is near while it would reach into the drag area", () => {
  assert.equal(knobNear(75, 75, 300, 32), true);
  assert.equal(knobNear(65, 75, 300, 32), true);
  assert.equal(knobNear(64, 75, 300, 32), false);
  assert.equal(knobNear(64, 75, 100, 32), true);
});
