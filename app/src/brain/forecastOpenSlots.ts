// 1-S21: the open hours of a day. A slot is open when any on minute of the kitchen falls inside it.
// The spans come from changeSpans (thing kitchen, field open, on true); the caller makes them.
import { slotsOfDay, type IsoTime, type IstDay, type SlotKey } from "./time";

export function forecastOpenSlots(spans: readonly { from: IsoTime; to: IsoTime }[], day: IstDay): SlotKey[] {
  return slotsOfDay(day)
    .filter((s) => spans.some((p) => Date.parse(p.from) < Date.parse(s.to) && Date.parse(p.to) > Date.parse(s.from)))
    .map((s) => s.key);
}
