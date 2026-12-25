// A2-S12: the five numbers of the reason sorter node.
import { test } from "node:test";
import assert from "node:assert/strict";
import { REASON_SORTER_CARD as C } from "./reasonCard";

test("the output and the wait", () => {
  assert.equal(C.expected_output_format, "one code from the actor's list or 'unknown', plus a confidence from 0 to 1");
  assert.equal(C.max_latency_ms, 2000);
  assert.match(C.deterministic_fallback, /sortReasonWords/);
  assert.match(C.deterministic_fallback, /A2-S07/);
});

test("the quality floor", () => {
  assert.deepEqual(C.min_quality_score, { allRight: 0.8, perScriptRight: 0.7, wrongMax: 0.05, beatRuleBy: 0.05 });
});

test("the cost cap", () => {
  assert.deepEqual(C.cost_cap_per_call, { rupees: 0.005, perDay: 200 });
});

test("no number is empty", () => {
  for (const k of ["expected_output_format", "max_latency_ms", "min_quality_score", "cost_cap_per_call", "deterministic_fallback"] as const) assert.ok(k in C, k);
  for (const s of [C.expected_output_format, C.deterministic_fallback]) assert.ok(s.trim().length > 0);
  for (const n of [C.max_latency_ms, ...Object.values(C.min_quality_score), ...Object.values(C.cost_cap_per_call)]) assert.ok(n > 0, String(n));
  assert.match(C.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
  assert.equal(Object.isFrozen(C), true);
});
