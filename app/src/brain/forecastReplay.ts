// 1-S14: replay past weeks in time order only, with no peeking (Uber, Forecasting at Uber). Each guess sees only rows before its slot.
import type { ForecastDemandRow } from "./forecastDemand";
import { forecastLastWeek, type ForecastChose } from "./forecastLastWeek";
import type { ForecastParams } from "./forecast.params";
import { forecastScore, type ForecastPair, type ForecastScore } from "./forecastScore";
import { forecastSpecial, type ForecastSpecialDay } from "./forecastSpecial";
import { slotOf, type ForecastOf, type IstDay, type SlotKey } from "./time";

export type ForecastReplayRow = { kitchenId: string; slot: SlotKey; of: ForecastOf; real: number | null; lastWeek: ForecastChose; median: ForecastChose };

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** One row per demand row whose day is in days; sorted by kitchenId, of, slot. */
export function forecastReplay(rows: readonly ForecastDemandRow[], days: readonly IstDay[], specialDays: readonly ForecastSpecialDay[], params: ForecastParams): ForecastReplayRow[] {
  // ponytail: past is filtered per row, O(n^2); fine for pilot weeks of one kitchen. Index by kitchen and hour if a replay of many kitchens is slow.
  const sorted = [...rows].sort((a, b) => cmp(a.kitchenId, b.kitchenId) || cmp(a.of, b.of) || cmp(a.slot, b.slot));
  const want = new Set(days);
  const out: ForecastReplayRow[] = [];
  for (const row of sorted) {
    if (!want.has(row.slot.slice(0, 10))) continue;
    const seen = { now: slotOf(row.slot).from, kitchenId: row.kitchenId, slot: row.slot, of: row.of, past: sorted.filter((r) => r.slot < row.slot) };
    out.push({
      kitchenId: row.kitchenId, slot: row.slot, of: row.of, real: row.demand,
      lastWeek: forecastLastWeek(seen, params).chose,
      median: forecastSpecial({ ...seen, specialDays: [...specialDays] }, params).chose,
    });
  }
  return out;
}

const pairOf = (c: ForecastChose, real: number | null): ForecastPair => ("mid" in c ? { mid: c.mid, lo: c.lo, hi: c.hi, real } : { mid: null, lo: null, hi: null, real });

/** One score per rule, side by side. A no-guess answer is dropped by the scorer. */
export function forecastReplayScore(out: readonly ForecastReplayRow[]): Record<"last_week@1" | "median_4wk@1", ForecastScore> {
  return {
    "last_week@1": forecastScore(out.map((r) => pairOf(r.lastWeek, r.real))),
    "median_4wk@1": forecastScore(out.map((r) => pairOf(r.median, r.real))),
  };
}
