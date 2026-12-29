import assert from "node:assert/strict";
import { test } from "node:test";
import { createCatalog } from "../src/state/catalog.js";
import { albumsOf, queueFrom, shown, songsUnder, startQueue } from "../src/state/library.js";
import { describePlayback, describePlayer } from "../src/state/player.js";
import { flacTags } from "../src/state/tags.js";
import { folderName, planFolders, sendPlan } from "../src/state/upload-plan.js";

const song = (path, more = {}) => ({ path, title: path.split("/").pop(), artist: "A", album: null, genres: [], year: null, number: null, length_ms: null, plays: 0, added: 1, ...more });

test("folders become albums, named by the shared tag", () => {
  const songs = [song("Root.flac"), song("x/2", { number: 2, album: "Tag" }), song("x/1", { number: 1, album: "Tag", artist: "B" })];
  const [root, x] = albumsOf(songs, "tag");
  assert.equal(root.title, "No folder");
  assert.deepEqual([x.title, x.artist, x.songs.map((each) => each.number)], ["Tag", "Various artists", [1, 2]]);
  assert.equal(albumsOf(songs, "folder")[1].title, "x");
  assert.equal(songsUnder([song("a/1"), song("a/b/2"), song("ab/3")], "a"), 2);
});

test("sorting puts missing years last, and filters by search and genre", () => {
  const songs = [song("none"), song("old", { year: 1990 }), song("new", { year: 2001, genres: ["Jazz"] })];
  assert.deepEqual(shown(songs, { sort: "year" }).map((each) => each.title), ["new", "old", "none"]);
  assert.deepEqual(shown(songs, { genre: "Jazz", search: "NE" }).map((each) => each.title), ["new"]);
});

test("a tap plays on down the list, at most 500 songs", () => {
  const paths = Array.from({ length: 600 }, (_, index) => String(index));
  assert.equal(queueFrom(paths, "50", "list").length, 500);
  assert.equal(queueFrom(paths, "50", "list")[0], "50");
  assert.deepEqual(queueFrom(paths, "599", "list"), ["599"]);
  assert.deepEqual(queueFrom(paths, "3", "song"), ["3"]);
});

test("play starts the last song of this device, else the first shown one", () => {
  const songs = [song("a/1"), song("a/2"), song("b/1")];
  const start = (last, paths) => startQueue({ songs, paths, last, mode: "list" });
  assert.deepEqual(start("a/2", ["a/1", "a/2"]), ["a/2"]);
  assert.deepEqual(start("a/1", ["b/1"]), ["a/1", "a/2"]);
  assert.deepEqual(start("gone", ["b/1"]), ["b/1"]);
  assert.deepEqual(start("", []), []);
});

test("the CD view and the library view lock each other", () => {
  const state = { status: "paused", track: null, position_ms: 5, volume: 1, shuffle: false, drive: "ready", disc_id: "a", error: null, source: "files", path: "a/1" };
  const model = { up: true, state, disc: null };
  assert.equal(describePlayer(model).locked, true);
  assert.equal(describePlayback(model).locked, false);
  const cd = { up: true, state: { ...state, source: "cd", path: null }, disc: null };
  assert.equal(describePlayer(cd).locked, false);
  assert.equal(describePlayback(cd).locked, true);
});

test("songs are fetched again from the start when the library changes between pages", async () => {
  let asked = 0;
  const api = {
    songs: async (offset) => {
      asked += 1;
      return { songs: [song(`${asked}`)], total: 2, revision: asked === 1 ? "old" : "new", offset };
    },
    albums: async () => [],
    playlist: async () => ({ paths: [] }),
  };
  const catalog = createCatalog(api, () => {});
  await catalog.reload();
  assert.deepEqual(catalog.data().songs.map((each) => each.path), ["3", "4"]);
  await catalog.apply({ revision: "new", playlist_revision: "p", played: { path: "3", plays: 7 } });
  assert.equal(catalog.data().songs[0].plays, 7);
  assert.equal(asked, 4);
});

function flac(tags) {
  const text = new TextEncoder();
  const sized = (value) => {
    const bytes = text.encode(value);
    const out = new Uint8Array(4 + bytes.length);
    new DataView(out.buffer).setUint32(0, bytes.length, true);
    out.set(bytes, 4);
    return out;
  };
  const count = new Uint8Array(4);
  new DataView(count.buffer).setUint32(0, tags.length, true);
  const parts = [sized("vendor"), count, ...tags.map(sized)];
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  return new Blob([text.encode("fLaC"), new Uint8Array([0, 0, 0, 2, 9, 9]), new Uint8Array([0x84, 0, length >> 8, length & 255]), ...parts]);
}

test("FLAC tags are read, other files have none", async () => {
  assert.deepEqual(await flacTags(flac(["Album=Lights", "ARTIST=Trio", "ARTIST=Other", "DATE=1"])), { album: "Lights", artist: "Trio" });
  assert.deepEqual(await flacTags(new Blob(["ID3 not flac"])), {});
  assert.deepEqual(await flacTags(new Blob(["fLaC"])), {});
});

test("files are planned into folders by their tags", () => {
  const item = (name, tags = {}) => ({ file: { name }, name, tags });
  const plan = planFolders([
    item("1.flac", { album: "Coast", artist: "A" }), item("2.flac", { album: "Coast", artist: "B" }),
    item("3.flac", { album: "Own", artist: "A", albumartist: "Trio" }), item("4.flac", { album: "Bare" }),
    item("5.flac", { title: "Loose" }), item("field.mp3"), item(".hidden"),
  ]);
  assert.deepEqual(plan.map((entry) => entry.folder), ["Various artists - Coast", "Trio - Own", "Bare", "Loose", "field"]);
  assert.equal(folderName("AC/DC"), "AC-DC");
  assert.equal(folderName("..."), "Unknown");
});

test("an upload reuses a folder, skips what is there and never replaces", async () => {
  const sent = [];
  const api = {
    albums: async () => [{ folder: "Trio - Own", cover: "v1" }],
    files: async () => [{ name: "same.flac", size: 1 }, { name: "other.flac", size: 1 }],
    upload: async (folder, name) => sent.push(`${folder}/${name}`),
  };
  const files = [{ name: "same.flac", size: 1 }, { name: "other.flac", size: 2 }, { name: "new.flac", size: 3 }];
  const result = await sendPlan(api, [{ folder: "trio - own", files, cover: { name: "c.png", type: "image/png" } }], () => {});
  assert.deepEqual(sent, ["Trio - Own/new.flac"]);
  assert.deepEqual([result.sent, result.skipped, result.failed.length], [1, 1, 2]);
});
