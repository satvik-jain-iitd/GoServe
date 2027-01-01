// 1-S17: one plain sentence for the morning page (the epic's definition_of_done line 6). "Tomorrow" is fixed: the page shows only tomorrow.
import type { ForecastChose } from "./forecastLastWeek";
import { istWeekdayOf, slotOf, type SlotKey } from "./time";

const FORECAST_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export function forecastSentence(chose: ForecastChose, slot: SlotKey, kitchen: string): string {
  const s = slotOf(slot);
  const wd = FORECAST_WEEKDAYS[istWeekdayOf(s.from)];
  const head = `Tomorrow ${String(s.hour).padStart(2, "0")}:00 at ${kitchen}:`;
  const round = (x: number) => Math.floor(x + 0.5);
  let body: string;
  if ("mid" in chose) body = `${head} about ${round(chose.mid)} orders (${round(chose.lo)} to ${round(chose.hi)}), from ${chose.days} ${wd}${chose.days === 1 ? "" : "s"}.`;
  else if (chose.lastWeek !== null) body = `${head} last ${wd} had ${chose.lastWeek}. Not enough days for an average yet.`;
  else body = `${head} no past ${wd} to go by yet.`;
  return chose.label ? `${body} ${chose.label}` : body;
}
