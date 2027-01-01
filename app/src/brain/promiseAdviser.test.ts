import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserCardCheck } from "./adviserCard";
import { PROMISE_PARAMS } from "./promise.params";
import { promiseP80 } from "./promiseP80";
import { PROMISE_P80_CARD, promiseP80Adviser } from "./promiseAdviser";
import type { PromiseP80Seen } from "./promiseP80Seen";

const seen = (n: number): PromiseP80Seen => ({ now: "2026-12-11T07:50:00.000Z", kitchenId: "k1", hourIst: 13, pastMin: Array.from({ length: n }, (_, i) => 21 + i) });

test("the card holds the five numbers and passes F4's check", () => {
  assert.equal(PROMISE_P80_CARD.adviser, "promise_p80@1");
  assert.equal(PROMISE_P80_CARD.expected_output_format, "a whole number of minutes from 25 to 60 in steps of 5, or null");
  assert.equal(PROMISE_P80_CARD.max_latency_ms, 50);
  assert.equal(PROMISE_P80_CARD.min_quality_score, 0.9);
  assert.equal(PROMISE_P80_CARD.cost_cap_per_call, 0);
  assert.equal(PROMISE_P80_CARD.deterministic_fallback, "promise_fixed@1");
  assert.deepEqual(adviserCardCheck(PROMISE_P80_CARD), { ok: true });
  assert.ok(Object.isFrozen(PROMISE_P80_CARD));
});

test("the quality bar is written in words", () => {
  assert.equal(PROMISE_P80_CARD.quality_bar,
    "on-time share 0.90 or more, not below the fixed rule's, and mean early minutes at least 5 lower than the fixed rule's, on 14 pilot days for that kitchen");
});

test("the adviser answers the p80 promise", async () => {
  const got = await promiseP80Adviser.advise(seen(20));
  assert.deepEqual(got, promiseP80(seen(20), PROMISE_PARAMS).chose);
  assert.equal(got?.promisedMin, 40);
});

test("thin history: the adviser has no view", async () => {
  assert.equal(await promiseP80Adviser.advise(seen(19)), null);
});

test("the adviser is promise_p80, version 1", () => {
  assert.equal(promiseP80Adviser.name, "promise_p80");
  assert.equal(promiseP80Adviser.version, "1");
  assert.equal(`${promiseP80Adviser.name}@${promiseP80Adviser.version}`, PROMISE_P80_CARD.adviser);
});
