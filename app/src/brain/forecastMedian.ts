// 1-S07: the median of the same hour on the last weeksBack same weekdays (statsforecast SeasonalWindowAverage, with a median).
import type { Decision } from "./diary";
import type { ForecastChose, ForecastLeft, ForecastSeen, ForecastUsed } from "./forecastLastWeek";
import type { ForecastParams } from "./forecast.params";
import { median } from "./stats";
import { addDays, type IstDay } from "./time";

export const FORECAST_MEDIAN_RULE = "median_4wk@1";

/** skipDays is filled by 1-S08; a skipped day goes to left with why 'special'. used and left are oldest first. */
export function forecastMedian(seen: ForecastSeen, params: ForecastParams, skipDays?: ReadonlySet<IstDay>): Decision<ForecastChose> {
  const target = seen.slot.slice(0, 10), hour = seen.slot.slice(10);
  const used: ForecastUsed[] = [], left: ForecastLeft[] = [];
  let lastWeek: number | null = null;
  for (let k = params.weeksBack; k >= 1; k--) {
    const day = addDays(target, -7 * k);
    const r = seen.past.find((x) => x.slot === `${day}${hour}` && x.kitchenId === seen.kitchenId && x.of === seen.of);
    if (skipDays?.has(day)) left.push({ day, why: "special" });
    else if (!r) left.push({ day, why: "missing" });
    else if (r.demand === null || r.mark === "unknown") left.push({ day, why: "unknown" });
    else {
      used.push({ day, demand: r.demand });
      if (k === 1) lastWeek = r.demand;
    }
  }
  const ruleVersion = FORECAST_MEDIAN_RULE;
  const ds = used.map((u) => u.demand);
  const mid = median(ds);
  if (used.length < params.minWeeks || mid === null) return { chose: { none: "not_enough_days", lastWeek }, ruleVersion };
  return { chose: { mid, lo: Math.min(...ds), hi: Math.max(...ds), days: used.length, used, left }, ruleVersion };
}
