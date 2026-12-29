import assert from "node:assert/strict";
import { test } from "node:test";
import { sendPlan } from "../src/state/upload-plan.js";
import { createProgress, megabytesPerSecond, percent } from "../src/state/upload-progress.js";

const file = (name, size) => ({ name, size });
const plan = [{ folder: "A", files: [file("1", 1000000), file("2", 3000000)], cover: file("c.jpg", 1000000) }];

function clocked() {
  let at = 0;
  const progress = createProgress(plan, () => at);
  return { progress, pass: (milliseconds) => (at += milliseconds) };
}

test("percent is rounded down, capped, and full for nothing", () => {
  assert.deepEqual([percent(0, 10), percent(999, 1000), percent(11, 10), percent(0, 0)], [0, 99, 100, 100]);
});

test("file and total percent count bytes over all files and the cover", () => {
  const { progress } = clocked();
  progress.start(plan[0].files[0]);
  progress.move(500000);
  let view = progress.view();
  assert.deepEqual([view.index, view.count, view.filePercent, view.totalPercent], [1, 3, 50, 10]);
  progress.move(1000000);
  progress.end();
  assert.equal(progress.view().totalPercent, 20);
  progress.start(plan[0].files[1]);
  progress.move(1500000);
  view = progress.view();
  assert.deepEqual([view.name, view.filePercent, view.totalPercent], ["2", 50, 50]);
});

test("speed changes twice a second and is smoothed", () => {
  const { progress, pass } = clocked();
  progress.start(plan[0].files[1]);
  progress.move(500000);
  pass(400);
  assert.equal(progress.view().speed, null);
  pass(100);
  assert.equal(progress.view().speed, 1000000);
  progress.move(1500000);
  pass(500);
  assert.equal(Math.round(progress.view().speed), 1300000);
  assert.equal(megabytesPerSecond(1300000), "1.3 MB/s");
});

test("a skipped file counts for the total, not for the speed", () => {
  const { progress, pass } = clocked();
  progress.start(plan[0].files[0]);
  progress.end();
  pass(500);
  const view = progress.view();
  assert.deepEqual([view.totalPercent, view.speed], [20, 0]);
});

test("an upload ends at 100 percent, and a failure that stops it names the file", async () => {
  const api = {
    albums: async () => [],
    files: async () => [file("1", 1000000)],
    upload: async (folder, name, sent, onProgress) => onProgress(sent.size / 2),
  };
  const progress = createProgress(plan);
  const result = await sendPlan(api, plan, progress);
  assert.deepEqual([result.sent, result.skipped, progress.view().index, progress.view().totalPercent], [2, 1, 3, 100]);
  api.upload = async () => {
    throw new Error("lost");
  };
  await assert.rejects(sendPlan(api, plan), { message: "lost", file: "2" });
});
