import assert from "node:assert/strict";
import { test } from "node:test";
import { applyEvent, describeBar, describeControls, describeNow, withoutSeek, withSeek } from "../src/state/player.js";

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

test("only a file with a known length can seek, and not while it loads", () => {
  const songs = [{ path: "a.flac", title: "Song", length_ms: 5000 }];
  const file = (status) => model({ status, source: "files", track: null, path: "a.flac" });
  assert.deepEqual(describeBar(file("paused"), songs, false).seek, { enabled: true });
  assert.deepEqual(describeBar(file("loading"), songs, true).seek, { enabled: false });
  assert.equal(describeBar(file("playing"), null, false).seek, null);
  assert.equal(describeBar(model({ status: "playing" }), songs, false).seek, undefined);
});

test("a jump shows at once, until the player answers or refuses", () => {
  const songs = [{ path: "a.flac", title: "Song", length_ms: 5000 }];
  const paused = model({ status: "paused", source: "files", track: null, path: "a.flac", position_ms: 1000 });
  const elapsed = (player) => describeBar(player, songs, false).elapsed;
  const jumped = withSeek(paused, 4000);
  assert.equal(elapsed(jumped), 4000);
  assert.equal(elapsed(applyEvent(jumped, { event: "disc", data: disc })), 4000);
  assert.equal(elapsed(applyEvent(jumped, { event: "position", data: { track: null, position_ms: 4100, path: "a.flac" } })), 4100);
  assert.equal(elapsed(applyEvent(jumped, { event: "state", data: { ...paused.state, position_ms: 2000 } })), 2000);
  assert.equal(elapsed(withoutSeek(jumped)), 1000);
});

test("a file is named by its song, or by its file name until the library is loaded", () => {
  const playing = model({ status: "playing", source: "files", track: null, path: "a/1 x.flac" });
  assert.equal(describeBar(playing, [{ path: "a/1 x.flac", title: "Song", length_ms: 5 }], false).now.title, "Song");
  assert.equal(describeBar(playing, null, false).now.title, "1 x.flac");
});

test("on the disc page the player is the CD, without a seek bar, also while a file plays", () => {
  const songs = [{ path: "a.flac", title: "Song", artist: "B", album: "C", length_ms: 5000 }];
  const file = model({ status: "playing", source: "files", track: null, path: "a.flac" });
  const view = describeControls(file, songs, "disc");
  assert.deepEqual([view.hidden, view.locked, view.playing, view.seek, view.now], [false, true, false, null, null]);
  assert.deepEqual(describeControls(file, songs, "deck").seek, { enabled: true });
  assert.deepEqual(describeNow(file, songs), { title: "Song", artist: "B", from: "C, from the library", playing: true });
});
