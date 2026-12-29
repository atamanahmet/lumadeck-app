import assert from "node:assert/strict";
import { test } from "node:test";
import { createFonts, familyOf, maxBytes } from "../src/state/fonts.js";

/**
 * Stand-ins for IndexedDB, localStorage and FontFace. A file that starts with
 * "font" loads.
 */
function device() {
  const files = new Map();
  const saved = new Map();
  const used = {};
  const loaded = new Set();
  const store = {
    all: async () => [...files.values()],
    put: async (font) => files.set(font.id, font),
    remove: async (id) => files.delete(id),
  };
  const open = () => createFonts({
    store,
    use: (role, family) => {
      used[role] = family;
    },
    loadFace: async (family, data) => {
      if (!new TextDecoder().decode(data).startsWith("font")) {
        throw new Error("decode failed");
      }
      loaded.add(family);
      return () => loaded.delete(family);
    },
    openStorage: () => ({ getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) }),
  });
  return { files, used, loaded, store, open };
}

const file = (name, text = "font data") => {
  const bytes = new TextEncoder().encode(text);
  return { name, size: bytes.length, arrayBuffer: async () => bytes.buffer };
};

test("an uploaded font is saved, chosen, and used again after a reload", async () => {
  const deck = device();
  const fonts = deck.open();
  await fonts.add(file("Wide Latin.TTF"));
  const [{ id, name }] = fonts.list();
  assert.equal(name, "Wide Latin");
  fonts.choose("heading", id);
  assert.equal(deck.used.heading, familyOf(id));
  assert.equal(deck.used.body, null);

  deck.used.heading = undefined;
  const again = deck.open();
  await again.load();
  assert.deepEqual(again.list(), [{ id, name }]);
  assert.equal(deck.used.heading, familyOf(id));
  again.reset();
  assert.equal(deck.used.heading, null);
});

test("one font can be used for headings and text at once", async () => {
  const deck = device();
  const fonts = deck.open();
  await fonts.add(file("Wide.ttf"));
  const [{ id }] = fonts.list();
  fonts.chooseBoth(id);
  assert.deepEqual([deck.used.heading, deck.used.body], [familyOf(id), familyOf(id)]);
  fonts.chooseBoth("");
  assert.deepEqual([deck.used.heading, deck.used.body], [null, null]);
});

test("deleting a font in use goes back to the system font", async () => {
  const deck = device();
  const fonts = deck.open();
  await fonts.add(file("a.woff2"));
  await fonts.add(file("b.otf"));
  const [first, second] = fonts.list();
  fonts.choose("heading", first.id);
  fonts.choose("body", second.id);
  await fonts.remove(first.id);
  assert.deepEqual(fonts.list(), [second]);
  assert.deepEqual([fonts.chosen().heading, fonts.chosen().body], ["", second.id]);
  assert.equal(deck.used.heading, null);
  assert.equal(deck.files.size, 1);
  assert.deepEqual([...deck.loaded], [familyOf(second.id)]);
});

test("a broken, too big or wrong file says why and changes nothing", async () => {
  const deck = device();
  const fonts = deck.open();
  await fonts.add(file("good.woff"));
  const [good] = fonts.list();
  fonts.choose("body", good.id);
  await assert.rejects(fonts.add(file("broken.ttf", "not one")), /broken or not a font/);
  await assert.rejects(fonts.add({ name: "big.ttf", size: maxBytes + 1 }), /over 20 MB/);
  await assert.rejects(fonts.add(file("notes.txt")), /not a font file/);
  assert.deepEqual(fonts.list(), [good]);
  assert.equal(deck.used.body, familyOf(good.id));
  assert.equal(deck.files.size, 1);
});

test("a font the browser cannot save is not listed", async () => {
  const deck = device();
  deck.store.put = async () => {
    throw new Error("quota");
  };
  const fonts = deck.open();
  await assert.rejects(fonts.add(file("a.ttf")), /could not save/);
  assert.deepEqual(fonts.list(), []);
  assert.equal(deck.loaded.size, 0);
});
