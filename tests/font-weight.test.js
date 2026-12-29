import assert from "node:assert/strict";
import { test } from "node:test";
import { isVariable } from "../src/state/fonts.js";

/**
 * A table list with the given names, as a TTF or WOFF file starts.
 */
function fontFile(kind, tables) {
  const woff = kind === "wOFF";
  const [first, size] = woff ? [44, 20] : [12, 16];
  const bytes = new Uint8Array(first + tables.length * size);
  bytes.set(woff ? new TextEncoder().encode(kind) : [0, 1, 0, 0]);
  new DataView(bytes.buffer).setUint16(woff ? 12 : 4, tables.length);
  tables.forEach((table, index) => bytes.set(new TextEncoder().encode(table), first + index * size));
  return bytes.buffer;
}

/**
 * A WOFF2 header and table list: one byte of flags and a length per table.
 */
function woff2(numbers) {
  const bytes = new Uint8Array(48 + numbers.length * 2);
  bytes.set(new TextEncoder().encode("wOF2"));
  new DataView(bytes.buffer).setUint16(12, numbers.length);
  numbers.forEach((number, index) => bytes.set([number, 1], 48 + index * 2));
  return bytes.buffer;
}

test("only a font with a range of weights is taken as variable", () => {
  for (const kind of ["ttf", "wOFF"]) {
    assert.equal(isVariable(fontFile(kind, ["cmap", "fvar"])), true, kind);
    assert.equal(isVariable(fontFile(kind, ["cmap", "head"])), false, kind);
  }
  assert.equal(isVariable(woff2([0, 47])), true);
  assert.equal(isVariable(woff2([0, 1])), false);
  assert.equal(isVariable(new ArrayBuffer(2)), false);
});
