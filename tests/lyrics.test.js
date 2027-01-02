import assert from "node:assert/strict";
import { test } from "node:test";
import { createLyricsOffset, offsetText } from "../src/state/lyrics-offset.js";
import { createLinePicker, createPositionClock, lineAt } from "../src/state/lyrics.js";
import { createPreferences } from "../src/state/preferences.js";

test("the current line is the last one that has started", () => {
  const lines = [{ ms: 1000 }, { ms: 2000 }, { ms: 5000 }];
  assert.deepEqual([0, 1000, 4999, 9000].map((ms) => lineAt(lines, ms)), [-1, 0, 1, 2]);
});

test("the position counts on between events and stops on pause", () => {
  let time = 0;
  const clock = createPositionClock(() => time);
  clock.set(3000, true);
  time = 700;
  clock.set(3000, true);
  assert.equal(clock.read(), 3700);
  clock.forget();
  clock.set(3000, true);
  assert.equal(clock.read(), 3000);
  clock.set(3700, false);
  time = 5000;
  assert.equal(clock.read(), 3700);
});


const lines = [{ ms: 1000 }, { ms: 2000 }, { ms: 3000 }, { ms: 4000 }, { ms: 9000 }];

test("the offset shows the next line earlier or later", () => {
  const picker = createLinePicker();
  assert.equal(picker.pick(lines, 1800, -500), 1);
  assert.equal(picker.pick(lines, 2200, 500), 0);
});

test("a tapped line lights at once and stays until the timing passes it", () => {
  const picker = createLinePicker();
  picker.tap(lines, 2, 3000);
  assert.deepEqual([3000, 4500, 6500, 7100].map((position) => picker.pick(lines, position, 3000)), [2, 2, 2, 3]);
  picker.tap(lines, 0, -3000);
  assert.deepEqual([1000, 1100, 6000].map((position) => picker.pick(lines, position, -3000)), [0, 0, 4]);
  picker.tap(lines, 4, 0);
  assert.equal(picker.pick(lines, 1000, 0), 0);
});

test("the own value wins over the deck default, and reset makes it the own one", async () => {
  let deckValue = -400;
  const api = {
    settings: async () => ({ lyrics_offset_ms: deckValue }),
    setLyricsOffset: async () => {
      throw new Error("invalid");
    },
  };
  const offset = createLyricsOffset(api, createPreferences(() => {
    throw new Error("blocked");
  }), () => {});
  assert.equal(offset.view().ms, 0);
  await offset.load();
  assert.deepEqual([offset.view().ms, offset.view().own], [-400, false]);
  offset.reset();
  deckValue = 900;
  await offset.load();
  assert.deepEqual([offset.view().ms, offset.view().own], [-400, true]);
  offset.set(99999);
  assert.equal(offset.view().ms, 10000);
  await offset.setDefault(100);
  assert.deepEqual([offset.view().deck, offset.view().note], [900, "Not saved. invalid"]);
  assert.equal(offsetText(400), "+0.4 s");
});

test("a device shift goes to 10 s, the deck default stays within 3 s", async () => {
  const own = { lyricsOffsetMs: null };
  const offset = createLyricsOffset({ setLyricsOffset: async () => {} },
    { values: () => own, set: (key, value) => (own[key] = value) }, () => {});
  offset.set(12000);
  assert.equal(offset.view().ms, 10000);
  await offset.setDefault(-12000);
  assert.equal(offset.view().deck, -3000);
});
