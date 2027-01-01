import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { shadowOf } from "./shadow";
import { fakeAdviser, type Adviser } from "./adviser";
import { SHADOW_PARAMS } from "./seat.params";
import { DIARY_GUARD_PARAMS } from "./diaryGuard.params";

type C = { riderId: string; confidence?: number };
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const opts = (o: { valid?: (c: C) => boolean } = {}) => ({
  maxMs: SHADOW_PARAMS.maxMs, minConfidence: SHADOW_PARAMS.minConfidence, clock: () => Date.now(), sleep,
  valid: o.valid ?? ((c: C) => typeof c.riderId === "string"), personalKeys: DIARY_GUARD_PARAMS.refusedWords,
});
const seen = { orderId: "o1", riders: [{ id: "r1", free: true }] };
const adv = (answer: C | null, more: { waitMs?: number; fail?: boolean } = {}) =>
  fakeAdviser<C>({ name: "fake-nearest", version: "1", answer, sleep, ...more }) as Adviser<typeof seen, C>;

/** Runs shadowOf with fake time, moving the clock by `tickMs`. */
async function run<S>(s: S, a: Adviser<S, C>, tickMs: number, o = opts()) {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  try {
    const p = shadowOf(s, a, o);
    await Promise.resolve();
    mock.timers.tick(tickMs);
    return await p;
  } finally {
    mock.timers.reset();
  }
}

test("an answer in time goes into the shadow slot", async () => {
  const slot = await run(seen, adv({ riderId: "r2" }, { waitMs: 120 }), 120);
  assert.deepEqual(slot, { adviser: "fake-nearest", version: "1", chose: { riderId: "r2", status: "ok" }, ms: 120 });
});

test("a slow adviser is cut at the limit", async () => {
  const slot = await run(seen, adv({ riderId: "r2" }, { waitMs: 2000 }), 1500);
  assert.deepEqual(slot, { adviser: "fake-nearest", version: "1", chose: { status: "timeout" }, ms: 1500 });
});

test("a broken adviser never throws", async () => {
  const slot = await run(seen, adv({ riderId: "r2" }, { fail: true }), 0);
  assert.deepEqual(slot.chose, { status: "error" });
});

test("a null answer is no_answer", async () => {
  assert.deepEqual((await run(seen, adv(null), 0)).chose, { status: "no_answer" });
});

test("a low confidence answer is kept but marked", async () => {
  assert.deepEqual((await run(seen, adv({ riderId: "r2", confidence: 0.55 }), 0)).chose, { riderId: "r2", confidence: 0.55, status: "low_confidence" });
  assert.deepEqual((await run(seen, adv({ riderId: "r2", confidence: 0.7 }), 0)).chose, { riderId: "r2", confidence: 0.7, status: "ok" });
});

test("an answer the caller finds wrong in shape is bad_reply", async () => {
  assert.deepEqual((await run(seen, adv({ riderId: "r2" }), 0, opts({ valid: () => false }))).chose, { status: "bad_reply" });
});

test("a seen with a personal field is never sent", async () => {
  let calls = 0;
  const inner = adv({ riderId: "r2" });
  const counted = { ...inner, advise: (s: unknown) => { calls++; return inner.advise(s as typeof seen); } } as Adviser<unknown, C>;
  const slot = await run({ riders: [{ id: "r1", phone: "0000000000" }] }, counted, 0);
  assert.deepEqual(slot, { adviser: "fake-nearest", version: "1", chose: { status: "refused" }, ms: 0 });
  assert.equal(calls, 0);
});
