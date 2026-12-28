import assert from "node:assert/strict";
import { test } from "node:test";
import { errorText } from "../src/messages.js";
import { applyEvent, applyLink, describePlayer, emptyPlayer } from "../src/state/player.js";

const state = { status: "playing", track: 2, position_ms: 50000, volume: 40, shuffle: false, drive: "ready", disc_id: "a", error: null };
const disc = {
  disc_id: "a",
  tracks: [{ number: 1, length_ms: 100000, title: "One", artist: null }, { number: 2, length_ms: 200000, title: "Two", artist: null }],
  album: { release: "r", title: "Album", artist: "Band" },
};

const playing = () => [{ event: "state", data: state }, { event: "disc", data: disc }].reduce(applyEvent, emptyPlayer);

test("position moves the progress of the current track", () => {
  const view = describePlayer(applyEvent(playing(), { event: "position", data: { track: 2, position_ms: 150000 } }));
  assert.equal(view.title, "Two");
  assert.equal(view.subtitle, "Band, Album");
  assert.equal(view.progress, 0.75);
});

test("tracks of another disc are not shown", () => {
  const view = describePlayer(applyEvent(playing(), { event: "state", data: { ...state, disc_id: "b" } }));
  assert.deepEqual(view.tracks, []);
  assert.equal(view.progress, 0);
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
