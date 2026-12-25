// 10-S22: replay the golden fortnight (10-S21) with the buy list rule (10-S06) beside the old ways,
// scored by the one ruler (10-S14). A params change ships only when this run is pasted in its commit.
import type { AutopilotParams } from "./autopilot.params";
import { buyList } from "./buyList";
import { buyListScore, type BuyListScore, type BuyListScoreRow } from "./buyListScore";
import type { BuyListGolden } from "./golden/buyList.golden";
import { addDays, type IstDay } from "./time";

export type BuyListWay = "rule" | "last_week" | "kitchen";
export type BuyListReplay = { way: BuyListWay; ruleVersion: string; score: BuyListScore; noCount: IstDay[] };

const BUY_LIST_REPLAY_HISTORY_DAYS = 7; // days 1 to 7 are history in every way; 8 to 14 are scored

export function buyListReplay(g: BuyListGolden, way: BuyListWay, params: AutopilotParams): BuyListReplay {
  const stock: Record<string, number> = Object.fromEntries(g.items.map((i) => [i.item, i.startBase]));
  const bought: Record<string, number>[] = []; // this run's buys, by day index
  let ruleNext: Record<string, number> = {};
  let ruleVersion: string = way;
  const rows: BuyListScoreRow[] = [];
  const noCount: IstDay[] = [];
  g.days.forEach((d, i) => {
    const buy = i < BUY_LIST_REPLAY_HISTORY_DAYS || way === "kitchen" ? d.kitchenBought
      : way === "last_week" ? bought[i - 7] : ruleNext;
    bought.push(buy);
    const now = `${d.day}T22:00:00+05:30`;
    const next: Record<string, number> = {};
    for (const it of g.items) {
      const had = stock[it.item] + (buy[it.item] ?? 0);
      const used = d.used[it.item];
      const use = used ?? it.plannedPerDay;
      if (used === null || used === undefined) { if (!noCount.includes(d.day)) noCount.push(d.day); }
      else if (i >= BUY_LIST_REPLAY_HISTORY_DAYS) rows.push({ day: d.day, item: it.item, had, used, usePerDay: it.plannedPerDay, pricePerBase: it.pricePerBase });
      const left = Math.max(0, had - use);
      stock[it.item] = left;
      if (way === "rule") {
        const r = buyList({
          now, kitchenId: g.kitchenId, day: addDays(d.day, 1),
          items: [{ item: it.item, baseUnit: it.baseUnit, packBase: it.packBase, onHand: { base: left, baseUnit: it.baseUnit, ranShort: false, countedAt: now }, plannedPerDay: it.plannedPerDay, pastDailyBuys: [] }],
        }, params);
        ruleVersion = r.ruleVersion;
        next[it.item] = r.chose.lines[0]?.buyBase ?? 0;
      }
    }
    ruleNext = next;
  });
  return { way, ruleVersion, score: buyListScore(rows, params), noCount };
}
