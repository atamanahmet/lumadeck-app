import assert from "node:assert/strict";
import { test } from "node:test";
import { createUploadQueue } from "../src/state/upload-queue.js";

const refused = (status) => Object.assign(new Error("another upload is running"), { status });
const small = { size: 1000 };
const large = { size: 5 * 1024 * 1024 };
const settle = () => new Promise((resolve) => setImmediate(resolve));

function held() {
  const started = [];
  const open = new Map();
  const upload = createUploadQueue((album, name) => new Promise((resolve) => {
    started.push(name);
    open.set(name, resolve);
  }));
  const finish = async (name) => {
    open.get(name)();
    await settle();
  };
  return { upload, started, finish };
}

test("a small picture starts beside a song, songs go one at a time", async () => {
  const { upload, started, finish } = held();
  const waits = [];
  upload("a", "1.flac", large);
  upload("a", "2.flac", small);
  upload("a", "cover.jpg", small, null, (waiting) => waits.push(waiting));
  assert.deepEqual(started, ["1.flac", "cover.jpg"]);
  assert.deepEqual(waits, []);
  await finish("1.flac");
  assert.deepEqual(started, ["1.flac", "cover.jpg", "2.flac"]);
});

test("a large picture waits for the running song and goes before the next", async () => {
  const { upload, started, finish } = held();
  const waits = [];
  upload("a", "1.flac", large);
  upload("a", "2.flac", large);
  upload("a", "scan.png", large, null, (waiting) => waits.push(waiting));
  assert.deepEqual(started, ["1.flac"]);
  await finish("1.flac");
  assert.deepEqual(started, ["1.flac", "scan.png"]);
  assert.deepEqual(waits, [true, false]);
});

test("a busy gateway is asked again up to the limit, then the error is thrown", async () => {
  let tries = 0;
  const upload = createUploadQueue(async (album, name) => {
    tries += 1;
    if (name === "full.flac" || tries < 3) {
      throw refused(503);
    }
  }, { pause: async () => {}, retries: 2 });
  await upload("a", "late.flac", small);
  assert.equal(tries, 3);
  await assert.rejects(upload("a", "full.flac", small), { status: 503 });
  assert.equal(tries, 6);
});

test("another refusal is not tried again, and the next file is still sent", async () => {
  const sent = [];
  const upload = createUploadQueue(async (album, name) => {
    sent.push(name);
    if (name === "taken.flac") {
      throw refused(409);
    }
  });
  const first = upload("a", "taken.flac", small);
  const second = upload("a", "next.flac", small);
  await assert.rejects(first, { status: 409 });
  await second;
  assert.deepEqual(sent, ["taken.flac", "next.flac"]);
});
