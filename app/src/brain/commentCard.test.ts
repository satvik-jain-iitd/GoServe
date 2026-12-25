import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserCardCheck } from "./adviserCard";
import { COMMENT_SORTER_CARD } from "./commentCard";

test("the card passes F4's check", () => {
  assert.deepEqual(adviserCardCheck(COMMENT_SORTER_CARD), { ok: true });
  assert.ok(Object.isFrozen(COMMENT_SORTER_CARD));
});

test("the five numbers", () => {
  const c = COMMENT_SORTER_CARD;
  assert.deepEqual([c.max_latency_ms, c.min_quality_score, c.wrongMax, c.cost_cap_per_call], [800, 0.8, 0.05, 0]);
  assert.equal(c.expected_output_format, "{ foodTags: string[], riderTags: string[], confidence?: number }");
  assert.ok(c.deterministic_fallback.includes("sortComment") && c.deterministic_fallback.includes("A5-S06"));
});

test("a card with no time limit is refused", () => {
  const { max_latency_ms, ...rest } = COMMENT_SORTER_CARD;
  void max_latency_ms;
  assert.deepEqual(adviserCardCheck(rest), { ok: false, why: "missing: max_latency_ms" });
});

test("the version", () => {
  assert.equal(COMMENT_SORTER_CARD.version, "comment_card@1");
});
