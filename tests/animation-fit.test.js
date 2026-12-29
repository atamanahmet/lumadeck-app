import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareAnimation } from "../src/state/animation-fit.js";
import { shrinkGif } from "../src/state/shrink.js";
import { createEncoder } from "../src/vendor/gif-shrink/encode.js";
import { shrinkGif as shrinkBytes } from "../src/vendor/gif-shrink/shrink.js";

const MiB = 1024 * 1024;

/**
 * Bytes with a GIF header of this size, padded to length.
 */
function header(width, height, length = 100) {
  const bytes = new Uint8Array(length);
  bytes.set(new TextEncoder().encode("GIF89a"));
  new DataView(bytes.buffer).setUint16(6, width, true);
  new DataView(bytes.buffer).setUint16(8, height, true);
  return bytes;
}

const file = (bytes) => new File([bytes], "a.gif");
const prepare = (original, shrunk) => prepareAnimation(file(original), () => {}, async () => shrunk);
const fails = async () => {
  throw new Error("no memory");
};

test("a smaller result is uploaded, a larger one only when the original does not fit", async () => {
  const smaller = { bytes: header(240, 240, 50), width: 240, height: 240 };
  const larger = { bytes: header(240, 240, 200), width: 240, height: 240 };
  assert.equal((await prepare(header(400, 400), smaller)).length, 50);
  assert.equal((await prepare(header(400, 400), larger)).length, 100);
  assert.equal((await prepare(header(600, 600), larger)).length, 200);
});

test("when shrinking fails, the original goes up if the screen takes it", async () => {
  const original = header(480, 480, 4 * MiB);
  assert.equal((await prepareAnimation(file(original), () => {}, fails)).length, 4 * MiB);
  await assert.rejects(prepareAnimation(file(header(481, 100)), () => {}, fails), /481 x 100.*Shrinking failed: no memory/);
  await assert.rejects(prepareAnimation(file(header(100, 100, 4 * MiB + 1)), () => {}, fails), /4\.0 MiB.*Shrinking failed/);
});

test("a shrunk picture that is still too wide or too big is refused with the reason", async () => {
  await assert.rejects(prepare(header(4000, 500), { bytes: header(1920, 240, 50), width: 1920, height: 240 }), /1920 x 240/);
  await assert.rejects(prepare(header(600, 600, 6 * MiB), { bytes: header(240, 240, 5 * MiB), width: 240, height: 240 }), /5\.0 MiB/);
});

test("a file over the library limit is refused before it is read", async () => {
  const huge = { size: 64 * MiB + 1, arrayBuffer: () => assert.fail("read") };
  await assert.rejects(prepareAnimation(huge, () => {}), /limit is 64\.0 MiB/);
});

test("a real large GIF is shrunk, with progress shown", async () => {
  const encoder = createEncoder({ width: 600, height: 500, colors: new Uint32Array([0xff000000, 0xffffffff]), transparent: -1, loop: 0 });
  for (const color of [0, 1]) {
    encoder.add(new Uint8Array(600 * 500).fill(color), 10);
  }
  const shown = [];
  const bytes = await prepareAnimation(file(encoder.finish()), (text) => shown.push(text),
    async (input, onProgress) => shrinkBytes(input, { shortSide: 240, onProgress }));
  assert.equal(new DataView(bytes.buffer, bytes.byteOffset).getUint16(6, true), 288);
  assert.equal(shown.at(-1), "Shrinking, 100 percent");
});

test("a worker is ended after its file, also when it fails to start", async () => {
  const run = async (answer) => {
    const worker = { ended: false, terminate() { this.ended = true; }, postMessage: () => queueMicrotask(() => answer(worker)) };
    const result = await shrinkGif(new Uint8Array(1), () => {}, () => worker).catch((error) => error.message);
    assert.equal(worker.ended, true);
    return result;
  };
  assert.equal((await run((worker) => worker.onmessage({ data: { type: "done", width: 1 } }))).width, 1);
  assert.equal(await run((worker) => worker.onmessage({ data: { type: "error", message: "bad" } })), "bad");
  assert.equal(await run((worker) => worker.onerror({ message: "blocked" })), "blocked");
});
