import assert from "node:assert/strict";
import { test } from "node:test";
import { createLyricsFetch, maxFailures } from "../src/state/lyrics-fetch.js";

function setup(paths, answer) {
  const asked = [];
  let running = 0;
  let most = 0;
  const fetch = createLyricsFetch({
    songs: async () => paths.map((path) => ({ path })),
    lyrics: async (path) => {
      asked.push(path);
      most = Math.max(most, ++running);
      await null;
      running -= 1;
      return answer(path, fetch);
    },
  }, () => {});
  return { fetch, asked, most: () => most };
}

const found = { lines: [{ ms: 0, text: "a" }] };
const none = { lines: [] };
const fail = () => {
  throw new Error("down");
};

test("every song is asked once and in turn, also on a second press", async () => {
  const { fetch, asked, most } = setup(["a", "b", "c"], (path) => (path === "b" ? none : found));
  await Promise.all([fetch.start(), fetch.start()]);
  assert.deepEqual([asked, most()], [["a", "b", "c"], 1]);
  assert.deepEqual(fetch.view(), { running: false, done: 3, total: 3, found: 2, failed: 0, end: "finished" });
});

test("cancel stops after the song in hand", async () => {
  const { fetch, asked } = setup(["a", "b", "c"], (path, job) => (job.cancel(), found));
  await fetch.start();
  assert.deepEqual([asked, fetch.view().end, fetch.view().found], [["a"], "cancelled", 1]);
});

test("failures stop the run only when they come in a row", async () => {
  const paths = Array.from({ length: maxFailures * 3 }, (_, index) => index);
  const { fetch, asked } = setup(paths, (index) => (index === maxFailures - 1 ? found : fail()));
  await fetch.start();
  assert.equal(asked.length, maxFailures * 2);
  assert.deepEqual([fetch.view().end, fetch.view().failed, fetch.view().found], ["stopped", maxFailures * 2 - 1, 1]);
});
