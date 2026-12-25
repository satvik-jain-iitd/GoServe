// 1-S08: a special day is handled apart, never averaged (DoorDash Cascade holiday post). Past special days are left out
// of the median; a special target day is named on the guess so the kitchen plans by hand.
import type { Decision } from "./diary";
import type { ForecastChose, ForecastSeen } from "./forecastLastWeek";
import { forecastMedian } from "./forecastMedian";
import type { ForecastParams, ForecastSpecialKind } from "./forecast.params";
import type { IstDay } from "./time";

export type ForecastSpecialDay = { day: IstDay; city: string; kind: ForecastSpecialKind; name: string; source: string };
export const FORECAST_SPECIAL_LABEL = "Special day. Plan by hand.";

/** The first problem of the list, or null when it is good. */
export function forecastSpecialCheck(days: readonly { kind: string; source: string }[], params: ForecastParams): "unknown_kind" | "source_missing" | null {
  for (const d of days) {
    if (!(params.specialKinds as readonly string[]).includes(d.kind)) return "unknown_kind";
    if (d.source.trim() === "") return "source_missing";
  }
  return null;
}

export function forecastSpecial(seen: ForecastSeen & { specialDays: ForecastSpecialDay[] }, params: ForecastParams): Decision<ForecastChose> {
  const { specialDays, ...rest } = seen;
  const d = forecastMedian(rest, params, new Set(specialDays.map((s) => s.day)));
  const ahead = specialDays.find((s) => s.day === seen.slot.slice(0, 10));
  return ahead ? { chose: { ...d.chose, special: ahead.kind, label: FORECAST_SPECIAL_LABEL }, ruleVersion: d.ruleVersion } : d;
}
