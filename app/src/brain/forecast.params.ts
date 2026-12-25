// 1-S01: every tunable number of the forecast, in one versioned object (architecture.md 2.5).
export type ForecastSpecialKind = "festival" | "exam" | "holiday" | "heavy_rain" | "heat";
export type ForecastParams = Readonly<{ version: string; weeksBack: number; minWeeks: number; specialKinds: readonly ForecastSpecialKind[] }>;

export const FORECAST_PARAMS: ForecastParams = Object.freeze({
  version: "forecast@1",
  weeksBack: 4, // look at the four same weekdays before the day
  minWeeks: 3, // fewer past weeks is noise (the epic's first risk)
  specialKinds: Object.freeze(["festival", "exam", "holiday", "heavy_rain", "heat"] as const),
});

/** null means fine; else the reason it is refused. */
export function forecastParamsCheck(p: ForecastParams): string | null {
  if (!(p.weeksBack >= 1)) return "weeksBack must be 1 or more";
  if (p.minWeeks > p.weeksBack) return "minWeeks cannot be above weeksBack";
  return null;
}
