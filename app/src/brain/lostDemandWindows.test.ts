import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandWindows } from "./lostDemandWindows";
import type { ChangeLine, ChangeThing, ChangeValue } from "./changeLine";

const at = (hm: string) => `2026-12-14T${hm}:00+05:30`;
const ch = (thing: ChangeThing, id: string, field: string, old: ChangeValue, nu: ChangeValue, hm: string): ChangeLine => ({ thing, id, field, old, new: nu, at: at(hm), role: "kitchen" });
const Q = { kitchenId: "k1", dishId: "veg-thali", from: at("00:00"), until: at("22:30") };

test("one sold-out window", () => {
  const lines = [ch("dish", "veg-thali", "available", true, false, "13:10"), ch("dish", "veg-thali", "available", false, true, "15:00")];
  assert.deepEqual(lostDemandWindows(lines, Q), [{ from: at("13:10"), to: at("15:00"), why: "sold_out" }]);
});

test("no way back runs to until", () => {
  assert.deepEqual(lostDemandWindows([ch("dish", "veg-thali", "available", true, false, "13:10")], Q), [{ from: at("13:10"), to: at("22:30"), why: "sold_out" }]);
});

test("a second off line does not start a new window", () => {
  const lines = [ch("dish", "veg-thali", "available", true, false, "13:10"), ch("dish", "veg-thali", "available", true, false, "13:20"), ch("dish", "veg-thali", "available", false, true, "15:00")];
  assert.deepEqual(lostDemandWindows(lines, Q), [{ from: at("13:10"), to: at("15:00"), why: "sold_out" }]);
});

test("a first-day line that says on is no window", () => {
  assert.deepEqual(lostDemandWindows([ch("dish", "veg-thali", "available", null, true, "12:00")], Q), []);
});

test("a closed kitchen is a window too, sorted by start, and other dishes and kitchens are left out", () => {
  const lines = [
    ch("kitchen", "k1", "open", true, false, "15:30"), ch("kitchen", "k1", "open", false, true, "18:00"),
    ch("dish", "veg-thali", "available", true, false, "13:10"), ch("dish", "veg-thali", "available", false, true, "15:00"),
    ch("dish", "dal", "available", true, false, "12:00"), ch("kitchen", "k2", "open", true, false, "11:00"),
  ];
  assert.deepEqual(lostDemandWindows(lines, Q), [
    { from: at("13:10"), to: at("15:00"), why: "sold_out" },
    { from: at("15:30"), to: at("18:00"), why: "kitchen_closed" },
  ]);
});

test("a window is cut to start no earlier than from, and one that ended before from is dropped", () => {
  const lines = [
    ch("dish", "veg-thali", "available", true, false, "08:00"), ch("dish", "veg-thali", "available", false, true, "09:00"),
    ch("dish", "veg-thali", "available", true, false, "11:00"), ch("dish", "veg-thali", "available", false, true, "13:00"),
  ];
  assert.deepEqual(lostDemandWindows(lines, { ...Q, from: at("12:00") }), [{ from: at("12:00"), to: at("13:00"), why: "sold_out" }]);
});
