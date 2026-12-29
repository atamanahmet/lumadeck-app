import assert from "node:assert/strict";
import { test } from "node:test";
import { createStorage, sizeText } from "../src/state/storage.js";

test("a size is shown in the chosen unit", () => {
  const units = ["KB", "MB", "GB", "TB"];
  assert.deepEqual(units.map((unit) => sizeText(31_900_000_000, unit)), ["31,900,000 KB", "31,900 MB", "31.9 GB", "0.032 TB"]);
});

test("free space is shown, and an older gateway is told to update", async () => {
  const storage = createStorage(async () => ({ free: 8e9, total: 32e9 }), () => {});
  await storage.load();
  assert.deepEqual(storage.view("GB"), { text: "8 GB free of 32 GB", used: 0.75 });

  const old = createStorage(async () => {
    throw Object.assign(new Error("404"), { status: 404 });
  }, () => {});
  await old.load();
  assert.match(old.view("GB").text, /needs an update/);
  assert.equal(old.view("GB").used, null);
});
