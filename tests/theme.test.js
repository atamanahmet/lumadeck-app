import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { contrast, hexToRgb, mix } from "../src/state/color.js";
import { problems } from "../src/state/legibility.js";
import { colorNames, createTheme, presets } from "../src/state/theme.js";

const source = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

/**
 * Runs boot.js on a fake page, as the browser does before the first paint.
 */
function open(saved = new Map(), systemDark = false) {
  const styles = new Map();
  const root = {
    dataset: {},
    classList: { add: () => {}, remove: () => {} },
    style: { setProperty: (name, value) => styles.set(name, value), removeProperty: (name) => styles.delete(name) },
  };
  const storage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const page = {
    document: { documentElement: root, querySelector: () => null },
    localStorage: storage,
    matchMedia: () => ({ matches: systemDark }),
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    setTimeout,
  };
  vm.runInNewContext(source("boot.js"), page);
  const theme = () => createTheme({ paint: page.paintTheme, openStorage: () => storage });
  return { root, styles, theme, saved, paint: page.paintTheme };
}

test("until the user chooses, the theme follows the system", () => {
  assert.deepEqual(open(new Map(), false).root.dataset, { preset: "cream", tone: "light" });
  assert.deepEqual(open(new Map(), true).root.dataset, { preset: "dark", tone: "dark" });
});

test("light and dark keep their own colors, and they are back before the app runs", () => {
  const first = open();
  const theme = first.theme();
  theme.setPreset("white");
  theme.setColor("accent", "#123456");
  theme.toggle();
  theme.setColor("background", "#000000");
  theme.setFromCover(true);

  const again = open(first.saved, false);
  assert.deepEqual(again.root.dataset, { preset: "dark", tone: "dark" });
  assert.deepEqual([...again.styles], [["--color-background", "#000000"]]);
  const loaded = again.theme();
  assert.equal(loaded.fromCover(), true);
  loaded.toggle();
  assert.equal(loaded.preset(), "white");
  assert.deepEqual([...again.styles], [["--color-accent", "#123456"]]);
  loaded.reset();
  assert.equal(again.styles.size, 0);
  assert.equal(loaded.preset(), "white");
});

test("a light background picked for the dark mode gets light depth", () => {
  const page = open(new Map(), true);
  page.theme().setColor("background", "#ffffff");
  assert.equal(page.root.dataset.tone, "light");
});

test("broken or refused storage keeps the page working", () => {
  assert.equal(open(new Map([["lumadeck-theme", "{"]])).root.dataset.preset, "cream");
  const blocked = createTheme({
    paint: open().paint,
    openStorage: () => {
      throw new Error("blocked");
    },
  });
  blocked.toggle();
  assert.equal(blocked.mode(), "dark");
});

test("a preset goes to its own mode, and reset brings its colors back", () => {
  const page = open();
  const theme = page.theme();
  theme.setPreset("nord");
  assert.deepEqual(page.root.dataset, { preset: "nord", tone: "dark" });
  theme.setColor("accent", "#123456");
  theme.reset();
  assert.deepEqual([theme.preset(), page.styles.size], ["nord", 0]);
  theme.toggle();
  assert.equal(theme.preset(), "cream");
  assert.equal(open(page.saved).root.dataset.tone, "light");
});

const sheet = source("theme/presets.css");
const colorsOf = (preset) => {
  const block = sheet.slice(sheet.indexOf(`[data-preset="${preset}"]`));
  const body = block.slice(0, block.indexOf("}"));
  return Object.fromEntries(colorNames.map((name) => [name, body.match(`--color-${name}: (#[0-9a-f]{6})`)[1]]));
};
const tintOf = (mode) => (mode === "dark" ? 0.16 : 0.1);

test("every preset is easy to read, muted text and playing row too", () => {
  for (const [preset, , , mode] of presets) {
    const colors = colorsOf(preset);
    assert.deepEqual(problems(colors, tintOf(mode)), [], preset);
    const card = hexToRgb(colors.card);
    const muted = mix(hexToRgb(colors.text), card, 0.74);
    assert.ok(contrast(muted, card) >= 4.5, preset);
    assert.ok(contrast(muted, hexToRgb(colors.background)) >= 4.5, preset);
  }
});

test("a hard to read color is named, and the offered one reads", () => {
  const colors = { ...colorsOf("cream"), text: "#d8d0c0" };
  const [found, ...others] = problems(colors, 0.1);
  assert.equal(found.name, "text");
  assert.equal(others.length, 0);
  assert.deepEqual(problems({ ...colors, text: found.suggestion }, 0.1), []);
});

test("a background that no lightness of a color can fix still offers black or white", () => {
  const [found] = problems({ ...colorsOf("cream"), card: "#000000" }, 0.1);
  assert.match(found.suggestion, /^#(000000|ffffff)$/);
});
