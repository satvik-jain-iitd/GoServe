// 5-S24: the hourly dish forecast as plain demand pieces per dish.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cookDemandOf } from "./cookDemand";
import type { SlotForecast } from "./time";

const fc = (slot: string, of: SlotForecast["of"], mid: number, kitchenId = "k1"): SlotForecast => ({ kitchenId, slot, of, mid, lo: 0, hi: mid + 5, days: 14 });

test("two hours of one dish become two pieces, sorted by from", () => {
  const out = cookDemandOf([fc("2026-12-12T13", "dish:d-dal", 20), fc("2026-12-12T12", "dish:d-dal", 12)], "k1");
  assert.deepEqual(out, {
    "d-dal": [
      { from: "2026-12-12T06:30:00.000Z", to: "2026-12-12T07:30:00.000Z", portions: 12 },
      { from: "2026-12-12T07:30:00.000Z", to: "2026-12-12T08:30:00.000Z", portions: 20 },
    ],
  });
});

test("orders and riders forecasts are left out", () => {
  assert.deepEqual(cookDemandOf([fc("2026-12-12T12", "orders", 30), fc("2026-12-12T12", "riders", 4)], "k1"), {});
});

test("another kitchen is left out", () => {
  assert.deepEqual(cookDemandOf([fc("2026-12-12T12", "dish:d-dal", 12, "k2")], "k1"), {});
});

test("a minus, NaN or endless mid gives 0 portions", () => {
  const out = cookDemandOf([fc("2026-12-12T12", "dish:d-dal", -3), fc("2026-12-12T13", "dish:d-dal", Number.NaN), fc("2026-12-12T14", "dish:d-dal", Infinity)], "k1");
  assert.deepEqual(out["d-dal"].map((p) => p.portions), [0, 0, 0]);
});
