import { test } from "node:test";
import assert from "node:assert/strict";
import { BUY_LIST_GOLDEN as G } from "./golden/buyList.golden";

test("14 days, 1 kitchen, 5 items, made up", () => {
  assert.equal(G.days.length, 14);
  assert.equal(G.days[0].day, "2026-12-01");
  assert.equal(G.days[13].day, "2026-12-14");
  assert.equal(G.madeUp, true);
  assert.equal(G.kitchenId, "k-test");
  assert.equal(G.name, "fortnight-1");
  assert.equal(G.items.length, 5);
});

test("no person in it", () => {
  const text = JSON.stringify(G).toLowerCase();
  for (const k of ['"phone"', '"staffid"', '"address"', '"staffname"']) assert.ok(!text.includes(k), k);
});

test("the five items and their numbers", () => {
  const row = (item: string, baseUnit: "g" | "ml", packBase: number, pricePerBase: number, plannedPerDay: number) => ({ item, baseUnit, packBase, pricePerBase, plannedPerDay, startBase: 2 * plannedPerDay });
  assert.deepEqual(G.items, [
    row("toor dal", "g", 5000, 13, 9500),
    row("onion", "g", 10000, 3, 5000),
    row("atta", "g", 10000, 4, 12000),
    row("oil", "ml", 1000, 15, 2000),
    row("ghee", "g", 1000, 60, 400),
  ]);
});

test("the spikes are where they should be", () => {
  assert.equal(G.days[9].used["toor dal"], 16000);
  assert.equal(G.days[12].used["toor dal"], 14000);
  assert.equal(G.days[11].used.atta, 18000);
  const spikes = new Set(["9:toor dal", "12:toor dal", "11:atta"]);
  G.days.forEach((d, i) => {
    for (const it of G.items) if (!spikes.has(`${i}:${it.item}`)) assert.equal(d.used[it.item], it.plannedPerDay, `${d.day} ${it.item}`);
  });
});

test("the kitchen bought the same every day", () => {
  for (const d of G.days) assert.deepEqual(d.kitchenBought, { "toor dal": 10000, onion: 10000, atta: 10000, oil: 2000, ghee: 1000 });
});
