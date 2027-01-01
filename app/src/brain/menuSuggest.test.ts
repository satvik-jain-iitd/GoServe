// 11-S08: one plain suggestion per dish. A price is only ever suggested, never set.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuSuggest } from "./menuSuggest";
import { MENU_PARAMS } from "./menu.params";

const P = { ...MENU_PARAMS, version: "menu_check@0" };
const d = (kind: Parameters<typeof menuSuggest>[0]["kind"], score: number | null = 4.4, pricePaise = 12000) => ({ dishId: "veg-thali", kind, pricePaise, score });

test("a well-rated workhorse tries a price", () => {
  assert.deepEqual(menuSuggest(d("workhorse"), P), { dishId: "veg-thali", say: "try_price", pricePaise: 13000, ruleVersion: "menu_check@0" });
});

test("a low-rated workhorse fixes the food", () => {
  const r = menuSuggest(d("workhorse", 3.8), P);
  assert.equal(r.say, "fix_the_food");
  assert.equal("pricePaise" in r, false);
});

test("weak and puzzle", () => {
  const weak = menuSuggest(d("weak", 3.1), P), puzzle = menuSuggest(d("puzzle"), P);
  assert.equal(weak.say, "think_of_dropping");
  assert.equal(puzzle.say, "show_it_more");
  assert.equal("pricePaise" in weak || "pricePaise" in puzzle, false);
});

test("star keeps, thin waits", () => {
  assert.equal(menuSuggest(d("star"), P).say, "keep");
  for (const r of [menuSuggest(d("too_few"), P), menuSuggest(d("no_cost"), P), menuSuggest(d("workhorse", null), P)]) {
    assert.equal(r.say, "wait");
    assert.equal("pricePaise" in r, false);
  }
});

test("a step that rounds to the same price keeps", () => {
  const r = menuSuggest(d("workhorse", 4.5, 3000), P);
  assert.equal(r.say, "keep");
  assert.equal("pricePaise" in r, false);
});

test("the version rides along", () => {
  for (const k of ["star", "workhorse", "puzzle", "weak", "too_few", "no_cost"] as const) assert.equal(menuSuggest(d(k), P).ruleVersion, "menu_check@0");
});
