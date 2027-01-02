import assert from "node:assert/strict";
import { test } from "node:test";
import { createNetwork } from "../src/state/network.js";
import { createPreferences } from "../src/state/preferences.js";
import { applyEvent, applyLink, describeScreen, emptyScreen, withPicture, withoutPicture } from "../src/state/screen.js";

const picture = { brightness: 80, contrast: 100, gamma: 100, saturation: 100 };
const running = (data) => applyEvent(applyLink(emptyScreen, true), { event: "screen", data });

test("a screen with picture values allows changes", () => {
  const view = describeScreen(withPicture(running({ picture }), { ...picture, gamma: 150 }));
  assert.equal(view.picture.gamma, 150);
  assert.equal(view.pictureNote, "");
});

test("an older screen is told to update and offers no values", () => {
  for (const model of [running({ mode: "auto" }), withoutPicture(running({ picture }))]) {
    assert.equal(describeScreen(model).picture, null);
    assert.match(describeScreen(model).pictureNote, /needs an update/);
  }
  const restarted = applyLink(applyLink(withoutPicture(running({ picture })), false), true);
  assert.equal(describeScreen(restarted).pictureNote, "");
});

test("a refused compression change goes back", async () => {
  const network = createNetwork({
    settings: async () => ({ compression: true }),
    setCompression: async () => {
      throw new Error("no");
    },
  }, () => {});
  await network.load();
  await assert.rejects(network.setCompression(false));
  assert.equal(network.compression(), true);
});

test("device choices are kept, and work without storage", () => {
  const saved = new Map();
  const storage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  createPreferences(() => storage).set("tapPlays", "song");
  assert.deepEqual(createPreferences(() => storage).values(), { albumNames: "tag", tapPlays: "song", albumView: "grid", volumeIcon: "wave", wheelVolume: "on", lyricsOffsetMs: null, capMarker: "numbered", mutedFrom: null, customIcon: "", barSize: "medium", storageUnit: "GB", coverChoice: {}, albumTitles: {},
    headingSize: 100, headingWeight: "700", headingStyle: "normal", bodySize: 100, bodyWeight: "400", bodyStyle: "normal" });
  const refused = createPreferences(() => {
    throw new Error("blocked");
  });
  refused.set("albumNames", "folder");
  assert.equal(refused.values().albumNames, "folder");
});
