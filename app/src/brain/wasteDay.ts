// Epic 6 (6-S13): the day's ledger for a kitchen. One row per dish that was counted, sold or lost; sums over counted rows only.
import { dishCostOn, type DishCost } from "./dishCost";
import type { KitchenHours } from "./kitchenDay";
import type { IstDay } from "./time";
import type { WasteParams } from "./waste.params";
import { wasteCarry } from "./wasteCarry";
import { wasteCheck, type WasteCheck } from "./wasteCheck";
import { wasteLatestLines } from "./wasteLatest";
import type { WasteLine } from "./wasteLine";
import { wasteLost } from "./wasteLost";
import { wasteMoney, type WasteMoney } from "./wasteMoney";
import { wasteRow, type WasteRow } from "./wasteRow";
import { wasteSold, type WasteOrder } from "./wasteSold";

export type WasteDayRow = WasteRow & { check: WasteCheck; money: WasteMoney };
export type WasteDay = {
  kitchenId: string; day: IstDay; ruleVersion: string; rows: WasteDayRow[]; there: number; countedLeft: number;
  share: number | null; goalMet: boolean | null; lostPaise: number; notCounted: number; part: boolean; note: "cannot be counted" | null;
};
export type WasteDayInput = {
  kitchenId: string; day: IstDay; hours: KitchenHours | null; lines: readonly WasteLine[]; orders: readonly WasteOrder[]; costs: readonly DishCost[];
};

export function wasteDayOf(input: WasteDayInput, params: WasteParams): WasteDay {
  const { kitchenId, day, hours } = input;
  const kitchenLines = input.lines.filter((l) => l.kitchenId === kitchenId);
  const today = new Map(wasteLatestLines(kitchenLines).filter((l) => l.day === day).map((l) => [l.dishId, l]));
  const sold = wasteSold(input.orders, kitchenId, day, hours);
  const lost: Record<string, number> = {};
  for (const l of wasteLost(input.orders, kitchenId, day, hours)) lost[l.dishId] = (lost[l.dishId] ?? 0) + l.plates;
  const names = new Map<string, string>();
  for (const o of input.orders) for (const l of o.lines) names.set(l.dishId, l.name);
  for (const l of today.values()) names.set(l.dishId, l.dishName);

  const ids = new Set([...today.keys(), ...Object.keys(sold), ...Object.keys(lost)]);
  const rows: WasteDayRow[] = [...ids].map((dishId) => {
    const row = wasteRow({ dishId, dishName: names.get(dishId) ?? dishId }, today.get(dishId) ?? null,
      wasteCarry(kitchenLines, dishId, day, params), sold[dishId] ?? 0, lost[dishId] ?? 0, params);
    return { ...row, check: wasteCheck(row, params), money: wasteMoney(row, dishCostOn(input.costs, dishId, day)) };
  });
  rows.sort((a, b) => (b.money.totalPaise ?? -1) - (a.money.totalPaise ?? -1) || a.dishName.localeCompare(b.dishName));

  const counted = rows.filter((r) => r.note !== "not counted");
  const there = counted.reduce((s, r) => s + (r.there ?? 0), 0);
  const countedLeft = counted.reduce((s, r) => s + (r.countedLeft ?? 0), 0);
  const share = there > 0 ? countedLeft / there : null;
  const notCounted = rows.length - counted.length;
  return {
    kitchenId, day, ruleVersion: params.version, rows, there, countedLeft, share,
    goalMet: share === null ? null : share < params.goal,
    lostPaise: rows.reduce((s, r) => s + (r.money.totalPaise ?? 0), 0),
    notCounted, part: notCounted > 0, note: share === null ? "cannot be counted" : null,
  };
}
