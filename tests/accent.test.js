import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, pickAccent, readable } from "../src/state/accent.js";

const pixels = (...colors) => new Uint8ClampedArray(colors.flatMap((color) => [...color, 255]));

test("the accent is the strongest color, not the largest gray area", () => {
  const gray = [128, 128, 128];
  assert.deepEqual(pickAccent(pixels(gray, gray, gray, [200, 30, 30])), [200, 30, 30]);
  assert.equal(pickAccent(pixels(gray, [0, 0, 0], [255, 255, 255])), null);
});

test("a pale cover color is made readable on a light and a dark theme", () => {
  const light = [244, 245, 242];
  const dark = [21, 24, 28];
  assert.ok(contrast(readable([250, 230, 80], light, dark, 7), light) >= 7);
  assert.ok(contrast(readable([30, 40, 120], dark, light, 7), dark) >= 7);
});
