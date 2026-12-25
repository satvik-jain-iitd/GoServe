import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAdviser, type Adviser } from "./adviser";
import { REASON_WORDS_PARAMS } from "./reasonWords.params";
import type { ReasonSeen } from "./reasonWords";
import { sortReasonShadow, type ReasonAdvice } from "./reasonShadow";
import { SHADOW_PARAMS } from "./seat.params";

const seen: ReasonSeen = { words: "Sorry, paneer khatam ho gaya hai", actor: "kitchen" };
/** A clock that moves 40 ms on each read after the first. */
const counter = () => { let t = -40; return () => (t += 40); };
const never = () => new Promise<void>(() => {});
const o = (answer: ReasonAdvice | null, fail = false) => ({
  adviser: fakeAdviser<ReasonAdvice>({ name: "fake", version: "1", answer, fail }) as Adviser<ReasonSeen, ReasonAdvice>,
  maxMs: SHADOW_PARAMS.maxMs, minConfidence: SHADOW_PARAMS.minConfidence, clock: counter(), sleep: never,
});

test("no adviser, rule only", async () => {
  const r = await sortReasonShadow(seen, REASON_WORDS_PARAMS);
  assert.equal(r.chose.code, "dish_finished");
  assert.equal("shadow" in r, false);
});

test("the adviser only watches", async () => {
  const r = await sortReasonShadow(seen, REASON_WORDS_PARAMS, o({ code: "too_busy" }));
  assert.equal(r.chose.code, "dish_finished");
  assert.equal(r.ruleVersion, "reason_words@1");
  assert.deepEqual(r.shadow, { adviser: "fake", version: "1", chose: { code: "too_busy", status: "ok" }, ms: 40 });
});

test("a failing adviser is counted, never thrown", async () => {
  const e = await sortReasonShadow(seen, REASON_WORDS_PARAMS, o({ code: "too_busy" }, true));
  assert.equal(e.chose.code, "dish_finished");
  assert.deepEqual(e.shadow?.chose, { status: "error" });
  const n = await sortReasonShadow(seen, REASON_WORDS_PARAMS, o(null));
  assert.equal(n.chose.code, "dish_finished");
  assert.deepEqual(n.shadow?.chose, { status: "no_answer" });
});

test("a code outside the list is not kept", async () => {
  const r = await sortReasonShadow(seen, REASON_WORDS_PARAMS, o({ code: "bad_mood" }));
  assert.equal(r.chose.code, "dish_finished");
  assert.deepEqual(r.shadow?.chose, { status: "bad_reply" });
});

test("unknown is a fair answer from the adviser", async () => {
  const r = await sortReasonShadow(seen, REASON_WORDS_PARAMS, o({ code: "unknown" }));
  assert.deepEqual(r.shadow?.chose, { code: "unknown", status: "ok" });
});
