import assert from "node:assert/strict";
import { test } from "node:test";
import { pickFiles, pickFolder } from "../src/state/file-picker.js";

const file = (name) => ({ kind: "file", name, getFile: async () => ({ name }) });
const folder = (name, ...entries) => ({ kind: "directory", name, values: async function* () { yield* entries; } });

test("a picked folder gives every file with its path, and both pickers share one memory", async () => {
  const asked = [];
  const scope = {
    showDirectoryPicker: async (options) => {
      asked.push(options.id);
      return folder("Music", folder("Coast", file("2.flac"), file("1.flac")), file("cover.jpg"));
    },
    showOpenFilePicker: async (options) => {
      asked.push(options.id);
      return [file("a.flac")];
    },
  };
  const paths = (await pickFolder(scope)).map((each) => each.webkitRelativePath);
  assert.deepEqual(paths, ["Music/Coast/1.flac", "Music/Coast/2.flac", "Music/cover.jpg"]);
  assert.deepEqual((await pickFiles(scope)).map((each) => each.name), ["a.flac"]);
  assert.equal(asked[0], asked[1]);
});

test("closing a picker picks nothing, other failures are thrown", async () => {
  const failing = (name) => ({ showDirectoryPicker: async () => { throw Object.assign(new Error(name), { name }); } });
  assert.equal(await pickFolder(failing("AbortError")), null);
  await assert.rejects(pickFolder(failing("SecurityError")));
});
