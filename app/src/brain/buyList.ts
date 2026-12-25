// 10-S06: the buy list for tomorrow. Par level: use for the cover days plus a safety share, minus on hand,
// up to whole packs (industry row 3). Use comes from the dish plan (10-S20), not a forecast per item (industry row 1).
// Only a suggestion: nothing is ordered from any vendor. Not logged to the diary yet: F2 has no kind for a buy list.
import type { AutopilotParams } from "./autopilot.params";
import type { Decision } from "./diary";
import { median } from "./stats";
import type { StockBaseUnit } from "./stockCount";
import type { StockOnHand } from "./stockOnHand";
import type { IsoTime, IstDay } from "./time";

/** All amounts in base units. pastDailyBuys = the last historyDays days, one number a day. */
export type BuyListItemSeen = { item: string; baseUnit: StockBaseUnit; packBase: number; onHand: StockOnHand; plannedPerDay: number | null; pastDailyBuys: number[] };
/** day = the day the buys are for. */
export type BuyListSeen = { now: IsoTime; kitchenId: string; day: IstDay; items: BuyListItemSeen[] };
export type BuyListLine = { item: string; buyBase: number; baseUnit: StockBaseUnit; packs: number; basis: "plan" | "history" };
export type BuyListChose = { lines: BuyListLine[]; needsCount: string[]; noBasis: string[] };
export const BUY_LIST_RULE = "buy_list";

export function buyList(seen: BuyListSeen, params: AutopilotParams): Decision<BuyListChose> {
  const lines: BuyListLine[] = [];
  const needsCount: string[] = [];
  const noBasis: string[] = [];
  for (const it of seen.items) {
    if (it.onHand.base === null) { needsCount.push(it.item); continue; }
    const basis = it.plannedPerDay !== null ? "plan" : "history";
    const perDay = it.plannedPerDay ?? median(it.pastDailyBuys);
    if (perDay === null || !Number.isFinite(perDay) || perDay < 0 || !(it.packBase > 0)) { noBasis.push(it.item); continue; }
    const need = Math.round((perDay * params.coverDays * (1 + params.safetyShare) - it.onHand.base) * 1000) / 1000; // drop float dust
    if (need <= 0) continue;
    const packs = Math.ceil(need / it.packBase);
    lines.push({ item: it.item, buyBase: packs * it.packBase, baseUnit: it.baseUnit, packs, basis });
  }
  lines.sort((a, b) => a.item.localeCompare(b.item));
  return { chose: { lines, needsCount, noBasis }, ruleVersion: `${BUY_LIST_RULE}_${params.version}` };
}
