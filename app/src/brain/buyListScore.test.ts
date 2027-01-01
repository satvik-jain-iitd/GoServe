import { test } from "node:test";
import assert from "node:assert/strict";
import { buyListScore, type BuyListScoreRow } from "./buyListScore";
import { AUTOPILOT_PARAMS } from "./autopilot.params";

const r = (o: Partial<BuyListScoreRow> = {}): BuyListScoreRow => ({ day: "2026-12-08", item: "toor dal", had: 3000, used: 5000, usePerDay: 9500, pricePerBase: 13, ...o });

test("less on the shelf than needed is a short day", () => {
  assert.deepEqual(buyListScore([r()], AUTOPILOT_PARAMS), { rows: 1, shortDays: 1, overPaise: 0, overRupees: 0 });
});

test("left over above the cover days is money over", () => {
  const s = buyListScore([r({ item: "onion", had: 35000, used: 5000, usePerDay: 5000, pricePerBase: 3 })], AUTOPILOT_PARAMS);
  assert.equal(s.overPaise, 60000);
  assert.equal(s.overRupees, 600);
  assert.equal(s.shortDays, 0);
});

test("ghee over", () => {
  assert.equal(buyListScore([r({ item: "ghee", had: 2400, used: 400, usePerDay: 400, pricePerBase: 60 })], AUTOPILOT_PARAMS).overRupees, 720);
});

test("left over inside the cover days costs nothing", () => {
  assert.equal(buyListScore([r({ had: 15000, used: 5000, usePerDay: 5000 })], AUTOPILOT_PARAMS).overPaise, 0);
});

test("rows add up", () => {
  const s = buyListScore([r(), r({ day: "2026-12-09" }), r({ item: "onion", had: 35000, used: 5000, usePerDay: 5000, pricePerBase: 3 })], AUTOPILOT_PARAMS);
  assert.deepEqual(s, { rows: 3, shortDays: 2, overPaise: 60000, overRupees: 600 });
});

test("no rows is a clean score", () => {
  assert.deepEqual(buyListScore([], AUTOPILOT_PARAMS), { rows: 0, shortDays: 0, overPaise: 0, overRupees: 0 });
});
