import assert from "node:assert/strict";
import { test } from "node:test";
import { createBooklet, newPageNames, pageAreas } from "../src/state/booklet.js";
import { unzoomed, zoomAt } from "../src/state/zoom.js";

const file = (name) => ({ name, size: 1 });

function setup(names) {
  const sent = [];
  const erased = [];
  const booklet = createBooklet({
    files: async () => names.map(file),
    upload: async (folder, name, page) => sent.push([name, page]),
    erase: async (paths) => erased.push(...paths),
    read: async (folder, name) => name,
    measure: async (scan) => scan,
    cut: async (scan, area) => `${scan.name}@${area.x}`,
  });
  return { booklet, sent, erased };
}

test("pages are read in the order of their numbers, other pictures are left alone", async () => {
  const { booklet, erased } = setup(["booklet-10.jpg", "cover.jpg", "booklet-02.jpg"]);
  assert.deepEqual(await booklet.load("A"), ["booklet-02.jpg", "booklet-10.jpg"]);
  await booklet.remove("A");
  assert.deepEqual(erased, ["A/booklet-02.jpg", "A/booklet-10.jpg"]);
});

test("new pages follow the last one and keep the sorted order", async () => {
  const { booklet, sent } = setup(["booklet-03.jpg"]);
  await booklet.add("A", ["second", "first"]);
  assert.deepEqual(sent, [["booklet-04.jpg", "second"], ["booklet-05.jpg", "first"]]);
  assert.deepEqual(newPageNames([], 1), ["booklet-01.jpg"]);
});

test("a scan of two pages is cut in the middle", async () => {
  assert.equal(pageAreas({ width: 1000, height: 1000 }).length, 1);
  const { booklet } = setup([]);
  assert.deepEqual(await booklet.prepare([{ name: "wide", width: 2001, height: 1000 }]), ["wide@0", "wide@1000"]);
});

test("zoom stays between 1 and 4 and keeps the point under the pointer", () => {
  const point = { x: 100, y: -50 };
  const near = zoomAt(unzoomed, 2, point);
  assert.deepEqual(near, { scale: 2, x: -100, y: 50 });
  assert.equal(zoomAt(near, 10).scale, 4);
  assert.deepEqual(zoomAt(near, 0.1), unzoomed);
});
