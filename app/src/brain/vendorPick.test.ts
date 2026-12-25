import { test } from "node:test";
import assert from "node:assert/strict";
import { vendorPick } from "./vendorPick";
import { AUTOPILOT_PARAMS } from "./autopilot.params";
import type { Purchase } from "./purchase";

const P = { ...AUTOPILOT_PARAMS, version: "autopilot@0" };
const NOW = "2026-12-11T12:00:00+05:30";
const pu = (vendor: string, paidPaise: number, day: string, o: Partial<Purchase> = {}): Purchase =>
  ({ kitchenId: "k1", vendor, item: "toor dal", amount: 5, unit: "kg", paidPaise, boughtAt: `${day}T09:00:00+05:30`, ...o });

test("the lowest recent price wins", () => {
  assert.deepEqual(vendorPick([pu("Vendor A", 65000, "2026-12-09"), pu("Vendor B", 60000, "2026-12-01")], "toor dal", NOW, P),
    { vendor: "Vendor B", pricePerBase: 12, boughtAt: "2026-12-01T09:00:00+05:30" });
});

test("an old price is not used", () => {
  assert.equal(vendorPick([pu("Vendor A", 65000, "2026-12-09"), pu("Vendor B", 60000, "2026-11-05")], "toor dal", NOW, P).vendor, "Vendor A");
});

test("a tie goes to the vendor bought from last", () => {
  assert.equal(vendorPick([pu("Vendor A", 65000, "2026-12-09"), pu("Vendor B", 65000, "2026-12-10")], "toor dal", NOW, P).vendor, "Vendor B");
  assert.equal(vendorPick([pu("Vendor B", 65000, "2026-12-10"), pu("Vendor A", 65000, "2026-12-09")], "toor dal", NOW, P).vendor, "Vendor B");
});

test("no recent buy is no vendor", () => {
  assert.deepEqual(vendorPick([pu("Vendor B", 60000, "2026-11-05")], "toor dal", NOW, P), { vendor: null, reason: "no recent vendor" });
});

test("a buy after now or of another item is not used", () => {
  assert.deepEqual(vendorPick([pu("Vendor B", 60000, "2026-12-12"), pu("Vendor C", 1000, "2026-12-10", { item: "ghee" })], "Toor Dal", NOW, P), { vendor: null, reason: "no recent vendor" });
});

test("each vendor counts with its own last price", () => {
  const buys = [pu("Vendor B", 60000, "2026-12-01"), pu("Vendor B", 70000, "2026-12-08"), pu("Vendor A", 65000, "2026-12-09")];
  assert.equal(vendorPick(buys, "toor dal", NOW, P).vendor, "Vendor A");
});
