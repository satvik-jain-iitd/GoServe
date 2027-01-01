import { test } from "node:test";
import assert from "node:assert/strict";
import { finalPick } from "./finalPick";
import type { ShadowChose, ShadowSlot } from "./adviser";

type C = { riderId: string };
const slot = (chose: ShadowChose<C>): ShadowSlot<C> => ({ adviser: "fake-nearest", version: "1", chose, ms: 120 });
const allow = (c: Partial<C>) => c.riderId === "r1" || c.riderId === "r2";
const rule = { riderId: "r1" };
const fallback = (why: string) => ({ chose: { riderId: "r1" }, by: "rule", why });

test("in shadow the rule always decides", () => {
  assert.deepEqual(finalPick("shadow", rule, slot({ riderId: "r2", status: "ok" }), allow), fallback("rule_mode"));
  assert.deepEqual(finalPick("off", rule, slot({ riderId: "r2", status: "ok" }), allow), fallback("rule_mode"));
});

test("in decide a good answer is used and the rule's answer is kept", () => {
  assert.deepEqual(finalPick("decide", rule, slot({ riderId: "r2", confidence: 0.81, costUsd: 0.0001, status: "ok" }), allow), {
    chose: { riderId: "r2", by: "adviser", ruleChose: { riderId: "r1" } }, by: "adviser", why: "ok",
  });
});

test("low confidence falls back", () => {
  assert.deepEqual(finalPick("decide", rule, slot({ riderId: "r2", confidence: 0.55, status: "low_confidence" }), allow), fallback("low_confidence"));
});

test("a pick outside the allowed list falls back", () => {
  assert.deepEqual(finalPick("decide", rule, slot({ riderId: "r9", status: "ok" }), allow), fallback("not_allowed"));
});

test("no answer falls back with its status", () => {
  assert.deepEqual(finalPick("decide", rule, slot({ status: "timeout" }), allow), fallback("timeout"));
  assert.deepEqual(finalPick("decide", rule, undefined, allow), fallback("no_shadow"));
});
