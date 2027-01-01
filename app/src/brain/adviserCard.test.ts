// F4-S07: the five numbers. No seat without them (architecture-brief.md section 4).
import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserCardCheck, type AdviserCard } from "./adviserCard";

const card = (o: Partial<AdviserCard> = {}): Partial<AdviserCard> => ({
  adviser: "fake-nearest@1",
  expected_output_format: "{ riderId: string, confidence: number }",
  max_latency_ms: 1500,
  min_quality_score: 0.8,
  cost_cap_per_call: 0.001,
  deterministic_fallback: "the rule's pick",
  ...o,
});

test("a full card is accepted", () => {
  assert.deepEqual(adviserCardCheck(card()), { ok: true });
});

test("a missing field is named, and an empty text counts as missing", () => {
  const { deterministic_fallback: _, ...noFallback } = card();
  assert.deepEqual(adviserCardCheck(noFallback), { ok: false, why: "missing: deterministic_fallback" });
  assert.deepEqual(adviserCardCheck(card({ deterministic_fallback: "" })), { ok: false, why: "missing: deterministic_fallback" });
});

test("a time limit of 0 is refused", () => {
  assert.deepEqual(adviserCardCheck(card({ max_latency_ms: 0 })), { ok: false, why: "max_latency_ms must be above 0" });
});

test("a quality floor must be 0 to 1 and a cost cap 0 or more", () => {
  assert.deepEqual(adviserCardCheck(card({ min_quality_score: 1.2 })), { ok: false, why: "min_quality_score must be 0 to 1" });
  assert.deepEqual(adviserCardCheck(card({ cost_cap_per_call: -1 })), { ok: false, why: "cost_cap_per_call must be 0 or more" });
});

test("the first problem in the order of the type wins", () => {
  assert.deepEqual(adviserCardCheck({}), { ok: false, why: "missing: adviser" });
  assert.deepEqual(adviserCardCheck(card({ max_latency_ms: 0, cost_cap_per_call: -1 })), { ok: false, why: "max_latency_ms must be above 0" });
});
