import assert from "node:assert/strict";
import { test } from "node:test";
import { createThumbnails } from "../src/state/thumbnails.js";

function memoryStore() {
  const saved = new Map();
  const url = (key) => `https://deck/${key}`;
  return {
    saved,
    keys: async () => [...saved.keys()].map((key) => ({ url: key })),
    match: async (key) => saved.has(url(key)) ? new Response(saved.get(url(key))) : undefined,
    put: async (key, response) => saved.set(url(key), await response.text()),
    delete: async (request) => saved.delete(request.url),
  };
}

const rain = { name: "rain", size: 10 };
const snow = { name: "snow", size: 20 };

function loader(store, asked, missing = []) {
  const fetchThumbnail = async (name) => {
    asked.push(name);
    if (missing.includes(name)) {
      throw new Error("not found");
    }
    return name;
  };
  return createThumbnails(fetchThumbnail, () => {}, async () => store);
}

test("a saved thumbnail is not fetched again, and a removed one is deleted", async () => {
  const store = memoryStore();
  const asked = [];
  await loader(store, asked).sync([rain, snow]);
  const reopened = loader(store, asked);
  await reopened.sync([rain, snow]);
  assert.deepEqual(asked, ["rain", "snow"]);
  assert.equal(reopened.source(rain), "data:image/gif;base64,rain");

  await reopened.sync([snow]);
  assert.deepEqual([...store.saved.values()], ["snow"]);
  assert.equal(reopened.source(rain), "");
});

test("a missing thumbnail does not stop the others, and is asked for again", async () => {
  const asked = [];
  const thumbnails = loader(memoryStore(), asked, ["rain"]);
  await thumbnails.sync([rain, snow]);
  assert.equal(thumbnails.source(snow), "data:image/gif;base64,snow");
  thumbnails.sync(null);
  await thumbnails.sync([rain, snow]);
  assert.deepEqual(asked, ["rain", "snow", "rain"]);
});

test("thumbnails still show on a device that cannot save them", async () => {
  const thumbnails = createThumbnails(async (name) => name, () => {}, async () => {
    throw new Error("no storage");
  });
  await thumbnails.sync([rain]);
  assert.equal(thumbnails.source(rain), "data:image/gif;base64,rain");
});
