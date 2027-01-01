// Epic 6 (6-S14): the week's ledger, dish by dish, over the 7 days ending on `to`. Days with no counted row are left out and said.
import { addDays, type IstDay } from "./time";
import type { WasteParams } from "./waste.params";
import type { WasteDay } from "./wasteDay";

export type WasteWeekDish = { dishId: string; dishName: string; there: number; countedLeft: number; share: number | null; lostPaise: number };
export type WasteWeek = {
  kitchenId: string; from: IstDay; to: IstDay; ruleVersion: string; ranked: WasteWeekDish[]; tooFew: WasteWeekDish[];
  there: number; countedLeft: number; share: number | null; goalMet: boolean | null; countedDays: number; words: string;
};

export function wasteWeekOf(days: readonly WasteDay[], to: IstDay, params: WasteParams): WasteWeek {
  const from = addDays(to, -6);
  const kept = days.filter((d) => d.day >= from && d.day <= to && d.rows.some((r) => r.note !== "not counted"));
  const dishes = new Map<string, WasteWeekDish>();
  for (const d of kept) for (const r of d.rows) {
    if (r.note === "not counted") continue;
    const w = dishes.get(r.dishId) ?? { dishId: r.dishId, dishName: r.dishName, there: 0, countedLeft: 0, share: null, lostPaise: 0 };
    w.there += r.there ?? 0; w.countedLeft += r.countedLeft ?? 0; w.lostPaise += r.money.totalPaise ?? 0;
    dishes.set(r.dishId, w);
  }
  const all = [...dishes.values()].map((w) => ({ ...w, share: w.there > 0 ? w.countedLeft / w.there : null }))
    .sort((a, b) => b.lostPaise - a.lostPaise || a.dishName.localeCompare(b.dishName));
  const there = kept.reduce((s, d) => s + d.there, 0), countedLeft = kept.reduce((s, d) => s + d.countedLeft, 0);
  const share = there > 0 ? countedLeft / there : null;
  return {
    kitchenId: days[0]?.kitchenId ?? "", from, to, ruleVersion: params.version,
    ranked: all.filter((w) => w.there >= params.minRankCooked), tooFew: all.filter((w) => w.there < params.minRankCooked),
    there, countedLeft, share, goalMet: share === null ? null : share < params.goal,
    countedDays: kept.length, words: `counted on ${kept.length} of 7 days`,
  };
}
