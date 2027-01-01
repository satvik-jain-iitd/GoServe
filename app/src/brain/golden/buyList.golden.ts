// 10-S21: a made-up fortnight at one test kitchen, for the buy list replay (10-S22). No person in it.
// Days 1 to 7 are history; days 8 to 14 are scored. Every item starts with 2 days of plan on the shelf.
import type { StockBaseUnit } from "../stockCount";
import { addDays, type IstDay } from "../time";

export type BuyListGoldenItem = { item: string; baseUnit: StockBaseUnit; packBase: number; pricePerBase: number; plannedPerDay: number; startBase: number };
/** used null = no count that day. */
export type BuyListGoldenDay = { day: IstDay; used: Record<string, number | null>; kitchenBought: Record<string, number> };
export type BuyListGolden = { name: string; madeUp: boolean; kitchenId: string; items: BuyListGoldenItem[]; days: BuyListGoldenDay[] };

const item = (name: string, baseUnit: StockBaseUnit, packBase: number, pricePerBase: number, plannedPerDay: number): BuyListGoldenItem =>
  ({ item: name, baseUnit, packBase, pricePerBase, plannedPerDay, startBase: 2 * plannedPerDay });

const items: BuyListGoldenItem[] = [
  item("toor dal", "g", 5000, 13, 9500),
  item("onion", "g", 10000, 3, 5000),
  item("atta", "g", 10000, 4, 12000),
  item("oil", "ml", 1000, 15, 2000),
  item("ghee", "g", 1000, 60, 400),
];

const spikes: Record<IstDay, Record<string, number>> = {
  "2026-12-10": { "toor dal": 16000 },
  "2026-12-12": { atta: 18000 },
  "2026-12-13": { "toor dal": 14000 },
};

const days: BuyListGoldenDay[] = Array.from({ length: 14 }, (_, n) => {
  const day = addDays("2026-11-30", n + 1);
  return {
    day,
    used: Object.fromEntries(items.map((i) => [i.item, spikes[day]?.[i.item] ?? i.plannedPerDay])),
    kitchenBought: { "toor dal": 10000, onion: 10000, atta: 10000, oil: 2000, ghee: 1000 },
  };
});

export const BUY_LIST_GOLDEN: BuyListGolden = { name: "fortnight-1", madeUp: true, kitchenId: "k-test", items, days };
