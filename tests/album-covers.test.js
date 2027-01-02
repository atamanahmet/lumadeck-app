import assert from "node:assert/strict";
import { test } from "node:test";
import { createAlbumCovers, newCoverName, withChoices } from "../src/state/album-covers.js";

const file = (name, size = 1) => ({ name, size });

function setup(start) {
  const files = [...start];
  const choices = {};
  const covers = createAlbumCovers({
    files: async () => [...files],
    upload: async (folder, name, data) => {
      const old = files.findIndex((each) => each.name === name);
      files.splice(old < 0 ? files.length : old, old < 0 ? 0 : 1, file(name, data.size));
    },
    erase: async ([path]) => {
      files.splice(files.findIndex((each) => path === `A/${each.name}`), 1);
    },
    read: async () => ({ size: 10 }),
    thumb: async ({ file: name }) => name ?? "main",
    shrink: async (picture) => picture,
    choices: () => choices,
    choose: (folder, choice) => (choice ? (choices[folder] = choice) : delete choices[folder]),
    onAdded: async () => {},
    onChange: () => {},
  });
  return { covers, files, choices };
}

test("a new cover takes the deck name only when the album has none", () => {
  assert.equal(newCoverName([file("01.flac")]), "cover.jpg");
  assert.equal(newCoverName([file("cover.png"), file("Art-2.JPG")]), "art-3.jpg");
});

test("an added cover is kept beside the others and shown on this device only", async () => {
  const { covers, files, choices } = setup([file("Rumours.jpg"), file("cover.jpg", 10), file("01.flac")]);
  await covers.add("A", { size: 5 });
  assert.deepEqual(files.map((each) => each.name), ["Rumours.jpg", "cover.jpg", "01.flac", "art-2.jpg"]);
  assert.deepEqual(choices.A, { file: "art-2.jpg", cover: "art-2.jpg-5" });
  assert.deepEqual(covers.view("A").items.map((item) => [item.name, item.deck, item.selected]),
    [["cover.jpg", true, false], ["Rumours.jpg", false, false], ["art-2.jpg", false, true]]);
  covers.pick("A", "cover.jpg");
  assert.equal(choices.A, undefined);
});

test("changing the deck cover keeps the old one", async () => {
  const { covers, files } = setup([file("cover.jpg", 10)]);
  await covers.replace("A", { size: 7 });
  assert.deepEqual(files, [file("cover.jpg", 7), file("art-2.jpg", 10)]);
});

test("a deleted cover leaves the folder and the choice of this device", async () => {
  const { covers, files, choices } = setup([file("cover.jpg", 10)]);
  await covers.add("A", { size: 5 });
  await covers.remove("A", "art-2.jpg");
  assert.deepEqual(files, [file("cover.jpg", 10)]);
  assert.equal(choices.A, undefined);
  assert.deepEqual(covers.view("A").items.map((item) => item.name), ["cover.jpg"]);
});

test("an extra cover moves to the deck cover, the old one stays", async () => {
  const { covers, files } = setup([file("cover.jpg", 7), file("Back.jpg", 10)]);
  await covers.promote("A", "Back.jpg");
  assert.deepEqual(files, [file("cover.jpg", 10), file("art-2.jpg", 10)]);
});

test("a chosen cover replaces the deck cover of its folder", () => {
  const folders = [{ folder: "A", cover: "1" }, { folder: "B", cover: null }];
  const shown = withChoices(folders, { B: { file: "x.jpg", cover: "x.jpg-3" } });
  assert.deepEqual(shown, [folders[0], { folder: "B", file: "x.jpg", cover: "x.jpg-3" }]);
});

test("an upload is marked until it ends, also when it fails, and is not started twice", async () => {
  const { covers, files } = setup([file("cover.jpg", 10)]);
  const first = covers.add("A", { size: 5 });
  await covers.add("A", { size: 5 });
  assert.equal(covers.view("A").uploading("add"), true);
  await first;
  assert.equal(covers.view("A").uploading("add"), false);
  assert.equal(files.length, 2);
  await assert.rejects(covers.add("A", null));
  assert.equal(covers.view("A").uploading("add"), false);
});
