import { test } from "node:test";
import assert from "node:assert/strict";
import { countList } from "./countList";
import { AUTOPILOT_PARAMS } from "./autopilot.params";
import type { Purchase } from "./purchase";

const P = { ...AUTOPILOT_PARAMS, version: "autopilot@0" };
const NOW = "2026-12-11T22:00:00+05:30";
const pu = (item: string, paidPaise: number, boughtAt = "2026-12-10T09:00:00+05:30"): Purchase =>
  ({ kitchenId: "k1", vendor: "Vendor A", item, amount: 1, unit: "kg", paidPaise, boughtAt });
const twelve = Array.from({ length: 12 }, (_, i) => pu(`item${String(i).padStart(2, "0")}`, 1200 - i * 100));

test("the top items by rupees spent", () => {
  assert.deepEqual(countList(twelve, [], NOW, P), twelve.slice(0, 10).map((b) => b.item));
});

test("spend is added up per item", () => {
  assert.deepEqual(countList([pu("atta", 3000), pu("besan", 5000), pu("Atta", 3000)], [], NOW, P), ["atta", "besan"]);
});

test("a tie is in name order", () => {
  assert.deepEqual(countList([pu("besan", 5000), pu("atta", 5000)], [], NOW, P), ["atta", "besan"]);
});

test("an old buy does not count", () => {
  assert.deepEqual(countList([pu("atta", 5000), pu("rajma", 9000, "2026-11-20T09:00:00+05:30")], [], NOW, P), ["atta"]);
});

test("an item that needs a count is always there", () => {
  assert.deepEqual(countList(twelve, ["Ghee"], NOW, P), [...twelve.slice(0, 10).map((b) => b.item), "ghee"]);
  assert.deepEqual(countList([...twelve, pu("ghee", 5000)], ["ghee"], NOW, P).filter((x) => x === "ghee").length, 1);
});
