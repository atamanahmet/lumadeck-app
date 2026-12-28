import assert from "node:assert/strict";
import { test } from "node:test";
import { allowed } from "../src/access.js";
import { animationName } from "../src/gateway/screen.js";
import { applyEvent, applyLink, describeScreen, emptyScreen } from "../src/state/screen.js";

test("an animation name fits what the screen service accepts", () => {
  assert.equal(animationName("My Rain (2).gif"), "my-rain-2-");
  assert.equal(animationName("__x.gif"), "x");
  assert.equal(animationName("Ğ.gif"), "animation");
});

test("each role gets only its features", () => {
  assert.equal(allowed("guest", "deck"), false);
  assert.equal(allowed("user", "power"), true);
  assert.equal(allowed("user", "devices"), false);
  assert.equal(allowed("admin", "terminal"), true);
  assert.equal(allowed(undefined, "eject"), false);
});

test("a lost screen forgets its animations", () => {
  const model = applyEvent(applyLink(emptyScreen, true), { event: "animations", data: { animations: [{ name: "rain" }] } });
  assert.equal(describeScreen(model).animations.length, 1);
  const lost = describeScreen(applyLink(model, false));
  assert.equal(lost.animations, null);
  assert.match(lost.notice, /not running/);
});
