import { test } from "node:test";
import assert from "node:assert/strict";
import { keepListProblems, keepRuleProblems, type KeepRule } from "./keepRule";

function rule(o: Partial<KeepRule> = {}): KeepRule {
  return {
    id: "K03", store: "rider_pings", what: "Rider places", whose: "rider", personal: true,
    purpose: "P3", keepDays: 30, onAccountDelete: "delete",
    status: "today", lawyer: "open", seenIn: "outside_purge", owner: "web", ...o,
  };
}

test("a complete rule has no problems", () => {
  assert.deepEqual(keepRuleProblems(rule()), []);
});

test("a personal rule with no keep time is marked", () => {
  assert.deepEqual(keepRuleProblems(rule({ keepDays: undefined })), ["keep_time_missing"]);
  assert.deepEqual(keepRuleProblems(rule({ keepDays: 0 })), ["keep_time_missing"]);
  assert.deepEqual(keepRuleProblems(rule({ keepDays: 2.5 })), ["keep_time_missing"]);
  assert.deepEqual(keepRuleProblems(rule({ keepDays: "until_account_delete" })), []);
  assert.deepEqual(keepRuleProblems(rule({ personal: false, keepDays: undefined })), []);
});

test("a rule with no purpose is marked", () => {
  assert.ok(keepRuleProblems(rule({ purpose: "" })).includes("purpose_missing"));
  assert.ok(keepRuleProblems(rule({ purpose: "  " })).includes("purpose_missing"));
});

test("an unknown on-delete word is marked", () => {
  assert.ok(keepRuleProblems(rule({ onAccountDelete: "hide" } as never)).includes("on_delete_unknown"));
  for (const w of ["delete", "name_off", "keep"] as const) {
    assert.deepEqual(keepRuleProblems(rule({ onAccountDelete: w })), []);
  }
});

test("a list with the same id twice is marked once", () => {
  assert.deepEqual(
    keepListProblems({ version: "keep_list@0.0.0", rules: [rule({ id: "K05" }), rule({ id: "K05" }), rule({ id: "K05" })] }),
    ["id_twice:K05"],
  );
});

test("a rule problem inside a list carries the rule id", () => {
  assert.deepEqual(
    keepListProblems({ version: "keep_list@0.0.0", rules: [rule(), rule({ id: "K07", purpose: "" })] }),
    ["K07:purpose_missing"],
  );
});
