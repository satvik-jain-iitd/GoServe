import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreChoiceLine } from "./scoreChoice";
import type { DecisionLine } from "./diary";

const line = (rule: string, adviser: string | null, outcome?: Record<string, unknown>): DecisionLine => ({
  id: "d1", kind: "rider_choice", at: "2026-12-01T10:00:00Z", seen: {}, ruleVersion: "rider_rule@1", chose: { riderId: rule },
  ...(adviser === null ? {} : { shadow: { adviser: "fake", version: "1", chose: { riderId: adviser, status: "ok" }, ms: 200 } }),
  ...(outcome ? { outcome } : {}),
});

test("the same pick is same", () => {
  assert.deepEqual(scoreChoiceLine(line("r1", "r1"), "riderId"), { result: "same" });
});

test("a different pick is differ and nobody wins", () => {
  assert.deepEqual(scoreChoiceLine(line("r1", "r2", { deliveredMin: 31 }), "riderId"), { result: "differ", winner: "not_known" });
});

test("none and none are the same", () => {
  assert.deepEqual(scoreChoiceLine(line("none", "none"), "riderId"), { result: "same" });
});

test("no shadow is no_shadow", () => {
  assert.deepEqual(scoreChoiceLine(line("r1", null), "riderId"), { result: "no_shadow" });
  const failed = line("r1", "r1");
  failed.shadow!.chose = { status: "error" };
  assert.deepEqual(scoreChoiceLine(failed, "riderId"), { result: "no_answer" });
});

test("an outcome never makes a winner", () => {
  assert.deepEqual(scoreChoiceLine(line("r1", "r2", { deliveredMin: 31 }), "riderId"), scoreChoiceLine(line("r1", "r2"), "riderId"));
});
