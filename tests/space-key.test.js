import assert from "node:assert/strict";
import { test } from "node:test";
import { spaceToggle } from "../src/state/space-key.js";

const press = (changes) => ({ key: " ", ...changes });
const free = (status) => ({ status, blocked: false });

test("space pauses what plays and resumes what is paused", () => {
  assert.equal(spaceToggle(press(), free("playing")), "pause");
  assert.equal(spaceToggle(press(), free("loading")), "pause");
  assert.equal(spaceToggle(press(), free("paused")), "resume");
  assert.equal(spaceToggle(press(), free("stopped")), null);
  assert.equal(spaceToggle(press(), free(undefined)), null);
});

test("space keeps its normal effect with a modifier or when it belongs elsewhere", () => {
  for (const held of ["ctrlKey", "metaKey", "altKey", "shiftKey", "defaultPrevented"]) {
    assert.equal(spaceToggle(press({ [held]: true }), free("playing")), null, held);
  }
  assert.equal(spaceToggle(press(), { status: "playing", blocked: true }), null);
  assert.equal(spaceToggle(press({ key: "a" }), free("playing")), null);
});
