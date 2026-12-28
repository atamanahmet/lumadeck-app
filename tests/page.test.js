import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

test("no page file sits under a path the gateway keeps behind the login", () => {
  for (const path of ["api", "terminal"]) {
    assert.equal(existsSync(new URL(`../src/${path}`, import.meta.url)), false, path);
  }
});
