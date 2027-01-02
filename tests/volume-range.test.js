import assert from "node:assert/strict";
import { test } from "node:test";
import { createVolumeRange } from "../src/state/volume-range.js";

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("the quietest point stays below the loudest, and reset restores both", async () => {
  const sent = [];
  let saved = { min_db: -50, max_db: -30 };
  const volume = createVolumeRange(async (range) => {
    if (range.min_db !== undefined) {
      sent.push(range);
      saved = range;
    }
    return saved;
  }, () => {});
  await volume.load();
  volume.set("min_db", -30);
  await settle();
  volume.reset();
  await settle();
  assert.deepEqual(sent, [{ min_db: -31, max_db: -30 }, { min_db: -60, max_db: 0 }]);
});

test("a player without the command leaves the range unknown and says so", async () => {
  const volume = createVolumeRange(async () => {
    throw Object.assign(new Error("The player needs an update for this."), { code: "unknown_command" });
  }, () => {});
  await volume.load();
  assert.deepEqual(volume.view(), { range: null, note: "The player needs an update for this.", dirty: false });
});

test("a change applies at once, and revert sets the saved range again", async () => {
  let deck = { min_db: -60, max_db: 0 };
  const volume = createVolumeRange(async (range) => (deck = range.min_db === undefined ? deck : range), () => {});
  await volume.load();
  volume.set("max_db", -10);
  await settle();
  assert.deepEqual([deck.max_db, volume.view().dirty], [-10, true]);
  await volume.load();
  volume.revert();
  await settle();
  assert.deepEqual([deck.max_db, volume.view().dirty], [0, false]);
  volume.set("max_db", -20);
  volume.save();
  assert.equal(volume.view().dirty, false);
});
