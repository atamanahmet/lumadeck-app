import assert from "node:assert/strict";
import { test } from "node:test";
import { createServices } from "../src/state/services.js";

const live = (up_s, cpu_s) => ({ name: "player", state: "live", up_s, cpu_s, rss_bytes: 9437184, restarts: 0 });
const settle = () => new Promise((resolve) => setImmediate(resolve));

function setup() {
  const pending = [];
  let next = null;
  const api = { services: () => new Promise((resolve, reject) => pending.push({ resolve, reject })) };
  const services = createServices(api, () => {}, (run) => (next = run));
  const reply = async (at_s, ...list) => {
    pending.shift().resolve({ at_s, services: list });
    await settle();
  };
  const fail = async () => {
    pending.shift().reject(new Error("lost"));
    await settle();
  };
  return { services, pending, reply, fail, tick: () => next() };
}

test("CPU needs two replies of the same run", async () => {
  const { services, reply, tick } = setup();
  const cpu = () => services.view().rows[0].cpu;
  services.watch(true);
  await reply(100, live(18720, 10));
  assert.deepEqual(services.view().rows[0], { name: "player", title: "Player", status: "live", state: "Live", up: "5 h 12 m",
    cpu: "\u2013", ram: "9.4 MB", restarts: "0", toggle: "stop", canRestart: true, pending: false });
  tick();
  await reply(105, live(18725, 10.5));
  assert.equal(cpu(), "10.0 %");
  tick();
  await reply(110, live(2, 0.1));
  assert.equal(cpu(), "\u2013");
});

test("the total sums the live services only", async () => {
  const { services, reply, tick } = setup();
  const both = (cpu_s) => [live(10, cpu_s), { ...live(10, cpu_s), name: "mpv" }, { name: "screen", state: "dropped", restarts: 1 }];
  services.watch(true);
  await reply(100, ...both(1));
  assert.deepEqual(services.view().total, { cpu: "\u2013", ram: "18.9 MB" });
  tick();
  await reply(105, ...both(1.5));
  assert.deepEqual(services.view().total, { cpu: "20.0 %", ram: "18.9 MB" });
});

test("one request at a time, and old values are marked after a failure", async () => {
  const { services, pending, reply, fail, tick } = setup();
  services.watch(true);
  services.watch(false);
  services.watch(true);
  assert.equal(pending.length, 1);
  await reply(1, { name: "screen", state: "missing", restarts: 2 });
  assert.equal(services.view().rows[0].canRestart, false);
  tick();
  await fail();
  assert.equal(services.view().old, true);
  assert.equal(services.view().rows.length, 1);
  tick();
  assert.equal(pending.length, 1);
});

test("a stopped watch drops the reply in flight and asks no more", async () => {
  const { services, pending, reply } = setup();
  services.watch(true);
  services.watch(false);
  await reply(1, live(1, 1));
  assert.equal(services.view().rows, null);
  assert.equal(pending.length, 0);
});

test("only a gateway restart may lose the connection", async () => {
  const lost = createServices({ command: async () => { throw new TypeError("network"); } }, () => {});
  await lost.command("gateway", "restart");
  await assert.rejects(lost.command("player", "stop"));
  const refused = createServices({ command: async () => { throw Object.assign(new Error("no"), { status: 502 }); } }, () => {});
  await assert.rejects(refused.command("gateway", "restart"));
});

test("the button follows the state, and the gateway is never stopped", async () => {
  const { services, reply } = setup();
  services.watch(true);
  await reply(1, live(1, 1), { name: "screen", state: "dropped", restarts: 0 }, { ...live(1, 1), name: "gateway" });
  assert.deepEqual(services.view().rows.map(({ toggle, canRestart }) => [toggle, canRestart]),
    [["stop", true], ["start", false], [null, true]]);
});

test("a command locks its row, then the status is asked right away, after the one in flight", async () => {
  const waits = [];
  const replies = [];
  let done;
  const services = createServices({
    services: () => new Promise((resolve) => replies.push(resolve)),
    command: () => new Promise((resolve) => (done = resolve)),
  }, () => {}, (run, ms) => waits.push(ms));
  services.watch(true);
  replies.shift()({ at_s: 1, services: [live(1, 1)] });
  await settle();
  const sent = services.command("player", "stop");
  assert.equal(services.view().rows[0].pending, true);
  done();
  await sent;
  assert.deepEqual([services.view().rows[0].pending, replies.length], [false, 1]);
  const second = services.command("player", "start");
  done();
  await second;
  assert.equal(replies.length, 1);
  replies.shift()({ at_s: 2, services: [live(2, 1)] });
  await settle();
  assert.equal(waits.at(-1), 0);
});
