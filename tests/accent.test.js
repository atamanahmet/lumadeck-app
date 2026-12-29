import assert from "node:assert/strict";
import { test } from "node:test";
import { coverColor, pickAccent } from "../src/state/accent.js";
import { contrast, mix, readable } from "../src/state/color.js";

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

test("the cover color takes the strength of the theme accent and stays readable on the playing row", () => {
  const card = [252, 250, 245];
  const accent = [150, 78, 0];
  for (const found of [[250, 230, 80], [30, 200, 60], [40, 40, 220]]) {
    const color = coverColor(found, accent, card, [36, 33, 28], 0.1);
    assert.ok(contrast(color, mix(color, card, 0.1)) >= 4.5, String(found));
  }
});
