import assert from "node:assert/strict";
import { test } from "node:test";
import { errorText } from "../src/messages.js";
import { applyEvent, applyLink, describeBar, describePlayer, emptyPlayer } from "../src/state/player.js";

const state = { status: "playing", track: 2, position_ms: 50000, volume: 40, shuffle: false, drive: "ready", disc_id: "a", error: null };
const disc = {
  disc_id: "a",
  tracks: [{ number: 1, length_ms: 100000, title: "One", artist: null }, { number: 2, length_ms: 200000, title: "Two", artist: null }],
  album: { release: "r", title: "Album", artist: "Band" },
};

const playing = () => [{ event: "state", data: state }, { event: "disc", data: disc }].reduce(applyEvent, emptyPlayer);

test("position moves the time of the current track", () => {
  const view = describePlayer(applyEvent(playing(), { event: "position", data: { track: 2, position_ms: 150000 } }));
  assert.equal(view.title, "Two");
  assert.equal(view.subtitle, "Band, Album");
  assert.equal(view.elapsed, 150000);
});

test("tracks of another disc are not shown", () => {
  const view = describePlayer(applyEvent(playing(), { event: "state", data: { ...state, disc_id: "b" } }));
  assert.deepEqual(view.tracks, []);
  assert.equal(view.elapsed, 0);
});

test("a lost player clears the disc and says so", () => {
  const view = describePlayer(applyLink(playing(), false));
  assert.deepEqual(view.tracks, []);
  assert.equal(view.playing, false);
  assert.match(view.notice, /not running/);
});

test("releases are offered only for the disc in the drive", () => {
  const candidates = [{ release: "r" }, { release: "s" }];
  const model = applyEvent(playing(), { event: "disc", data: { ...disc, candidates } });
  assert.deepEqual(describePlayer(model).releases, candidates);
  assert.equal(describePlayer(model).release, "r");
  assert.deepEqual(describePlayer(applyEvent(model, { event: "state", data: { ...state, disc_id: "b" } })).releases, []);
});

test("a drive problem is told in the words of the page", () => {
  const lost = { ...state, drive: "lost", error: { code: "drive_lost", message: "the drive is gone" } };
  assert.equal(describePlayer(applyEvent(playing(), { event: "state", data: lost })).notice, "The drive is gone. Check its cable, then press play.");
});

test("errors are told by their code, unknown ones in the words of the service", () => {
  assert.match(errorText("player", { code: "busy", message: "x" }), /Still loading/);
  assert.match(errorText("screen", { code: "busy", message: "x" }), /Another upload/);
  assert.equal(errorText("screen", { code: "new_code", message: "as sent" }), "as sent");
});

test("a position of the song before does not bring that song back", () => {
  const next = applyEvent(emptyPlayer, { event: "state", data: { source: "files", path: "a/2.flac", position_ms: 0 } });
  const late = applyEvent(next, { event: "position", data: { path: "a/1.flac", track: null, position_ms: 199000 } });
  assert.deepEqual([late.state.path, late.state.position_ms], ["a/2.flac", 0]);
  const own = applyEvent(late, { event: "position", data: { path: "a/2.flac", track: null, position_ms: 500 } });
  assert.equal(own.state.position_ms, 500);
});

test("the seek bar takes the length the player read when the list has none", () => {
  const state = { source: "files", path: "a/1.mp3", status: "playing", position_ms: 0, song: { length_ms: 180000 } };
  const bar = (length_ms) => describeBar(applyEvent(emptyPlayer, { event: "state", data: state }), [{ path: "a/1.mp3", title: "One", length_ms }], true);
  assert.deepEqual([bar(null).now.length_ms, bar(null).seek.enabled, bar(200000).now.length_ms], [180000, true, 200000]);
});
