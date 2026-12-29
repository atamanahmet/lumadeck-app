import assert from "node:assert/strict";
import { test } from "node:test";
import { createCoverThumbs } from "../src/state/cover-thumbs.js";

function memoryStore(saved = new Map()) {
  return {
    saved,
    keys: async () => [...saved.keys()].map((key) => ({ url: `https://deck/${key}` })),
    match: async (key) => (saved.has(key) ? new Response(saved.get(key)) : undefined),
    put: async (key, response) => saved.set(key, await response.text()),
    delete: async (request) => saved.delete(request.url.slice("https://deck/".length)),
  };
}

const coast = { folder: "Coast", cover: "1" };
const bare = { folder: "Bare", cover: "1" };

function thumbs(store, asked, full = memoryStore()) {
  return createCoverThumbs(async (folder) => {
    asked.push(folder);
    return folder;
  }, { shrink: async (source) => `small ${source}`, openStore: async () => store, openFull: async () => full });
}

test("a folder cover is fetched and shrunk once, also after a reload", async () => {
  const store = memoryStore();
  const asked = [];
  const first = thumbs(store, asked);
  assert.deepEqual(await Promise.all([first.request(coast), first.request(coast)]), ["small Coast", "small Coast"]);
  assert.equal(await thumbs(store, asked).request(coast), "small Coast");
  assert.deepEqual(asked, ["Coast"]);
});

test("a row that left the screen before its turn is not fetched", async () => {
  const asked = [];
  const loader = thumbs(memoryStore(), asked);
  assert.equal(await loader.request(coast, () => false), "");
  assert.deepEqual(asked, []);
  assert.equal(await loader.request(coast), "small Coast");
});

test("a saved full cover is shrunk without a fetch", async () => {
  const asked = [];
  const full = memoryStore(new Map([["covers/Coast?v=1", "saved"]]));
  assert.equal(await thumbs(memoryStore(), asked, full).request(coast), "small saved");
  assert.deepEqual(asked, []);
});

test("small covers of removed or changed folders are deleted", async () => {
  const store = memoryStore();
  const loader = thumbs(store, []);
  await loader.request(coast);
  await loader.request(bare);
  await loader.keep([{ ...coast, cover: "2" }, bare]);
  assert.deepEqual([...store.saved.keys()], ["covers/Bare?v=1"]);
});
