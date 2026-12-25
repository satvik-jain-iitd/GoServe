import { test } from "node:test";
import assert from "node:assert/strict";
import { buyListReplay } from "./buyListReplay";
import { AUTOPILOT_PARAMS } from "./autopilot.params";
import { BUY_LIST_GOLDEN } from "./golden/buyList.golden";

test("the rule beats last week on the golden fortnight", () => {
  const rule = buyListReplay(BUY_LIST_GOLDEN, "rule", AUTOPILOT_PARAMS).score;
  const lastWeek = buyListReplay(BUY_LIST_GOLDEN, "last_week", AUTOPILOT_PARAMS).score;
  console.log("buy list replay, fortnight-1:", JSON.stringify({ rule, last_week: lastWeek }));
  assert.deepEqual(rule, { rows: 35, shortDays: 0, overPaise: 1415000, overRupees: 14150 });
  assert.deepEqual(lastWeek, { rows: 35, shortDays: 3, overPaise: 4037500, overRupees: 40375 });
});

test("the kitchen way repeats the kitchen's buys", () => {
  assert.deepEqual(buyListReplay(BUY_LIST_GOLDEN, "kitchen", AUTOPILOT_PARAMS).score, buyListReplay(BUY_LIST_GOLDEN, "last_week", AUTOPILOT_PARAMS).score);
});

test("a day with no count is not scored", () => {
  const g = structuredClone(BUY_LIST_GOLDEN);
  g.days[10].used["toor dal"] = null;
  const r = buyListReplay(g, "rule", AUTOPILOT_PARAMS);
  assert.deepEqual(r.noCount, ["2026-12-11"]);
  assert.equal(r.score.rows, 34);
  assert.deepEqual(buyListReplay(BUY_LIST_GOLDEN, "rule", AUTOPILOT_PARAMS).noCount, []);
});

test("the rule names its numbers", () => {
  assert.equal(buyListReplay(BUY_LIST_GOLDEN, "rule", AUTOPILOT_PARAMS).ruleVersion, "buy_list_autopilot@1");
  assert.equal(buyListReplay(BUY_LIST_GOLDEN, "last_week", AUTOPILOT_PARAMS).ruleVersion, "last_week");
  assert.equal(buyListReplay(BUY_LIST_GOLDEN, "kitchen", AUTOPILOT_PARAMS).ruleVersion, "kitchen");
});

test("a params change shows", () => {
  const zero = buyListReplay(BUY_LIST_GOLDEN, "rule", { ...AUTOPILOT_PARAMS, safetyShare: 0, version: "autopilot@0" });
  assert.notEqual(zero.score.overPaise, 1415000);
  assert.equal(zero.ruleVersion, "buy_list_autopilot@0");
});
