import { test } from "node:test";
import assert from "node:assert/strict";
import { priceJump } from "./priceJump";
import { AUTOPILOT_PARAMS } from "./autopilot.params";
import type { Purchase } from "./purchase";

const P = { ...AUTOPILOT_PARAMS, version: "autopilot@0" };
const kg = (paise: number, day: string, month = "12"): Purchase =>
  ({ kitchenId: "k1", vendor: "Vendor A", item: "onion", amount: 1, unit: "kg", paidPaise: paise, boughtAt: `2026-${month}-${day}T09:00:00+05:30` });
const four = [kg(3000, "01"), kg(3200, "02"), kg(3100, "03"), kg(3000, "04")];

test("a jump over the share is flagged", () => {
  const r = priceJump([...four, kg(3600, "05")], "onion", P);
  assert.ok(!("reason" in r));
  assert.equal(r.flagged, true);
  assert.equal(r.jumpPercent, 18);
  assert.equal(Math.round(r.medianPerBase * 1000), 3050);
  assert.equal(r.latestPerBase, 3.6);
});

test("a small rise is not flagged", () => {
  const r = priceJump([...four, kg(3400, "05")], "onion", P);
  assert.ok(!("reason" in r));
  assert.equal(r.flagged, false);
  assert.equal(r.jumpPercent, 11);
});

test("too few earlier buys", () => {
  assert.deepEqual(priceJump([kg(3000, "01"), kg(3600, "02")], "onion", P), { flagged: false, reason: "too few buys" });
});

test("only the last priceBuysBack buys count, whatever the order they come in", () => {
  const r = priceJump([kg(3600, "05"), kg(9000, "20", "11"), ...four], "onion", P);
  assert.ok(!("reason" in r));
  assert.equal(Math.round(r.medianPerBase * 1000), 3050);
});
