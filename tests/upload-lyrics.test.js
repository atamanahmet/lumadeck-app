import assert from "node:assert/strict";
import { test } from "node:test";
import { lyricsToReplace, matchDeck } from "../src/state/upload-lyrics.js";
import { planAlbum, planFolders, planTree, sendPlan } from "../src/state/upload-plan.js";
import { splitAllowed } from "../src/state/upload-types.js";

const picked = (path, tags = {}) => ({ file: { name: path.split("/").pop(), size: 1, webkitRelativePath: path.includes("/") ? path : "" }, tags });
const names = ({ plan }) => plan.map((entry) => [entry.folder, entry.files.map((file) => file.name)]);

test("lyrics pass any upload list", () => {
  assert.equal(splitAllowed([picked("a.LRC").file], ["flac"]).refused.length, 0);
});

test("lyrics go to the album folder of their song", () => {
  const items = [picked("1.flac", { album: "Coast" }), picked("2.flac", { album: "Bare" }), picked("2.lrc"), picked("x.lrc")];
  const result = planFolders(items);
  assert.deepEqual(names(result), [["Coast", ["1.flac"]], ["Bare", ["2.flac", "2.lrc"]]]);
  assert.deepEqual(result.loose.map((file) => file.name), ["x.lrc"]);
});

test("in a folder, lyrics take the song beside them, and make no folder of their own", () => {
  const apart = planTree([picked("M/A/01.flac"), picked("M/B/01.flac"), picked("M/B/01.lrc")]);
  assert.deepEqual(names(apart), [["A", ["01.flac"]], ["B", ["01.flac", "01.lrc"]]]);
  const alone = planTree([picked("Coast/1.lrc")]);
  assert.deepEqual([names(alone), alone.loose.length], [[], 1]);
});

test("the ending is uploaded in lowercase, and a file on the deck is skipped", async () => {
  const sent = [];
  const api = {
    albums: async () => [{ folder: "Coast" }],
    files: async () => [{ name: "2.lrc", size: 1 }],
    upload: async (folder, name) => sent.push(name),
  };
  const result = await sendPlan(api, [{ folder: "Coast", files: [picked("1.LRC").file, picked("2.LRC").file], cover: null }]);
  assert.deepEqual(sent, ["1.lrc"]);
  assert.equal(result.skipped, 1);
  assert.deepEqual(result.failed, []);
});

test("loose lyrics go to the one deck folder of their song", () => {
  const songs = [{ path: "Coast/1.flac" }, { path: "Coast/2.flac" }, { path: "Bare/2.flac" }, { path: "a/b/3.flac" }, { path: "4.flac" }];
  const found = matchDeck(["1.lrc", "2.lrc", "3.lrc", "4.lrc", "5.lrc"].map((name) => ({ name })), songs);
  assert.deepEqual(found.entries.map(({ folder, files }) => [folder, files[0].name]), [["Coast", "1.lrc"], ["", "4.lrc"]]);
  assert.deepEqual([found.many, found.unreachable, found.none].map(([file]) => file.name), ["2.lrc", "3.lrc", "5.lrc"]);
});

test("changed lyrics are replaced only when chosen", async () => {
  const sent = [];
  const api = {
    albums: async () => [{ folder: "Coast" }],
    files: async () => [{ name: "1.lrc", size: 9 }],
    upload: async (folder, name, file, move, wait, replace) => sent.push([name, replace]),
  };
  const plan = [{ folder: "Coast", files: [{ name: "1.lrc", size: 1 }], cover: null, deck: true }];
  const changed = await lyricsToReplace(api, plan);
  const kept = await sendPlan(api, plan);
  await sendPlan(api, plan, undefined, new Set(changed));
  assert.deepEqual([kept.skipped, kept.failed.length, sent], [1, 0, [["1.lrc", true]]]);
});

test("files added to an album stay in its folder, and never bring a cover", () => {
  const items = ["n/new.flac", "n/new.lrc", "n/old.lrc", "n/lost.lrc", "n/cover.jpg"].map((path) => picked(path, { album: "Else" }));
  const result = planAlbum(items, "Coast", [{ name: "old.flac", size: 1 }]);
  assert.deepEqual(names(result), [["Coast", ["new.flac", "new.lrc", "old.lrc"]]]);
  assert.equal(result.plan[0].deck, true);
  assert.deepEqual([result.unused, result.loose].map((list) => list.map((file) => file.name)), [["cover.jpg"], ["lost.lrc"]]);
});
