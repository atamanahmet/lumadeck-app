import assert from "node:assert/strict";
import { test } from "node:test";
import { createFileBrowser, endingChanged, listFolder, stemLength } from "../src/state/file-browser.js";
import { planTree } from "../src/state/upload-plan.js";
import { createUploadTypes, splitAllowed } from "../src/state/upload-types.js";

const file = (name, dir = false) => ({ name, dir, size: 1 });

test("a folder is read page by page, folders first", async () => {
  const pages = [[file("10.flac"), file("2.flac")], [file("b", true)]];
  const offsets = [];
  const api = { files: async (folder, offset) => {
    offsets.push(offset);
    return { entries: pages[offsets.length - 1], total: 3 };
  } };
  assert.deepEqual((await listFolder(api, "")).map(({ name }) => name), ["b", "2.flac", "10.flac"]);
  assert.deepEqual(offsets, [0, 2]);
});

test("rename selects the name part and notices a new ending", () => {
  assert.equal(stemLength("01 Song.flac", false), 7);
  assert.equal(stemLength("Vol. 2", true), 6);
  assert.equal(endingChanged("a.flac", "b.FLAC"), false);
  assert.equal(endingChanged("a.flac", "a.mp3"), true);
  assert.equal(endingChanged("a.flac", "a"), true);
});

test("a failed action reloads and keeps its reason", async () => {
  let loads = 0;
  const browser = createFileBrowser({
    files: async () => {
      loads += 1;
      return { entries: [file("a")], total: 1 };
    },
    move: async () => {
      throw new Error("That name is already used.");
    },
  }, () => {});
  await browser.move(["a"], "b");
  assert.equal(loads, 1);
  assert.equal(browser.view().note, "That name is already used.");
});

test("only upload types and pictures are sent, an unknown list refuses nothing", () => {
  const picked = ["a.FLAC", "b.txt", "c.jpg", ".hidden", "d"].map((name) => ({ name }));
  assert.deepEqual(splitAllowed(picked, ["flac"]).refused.map(({ name }) => name), ["b.txt", "d"]);
  assert.deepEqual(splitAllowed(picked, null).refused, []);
});

test("a folder upload takes an added type as a song", () => {
  const items = [{ file: { name: "a.dsf", webkitRelativePath: "x/a.dsf" }, tags: {} }];
  assert.equal(planTree(items).plan.length, 0);
  assert.equal(planTree(items, ["dsf"]).plan[0].files.length, 1);
});

test("a failed save restores the list and says why", async () => {
  const types = createUploadTypes({
    settings: async () => ({ upload_types: ["flac"] }),
    setUploadTypes: async () => {
      throw Object.assign(new Error("invalid"), { status: 400 });
    },
  }, () => {});
  await types.load();
  await types.set(["flac", "m3u"]);
  assert.deepEqual(types.view(), { types: ["flac"], saving: false, note: "Not saved. The deck does not accept that." });
});
