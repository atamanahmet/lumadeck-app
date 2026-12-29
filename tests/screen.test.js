import assert from "node:assert/strict";
import { test } from "node:test";
import { allowed } from "../src/access.js";
import { animationName, remove, select, upload } from "../src/gateway/screen.js";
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

test("a selected animation that the panel does not show is explained", () => {
  const note = (showing, animation = "rain") =>
    describeScreen({ up: true, screen: { showing, animation }, animations: [] }).note;
  assert.match(note("now_playing"), /rain is selected.*now playing.*"Animation" mode/);
  assert.match(note("off"), /is off.*"Animation" mode/);
  assert.match(note("message"), /shows a message/);
  assert.equal(note("animation"), "");
  assert.equal(note("idle", null), "");
});

test("only an upload says that it stopped when the service does not find it", async (t) => {
  t.mock.method(globalThis, "fetch", async (path, { body }) => {
    const { cmd } = JSON.parse(body);
    const reply = cmd === "anim.upload_begin"
      ? { ok: true, result: { upload: "1", chunk_size: 4 } }
      : { ok: false, error: { code: "not_found", message: "as sent" } };
    return Response.json(reply);
  });
  await assert.rejects(upload("rain.gif", new TextEncoder().encode("GIF89a"), () => {}), /upload stopped/);
  await assert.rejects(select("rain"), /no longer there/);
  await assert.rejects(remove("rain"), /no longer there/);
});
