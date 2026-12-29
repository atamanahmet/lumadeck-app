import assert from "node:assert/strict";
import { test } from "node:test";
import { describeBar } from "../src/state/player.js";

const state = { status: "paused", track: 2, position_ms: 9, volume: 1, shuffle: false, drive: "ready", disc_id: "a", error: null, source: "cd", path: null };
const disc = { disc_id: "a", tracks: [{ number: 2, length_ms: 100, title: "Two" }], album: null };
const model = (changes) => ({ up: true, state: { ...state, ...changes }, disc });

test("outside the library the bar controls the CD that is paused", () => {
  const view = describeBar(model({}), [], false);
  assert.deepEqual([view.hidden, view.locked, view.now.title, view.elapsed], [false, false, "Two", 9]);
});

test("the bar hides when nothing plays, but not on the library tab", () => {
  assert.equal(describeBar(model({ status: "stopped" }), [], false).hidden, true);
  assert.equal(describeBar(model({ status: "stopped" }), [], true).hidden, false);
});

test("on the library tab the CD locks the bar", () => {
  const view = describeBar(model({ status: "playing" }), [], true);
  assert.deepEqual([view.locked, view.playing, view.now], [true, false, null]);
});

test("a file is named by its song, or by its file name until the library is loaded", () => {
  const playing = model({ status: "playing", source: "files", track: null, path: "a/1 x.flac" });
  assert.equal(describeBar(playing, [{ path: "a/1 x.flac", title: "Song", length_ms: 5 }], false).now.title, "Song");
  assert.equal(describeBar(playing, null, false).now.title, "1 x.flac");
});
