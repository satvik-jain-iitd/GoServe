// 1-S06: same hour last week, the naive yardstick every forecast must beat (Uber, Forecasting at Uber).
import type { Decision } from "./diary";
import type { ForecastDemandRow } from "./forecastDemand";
import type { ForecastParams, ForecastSpecialKind } from "./forecast.params";
import { addDays, type ForecastOf, type IsoTime, type IstDay, type SlotForecast, type SlotKey } from "./time";

export type ForecastSeen = { now: IsoTime; kitchenId: string; slot: SlotKey; of: ForecastOf; past: ForecastDemandRow[] };
export type ForecastUsed = { day: IstDay; demand: number };
export type ForecastLeft = { day: IstDay; why: "unknown" | "special" | "missing" };
export type ForecastNone = "no_last_week" | "last_week_unknown" | "not_enough_days";
export type ForecastChose =
  | (Omit<SlotForecast, "kitchenId" | "slot" | "of"> & { used: ForecastUsed[]; left: ForecastLeft[]; special?: ForecastSpecialKind; label?: string })
  | { none: ForecastNone; lastWeek: number | null; special?: ForecastSpecialKind; label?: string };

export const FORECAST_LAST_WEEK_RULE = "last_week@1";

/** params is passed for the Decide shape only; this rule reads no number from it. Only rows before seen.slot are read. */
export function forecastLastWeek(seen: ForecastSeen, _params: ForecastParams): Decision<ForecastChose> {
  const lastDay = addDays(seen.slot.slice(0, 10), -7);
  const want = `${lastDay}${seen.slot.slice(10)}`;
  const r = seen.past.find((x) => x.slot < seen.slot && x.slot === want && x.kitchenId === seen.kitchenId && x.of === seen.of);
  const ruleVersion = FORECAST_LAST_WEEK_RULE;
  if (!r) return { chose: { none: "no_last_week", lastWeek: null }, ruleVersion };
  if (r.mark === "unknown" || r.demand === null) return { chose: { none: "last_week_unknown", lastWeek: null }, ruleVersion };
  return { chose: { mid: r.demand, lo: r.demand, hi: r.demand, days: 1, used: [{ day: lastDay, demand: r.demand }], left: [] }, ruleVersion };
}
