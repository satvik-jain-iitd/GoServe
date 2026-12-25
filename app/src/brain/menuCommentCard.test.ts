import { test } from "node:test";
import assert from "node:assert/strict";
import { adviserCardCheck } from "./adviserCard";
import { MENU_COMMENT_CARD, menuCommentCardCheck } from "./menuCommentCard";

test("the shipped card passes F4's check and this seat's check", () => {
  assert.deepEqual(menuCommentCardCheck(MENU_COMMENT_CARD), { ok: true });
  assert.deepEqual(adviserCardCheck(MENU_COMMENT_CARD), { ok: true });
  assert.equal(MENU_COMMENT_CARD.max_latency_ms, 5000);
  assert.equal(MENU_COMMENT_CARD.min_quality_score, 0.8);
});

test("a cost above 0 is refused for this seat: local model only", () => {
  assert.deepEqual(menuCommentCardCheck({ ...MENU_COMMENT_CARD, cost_cap_per_call: 0.001 }), { ok: false, why: "local model only for this seat" });
});

test("F4's refusal comes first", () => {
  const { max_latency_ms: _, ...card } = MENU_COMMENT_CARD;
  assert.deepEqual(menuCommentCardCheck({ ...card, cost_cap_per_call: 1 }), { ok: false, why: "missing: max_latency_ms" });
});
