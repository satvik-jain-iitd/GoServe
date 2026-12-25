// 11-S07: plates per open hour before and after a price change. It says rose or fell, never "caused".
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuPriceCheck } from "./menuPriceCheck";
import { MENU_PARAMS } from "./menu.params";

const P = { ...MENU_PARAMS, version: "menu_check@0" };
const before = { plates: 84, minutes: 5040, days: 14 };
const after = (plates: number, days = 14, minutes = 5040) => ({ plates, minutes, days });

test("fewer plates per open hour is fell", () => {
  const r = menuPriceCheck({ before, after: after(63) }, P);
  assert.deepEqual(r, { verdict: "fell", beforePerHour: 1, afterPerHour: 0.75, change: -0.25, ruleVersion: "menu_check@0" });
});

test("a small move is about_same", () => {
  const r = menuPriceCheck({ before, after: after(88) }, P);
  assert.equal(r.change, 0.048);
  assert.equal(r.verdict, "about_same");
});

test("a big rise is rose", () => {
  assert.equal(menuPriceCheck({ before, after: after(100) }, P).verdict, "rose");
});

test("too few days is too_soon with no number", () => {
  assert.deepEqual(menuPriceCheck({ before, after: after(30, 5) }, P), { verdict: "too_soon", beforePerHour: null, afterPerHour: null, change: null, ruleVersion: "menu_check@0" });
});

test("0 open minutes on a side is too_soon", () => {
  assert.equal(menuPriceCheck({ before: { ...before, minutes: 0 }, after: after(63) }, P).verdict, "too_soon");
});

test("the answer names its rule", () => {
  assert.equal(menuPriceCheck({ before, after: after(63) }, P).ruleVersion, "menu_check@0");
});

test("no plates before is too_soon, never a divide by 0", () => {
  assert.equal(menuPriceCheck({ before: { ...before, plates: 0 }, after: after(63) }, P).verdict, "too_soon");
});
