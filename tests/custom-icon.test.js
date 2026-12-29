import assert from "node:assert/strict";
import { test } from "node:test";
import { readIcon } from "../src/state/custom-icon.js";

const svg = (text, type = "image/svg+xml") => new Blob([text], { type });

test("only a small picture the browser can read becomes the icon", async () => {
  const read = async () => {};
  assert.equal(await readIcon(svg("<svg/>"), read), "data:image/svg+xml;base64,PHN2Zy8+");
  await assert.rejects(readIcon(svg("x", "image/jpeg"), read), /SVG or PNG/);
  await assert.rejects(readIcon(svg("x".repeat(64 * 1024 + 1)), read), /64 KB/);
  await assert.rejects(readIcon(svg("x"), async () => { throw new Error("bad"); }), /cannot read/);
});
