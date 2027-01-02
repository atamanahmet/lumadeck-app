import assert from "node:assert/strict";
import { test } from "node:test";
import { compareAlbum, copyName, resolveDuplicates } from "../src/state/upload-duplicates.js";
import { sendPlan } from "../src/state/upload-plan.js";

const file = (name, size = 10) => ({ name, size });
const names = ({ same, missing, differs }) => [same, missing, differs].map((list) => list.map(({ name }) => name));
const entry = { folder: "Coast", files: [file("1.flac"), file("2.flac")], cover: null };
const deck = (folders, present) => ({ albums: async () => folders, files: async () => present });

test("all, some and other size", () => {
  const found = { folder: "Coast" };
  assert.deepEqual(names(compareAlbum(entry, found, [file("1.flac"), file("2.flac")])), [["1.flac", "2.flac"], [], []]);
  assert.deepEqual(names(compareAlbum(entry, found, [file("1.flac")])), [["1.flac"], ["2.flac"], []]);
  assert.deepEqual(names(compareAlbum(entry, found, [file("1.flac", 11)])), [[], ["2.flac"], ["1.flac"]]);
});

test("an album in another letter case is found, and its choice shapes the plan", async () => {
  const api = deck([{ folder: "COAST", cover: "1" }, { folder: "coast (2)" }], [file("1.flac")]);
  const asked = [];
  const answer = (choice) => async (match) => {
    asked.push([match.folder, match.copy]);
    return choice;
  };
  assert.deepEqual((await resolveDuplicates(api, [entry], answer("missing")))[0].files, [file("2.flac")]);
  assert.equal((await resolveDuplicates(api, [entry], answer("copy")))[0].folder, "COAST (3)");
  assert.deepEqual(await resolveDuplicates(api, [entry], answer("skip")), []);
  assert.equal(await resolveDuplicates(api, [entry], answer(null)), null);
  assert.deepEqual(asked[0], ["COAST", "COAST (3)"]);
});

test("a new album or an unreadable deck uploads as planned, without more requests", async () => {
  const fail = async () => {
    throw new Error("no");
  };
  const never = async () => assert.fail("not asked");
  assert.deepEqual(await resolveDuplicates({ albums: async () => [], files: never }, [entry], never), [entry]);
  assert.deepEqual(await resolveDuplicates({ albums: fail }, [entry], never), [entry]);
  assert.deepEqual(await resolveDuplicates({ albums: async () => [{ folder: "Coast" }], files: fail }, [entry], never), [entry]);
});

test("a long name keeps its number", () => {
  const copy = copyName("a".repeat(200), []);
  assert.equal(copy.length, 200);
  assert.ok(copy.endsWith(" (2)"));
});

test("a 409 counts as already on the deck, not as a failure", async () => {
  const api = { ...deck([], []), upload: async () => {
    throw Object.assign(new Error("exists"), { status: 409 });
  } };
  const result = await sendPlan(api, [{ folder: "Coast", files: [file("1.flac")], cover: null }]);
  assert.deepEqual(result, { sent: 0, skipped: 1, failed: [], present: ["1.flac: already on the deck"] });
});
