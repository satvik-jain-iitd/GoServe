import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { fakeAdviser, type Adviser } from "./adviser";
import { PROMISE_PARAMS, type PromiseChose } from "./promise.params";
import type { PromiseP80Seen } from "./promiseP80Seen";
import { promiseWithShadow } from "./promiseShadow";

const seen: PromiseP80Seen = { now: "2026-12-11T07:50:00.000Z", kitchenId: "k1", hourIst: 13, pastMin: Array.from({ length: 20 }, (_, i) => 21 + i) };
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clock = () => Date.now();

async function run(adviser: Adviser<PromiseP80Seen, PromiseChose> | undefined, tickMs: number) {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const p = promiseWithShadow(seen, PROMISE_PARAMS, clock, sleep, adviser);
    await Promise.resolve();
    mock.timers.tick(tickMs);
    return await p;
  } finally {
    mock.timers.reset();
  }
}

test("the fixed rule decides and the p80 only watches", async () => {
  const r = await run(undefined, 0);
  assert.equal(r.chose.promisedMin, 45);
  assert.equal(r.ruleVersion, "promise_fixed@1");
  assert.equal(r.shadow.adviser, "promise_p80");
  assert.equal(r.shadow.chose.promisedMin, 40);
  assert.equal(r.shadow.chose.status, "ok");
});

test("a broken adviser leaves the promise alone", async () => {
  const bad = fakeAdviser<PromiseChose>({ name: "x", version: "1", answer: null, fail: true }) as Adviser<PromiseP80Seen, PromiseChose>;
  const r = await run(bad, 0);
  assert.equal(r.chose.promisedMin, 45);
  assert.deepEqual(r.shadow.chose, { status: "error" });
});

test("a slow adviser leaves the promise alone", async () => {
  const slow = fakeAdviser<PromiseChose>({ name: "x", version: "1", answer: { promisedMin: 30, promisedAt: seen.now }, waitMs: 60, sleep }) as Adviser<PromiseP80Seen, PromiseChose>;
  const r = await run(slow, 50);
  assert.equal(r.chose.promisedMin, 45);
  assert.equal(r.shadow.chose.status, "timeout");
  assert.equal("promisedMin" in r.shadow.chose, false);
});

test("an answer outside floor and cap is a bad reply", async () => {
  const wild = fakeAdviser<PromiseChose>({ name: "x", version: "1", answer: { promisedMin: 90, promisedAt: seen.now } }) as Adviser<PromiseP80Seen, PromiseChose>;
  const r = await run(wild, 0);
  assert.equal(r.chose.promisedMin, 45);
  assert.deepEqual(r.shadow.chose, { status: "bad_reply" });
});
