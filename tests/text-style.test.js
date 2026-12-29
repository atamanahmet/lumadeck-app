import assert from "node:assert/strict";
import { test } from "node:test";
import { createPreferences } from "../src/state/preferences.js";
import { textProperties } from "../src/state/text-style.js";

test("chosen size, weight and italic become the text properties, and are kept", () => {
  const saved = new Map();
  const storage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const first = createPreferences(() => storage);
  first.set("headingSize", 125);
  first.set("bodyStyle", "italic");
  const properties = Object.fromEntries(textProperties(createPreferences(() => storage).values()));
  assert.equal(properties["--scale-heading"], "1.25");
  assert.equal(properties["--scale-body"], "1");
  assert.equal(properties["--style-body"], "italic");
  assert.equal(properties["--weight-heading"], "700");
});
