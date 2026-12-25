import { test } from "node:test";
import assert from "node:assert/strict";
import { plateCost, plateCostPrices } from "./plateCost";
import type { RecipeLine } from "./ingredientSheet";
import type { Purchase } from "./purchase";

const rl = (item: string, amount: number, unit: string): RecipeLine => ({ dishId: "d-dal", makesPortions: 20, item, amount, unit });
const buy = (o: Partial<Purchase> = {}): Purchase => ({ kitchenId: "k1", vendor: "v1", item: "toor dal", amount: 1, unit: "kg", paidPaise: 13000, boughtAt: "2026-12-01T04:00:00.000Z", ...o });

test("the cost of one plate", () => {
  assert.deepEqual(plateCost([rl("toor dal", 2, "kg"), rl("ghee", 200, "g")], { "toor dal": 13, ghee: 60 }), { paise: 1900, suggested: true });
});

test("a part paisa is rounded up", () => {
  assert.deepEqual(plateCost([rl("toor dal", 2923.1, "g")], { "toor dal": 13 }), { paise: 1901, suggested: true });
});

test("float dust never adds a paisa", () => {
  // 3000 g x 1.1 paise / 20 plates is 165.00000000000003 in floating point; the plate is 165, not 166.
  assert.equal(plateCost([rl("ghee", 3000, "g")], { ghee: 1.1 }).paise, 165);
});

test("a missing price is null, never 0", () => {
  assert.deepEqual(plateCost([rl("toor dal", 2, "kg"), rl("ghee", 200, "g"), rl("jeera", 20, "g")], { "toor dal": 13, ghee: 60 }), { paise: null, missing: ["jeera"], suggested: true });
});

test("a line with a bad unit or bad portions is missing, never a made-up cost", () => {
  assert.deepEqual(plateCost([rl("toor dal", 2, "cups")], { "toor dal": 13 }), { paise: null, missing: ["toor dal"], suggested: true });
  assert.deepEqual(plateCost([{ ...rl("ghee", 200, "g"), makesPortions: 0 }], { ghee: 60 }), { paise: null, missing: ["ghee"], suggested: true });
});

test("an empty recipe has no cost", () => {
  assert.deepEqual(plateCost([], { ghee: 60 }), { paise: null, missing: [], suggested: true });
});

test("the item name is read as the stock key", () => {
  assert.equal(plateCost([rl(" Toor Dal", 2, "kg")], { "toor dal": 13 }).paise, 1300);
});

test("the latest price wins", () => {
  const p = plateCostPrices([
    buy({ boughtAt: "2026-12-09T04:00:00.000Z", paidPaise: 14000 }),
    buy({ boughtAt: "2026-12-01T04:00:00.000Z", paidPaise: 13000 }),
  ]);
  assert.deepEqual(p, { "toor dal": 14 });
});

test("a bad buy gives no price", () => {
  assert.deepEqual(plateCostPrices([buy({ paidPaise: 0 }), buy({ item: "ghee", unit: "cups" })]), {});
});

test("nothing here saves a cost", async () => {
  assert.deepEqual(Object.keys(await import("./plateCost")).sort(), ["plateCost", "plateCostPrices"]);
});
