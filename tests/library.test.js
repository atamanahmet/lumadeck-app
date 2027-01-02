import assert from "node:assert/strict";
import { test } from "node:test";
import { createCatalog } from "../src/state/catalog.js";
import { albumsOf, mainArtist, placeOf, queueFrom, shown, songsUnder, startQueue } from "../src/state/library.js";
import { describePlayback, describePlayer } from "../src/state/player.js";
import { flacTags } from "../src/state/tags.js";
import { canPickFolders } from "../src/state/platform.js";
import { folderName, mergePlan, planFolders, planTree, sendPlan } from "../src/state/upload-plan.js";

const song = (path, more = {}) => ({ path, title: path.split("/").pop(), artist: "A", album: null, genres: [], year: null, number: null, length_ms: null, plays: 0, added: 1, ...more });

test("folders become albums, named by the shared tag unless one is chosen", () => {
  const songs = [song("Root.flac"), song("x/2", { number: 2, album: "Tag" }), song("x/1", { number: 1, album: "Tag", artist: "B" })];
  const [root, x] = albumsOf(songs, "tag");
  assert.equal(root.title, "No folder");
  assert.deepEqual([x.title, x.artist, x.songs.map((each) => each.number)], ["Tag", "Various artists", [1, 2]]);
  assert.equal(albumsOf(songs, "folder")[1].title, "x");
  assert.equal(albumsOf(songs, "tag", { x: "folder" })[1].title, "x");
  assert.equal(songsUnder([song("a/1"), song("a/b/2"), song("ab/3")], "a"), 2);
});

test("one odd song keeps the album title, year and artist", () => {
  const own = (path, more) => song(path, { album: "Tag", year: 1999, ...more });
  const songs = [own("x/1"), own("x/2", { artist: "A feat. C" }), own("x/3"), song("x/new", { artist: "Z", year: 2024 })];
  const [x] = albumsOf(songs, "tag");
  assert.deepEqual([x.title, x.year, x.artist], ["Tag", 1999, "A"]);
  const [untagged] = albumsOf([...songs.slice(0, 3), song("x/bare", { artist: null })], "tag");
  assert.deepEqual([untagged.title, untagged.year, untagged.artist], ["Tag", 1999, "A"]);
});

test("without a majority the title is the folder and the artist various", () => {
  const [x] = albumsOf([song("x/1", { album: "Tag", year: 1999 }), song("x/2", { artist: "B" })], "tag");
  assert.deepEqual([x.title, x.year, x.artist], ["x", null, "Various artists"]);
});

test("sorting puts missing years last, and filters by search and genre", () => {
  const songs = [song("none"), song("old", { year: 1990 }), song("new", { year: 2001, genres: ["Jazz"] })];
  assert.deepEqual(shown(songs, { sort: "year" }).map((each) => each.title), ["new", "old", "none"]);
  assert.deepEqual(shown(songs, { genre: "Jazz", search: "NE" }).map((each) => each.title), ["new"]);
});

test("sorting by album keeps track order, and songs without an album come last", () => {
  const track = (path, album, number) => ({ path, title: path, album, number, genres: [] });
  const songs = [track("z/loose", null, 1), track("b/two", "Beta", 2), track("a/x", "Alpha", 1), track("b/one", "Beta", 1)];
  assert.deepEqual(shown(songs, { sort: "album" }).map((each) => each.path), ["a/x", "b/one", "b/two", "z/loose"]);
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
  const { plan } = planFolders([
    item("1.flac", { album: "Coast", artist: "A" }), item("2.flac", { album: "Coast", artist: "B" }),
    item("3.flac", { album: "Own", artist: "A", albumartist: "Trio" }), item("4.flac", { album: "Bare" }),
    item("5.flac", { title: "Loose" }), item("field.mp3"), item(".hidden"),
  ]);
  assert.deepEqual(plan.map((entry) => entry.folder), ["Various artists - Coast", "Trio - Own", "Bare", "Loose", "field"]);
  assert.equal(folderName("AC/DC"), "AC-DC");
  assert.equal(folderName("..."), "Unknown");
});

const picked = (name, tags = {}) => ({ file: { name, size: 1, type: name.endsWith("png") ? "image/png" : "image/jpeg" }, name, tags });

test("folder and front images are covers, sent as cover.jpg or cover.png", async () => {
  for (const [name, sentAs] of [["Folder.JPG", "cover.jpg"], ["folder.png", "cover.png"], ["front.jpg", "cover.jpg"], ["front.png", "cover.png"]]) {
    const { plan, unused } = planFolders([picked("1.flac", { album: "Coast" }), picked(name)]);
    assert.deepEqual([plan.length, plan[0].cover.name, unused.length], [1, name, 0]);
    const sent = [];
    const api = { albums: async () => [], files: async () => [], upload: async (folder, file) => sent.push(file) };
    await sendPlan(api, plan);
    assert.deepEqual(sent, ["1.flac", sentAs]);
  }
});

test("a cover goes to the only album, even with loose files", () => {
  const { plan, unused } = planFolders([picked("loose.flac"), picked("1.flac", { album: "Coast" }), picked("front.jpg"), picked("cover.jpg")]);
  assert.deepEqual(plan.map((entry) => entry.cover?.name ?? null), [null, "cover.jpg"]);
  assert.deepEqual(unused.map((file) => file.name), ["front.jpg"]);
});

test("a cover with no known album is reported, not dropped", () => {
  const two = planFolders([picked("1.flac", { album: "Coast" }), picked("2.flac", { album: "Bare" }), picked("cover.jpg"), picked("cover.jpg")]);
  assert.deepEqual(two.plan.map((entry) => entry.cover), [null, null]);
  assert.equal(two.unused.length, 2);
  assert.equal(planFolders([picked("folder.jpg")]).unused.length, 1);
});

test("an upload reuses a folder, skips what is there and never replaces", async () => {
  const sent = [];
  const api = {
    albums: async () => [{ folder: "Trio - Own", cover: "v1" }],
    files: async () => [{ name: "same.flac", size: 1 }, { name: "other.flac", size: 1 }],
    upload: async (folder, name) => sent.push(`${folder}/${name}`),
  };
  const files = [{ name: "same.flac", size: 1 }, { name: "other.flac", size: 2 }, { name: "new.flac", size: 3 }];
  const result = await sendPlan(api, [{ folder: "trio - own", files, cover: { name: "c.png", type: "image/png" } }]);
  assert.deepEqual(sent, ["Trio - Own/new.flac"]);
  assert.deepEqual([result.sent, result.skipped, result.failed.length], [1, 1, 2]);
});

const inTree = (path, tags = {}) => ({ file: { name: path.split("/").pop(), size: 1, webkitRelativePath: path }, tags });
const summary = (entry) => [entry.folder, entry.files.map((file) => file.name), entry.cover?.webkitRelativePath ?? null];

test("a picked folder plans many albums, each with the cover beside it", () => {
  const { plan, unused, left } = planTree([
    inTree("Music/x/1.flac", { album: "Coast", artist: "A" }), inTree("Music/x/cover.jpg"),
    inTree("Music/Demos/a.mp3"), inTree("Music/Demos/b.flac"), inTree("Music/Demos/folder.png"), inTree("Music/Demos/front.jpg"),
    inTree("Music/Demos/notes.txt"), inTree("Music/cover.jpg"), inTree("Music/.hidden/c.flac"), inTree("Music/x/._1.flac"),
  ]);
  assert.deepEqual(plan.map(summary), [
    ["A - Coast", ["1.flac"], "Music/x/cover.jpg"],
    ["Demos", ["a.mp3", "b.flac"], "Music/Demos/folder.png"],
  ]);
  assert.deepEqual(unused.map((file) => file.webkitRelativePath), ["Music/cover.jpg", "Music/Demos/front.jpg"]);
  assert.deepEqual(left.map((file) => file.name), ["notes.txt"]);
});

test("directories of one name stay apart, and a shared directory gives no cover", () => {
  const apart = planTree([inTree("Top/Ada/Live/1.mp3"), inTree("Top/Bo/Live/1.mp3")]);
  assert.deepEqual(apart.plan.map((entry) => entry.folder), ["Top - Ada - Live", "Top - Bo - Live"]);
  const mixed = planTree([inTree("Top/1.flac", { album: "One" }), inTree("Top/2.flac", { album: "Two" }), inTree("Top/cover.jpg")]);
  assert.deepEqual([mixed.plan.map((entry) => entry.cover), mixed.unused.length], [[null, null], 1]);
  const merged = mergePlan(apart.plan, "All/Live");
  assert.deepEqual([merged.folder, merged.files.length, merged.cover], ["All-Live", 2, null]);
});

test("two files of one name in one album are reported, not skipped", async () => {
  const { plan } = planTree([inTree("A/CD1/01.flac", { album: "Two discs" }), inTree("A/CD2/01.flac", { album: "Two discs" })]);
  const sent = [];
  const api = { albums: async () => [], files: async () => [], upload: async (folder, name) => sent.push(name) };
  const result = await sendPlan(api, plan);
  assert.deepEqual([sent.length, result.skipped, result.failed.length], [1, 0, 1]);
});

test("folders can be picked on desktop, and on iPhone and iPad from 18.4", () => {
  const can = (userAgent, maxTouchPoints = 0) => canPickFolders({ userAgent, maxTouchPoints }, { webkitdirectory: false });
  assert.equal(can("Mozilla/5.0 (Windows NT 10.0) Chrome/140.0"), true);
  assert.equal(can("Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) Version/18.3", 5), false);
  assert.equal(can("Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Version/18.4", 5), true);
  assert.equal(can("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.0", 5), false);
  assert.equal(can("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0", 5), true);
  assert.equal(canPickFolders({ userAgent: "old", maxTouchPoints: 0 }, {}), false);
});

test("guests of one artist do not make an album various", () => {
  assert.equal(mainArtist(["Ann with The Band", "Ann", "ann & Bo", "Ann feat. Cy", null]), "Ann");
  assert.equal(mainArtist(["Ann", "Anna"]), "Various artists");
  assert.equal(mainArtist(["Ann", "Annand"]), "Various artists");
  assert.equal(mainArtist(["Ann", "Bo"]), "Various artists");
  assert.equal(mainArtist([null]), null);
});

test("the playing file is shown in the list it came from, else in its album", () => {
  const from = { tab: "songs", open: null, paths: ["a/1", "b/2"] };
  assert.deepEqual(placeOf("b/2", from), { tab: "songs", open: null });
  assert.deepEqual(placeOf("c/3", from), { tab: "albums", open: "c" });
  assert.deepEqual(placeOf("b/2", { ...from, tab: "albums" }), { tab: "albums", open: "b" });
});
