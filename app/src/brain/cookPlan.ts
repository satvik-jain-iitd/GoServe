// 5-S08: the day's cook plan as one pure Decide. Waves (5-S05), batches (5-S04), pot clashes (5-S06).
// A clash is told, never fixed: no line moves. An empty forecast gives basis none, so the kitchen cooks as today.
import { cookBatchesOf, cookNeedOf } from "./cookBatches";
import { checkCookCard, type CookCard } from "./cookCard";
import { cookClashesOf, type CookClash } from "./cookClash";
import type { CookPlanParams } from "./cookPlan.params";
import { cookWavesOf, type CookDemand } from "./cookWaves";
import type { Decision } from "./diary";
import type { IsoTime, IstDay } from "./time";

export type CookPlanDish = { dishId: string; dishName: string; card: CookCard | null; demand: CookDemand[] };
export type CookPlanSeen = { now: IsoTime; kitchenId: string; day: IstDay; potLimit: number | null; dishes: CookPlanDish[] };
export type CookLine = { dishId: string; dishName: string; portions: number; batches: number[]; small: boolean; startBy: IsoTime; readyBy: IsoTime; forecast: number };
export type CookPlanChose = {
  basis: "forecast" | "none"; lines: CookLine[]; clashes: CookClash[]; limitKnown: boolean; noCard: string[];
  toOrder: { dishId: string; dishName: string; portions: number }[];
};

const sumOf = (d: CookDemand[]) => d.reduce((n, s) => n + (Number.isFinite(s.portions) && s.portions > 0 ? s.portions : 0), 0);

export function cookPlan(seen: CookPlanSeen, params: CookPlanParams): Decision<CookPlanChose> {
  const lines: CookLine[] = [], noCard: string[] = [], toOrder: CookPlanChose["toOrder"] = [];
  let total = 0;
  for (const d of seen.dishes) {
    total += sumOf(d.demand);
    if (!d.card || checkCookCard(d.card).length) { noCard.push(d.dishName); continue; }
    if (d.card.mode === "to_order") {
      const portions = cookNeedOf(sumOf(d.demand), params);
      if (portions > 0) toOrder.push({ dishId: d.dishId, dishName: d.dishName, portions });
      continue;
    }
    for (const w of cookWavesOf(d.demand, d.card, params.leadMin)) {
      const b = cookBatchesOf(w.forecast, d.card, params);
      if (b.portions > 0) lines.push({ dishId: d.dishId, dishName: d.dishName, ...b, startBy: w.startBy, readyBy: w.readyBy, forecast: w.forecast });
    }
  }
  lines.sort((a, b) => Date.parse(a.startBy) - Date.parse(b.startBy) || a.dishName.localeCompare(b.dishName));
  const { limitKnown, clashes } = cookClashesOf(lines.map((l) => ({ dishName: l.dishName, batches: l.batches.length, from: l.startBy, to: l.readyBy })), seen.potLimit);
  return { chose: { basis: total > 0 ? "forecast" : "none", lines, clashes, limitKnown, noCard, toOrder }, ruleVersion: params.version };
}
