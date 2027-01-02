import assert from "node:assert/strict";
import { test } from "node:test";
import { createImageCache } from "../src/state/images.js";
import { clearSavedImages } from "../src/state/saved-images.js";

test("clearing deletes only the saved pictures of the deck", async () => {
  const names = new Set(["lumadeck-covers", "lumadeck-thumbnails", "other"]);
  await clearSavedImages({ keys: async () => [...names], delete: async (name) => names.delete(name) });
  assert.deepEqual([...names], ["other"]);
});

test("saved pictures load together without a fetch, missing ones one at a time", async () => {
  const saved = new Map([["a", "A"], ["b", "B"]]);
  const asked = [];
  const open = [];
  let redraws = 0;
  const covers = createImageCache({
    keyOf: (name) => name,
    fetchImage: (name) => new Promise((resolve) => {
      asked.push(name);
      open.push(resolve);
    }),
    toSource: (data) => data,
    onChange: () => (redraws += 1),
    openStore: async () => ({
      match: async (key) => (saved.has(key) ? new Response(saved.get(key)) : undefined),
      put: async () => {},
    }),
  });
  const done = covers.sync(["a", "b", "c", "d"]);
  assert.equal(covers.pending("a"), false);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual([covers.source("a"), covers.source("b"), redraws, asked], ["A", "B", 1, ["c"]]);
  assert.equal(covers.pending("d"), true);
  open.shift()("C");
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(asked, ["c", "d"]);
  open.shift()("D");
  await done;
});

test("a saved picture with a space or quote in its key is not deleted", async () => {
  const urls = ["https://deck/covers/My%20Album?v=Tom%27s.jpg-9", "https://deck/covers/Gone?v=1"];
  const covers = createImageCache({
    keyOf: (key) => key,
    fetchImage: async () => "",
    toSource: (data) => data,
    onChange: () => {},
    openStore: async () => ({
      keys: async () => urls.map((url) => ({ url })),
      delete: async (request) => urls.splice(urls.indexOf(request.url), 1),
    }),
  });
  await covers.keep(["covers/My%20Album?v=Tom's.jpg-9"]);
  assert.deepEqual(urls, ["https://deck/covers/My%20Album?v=Tom%27s.jpg-9"]);
});

test("a picture is pending until it loads or fails", async () => {
  const covers = createImageCache({
    keyOf: (name) => name,
    fetchImage: async (name) => {
      if (name === "bad") {
        throw new Error("gone");
      }
      return "data";
    },
    toSource: (data) => data,
    onChange: () => {},
    openStore: async () => null,
  });
  assert.equal(covers.pending("good"), true);
  await covers.sync(["good", "bad"]);
  assert.deepEqual([covers.pending("good"), covers.pending("bad")], [false, false]);
});
