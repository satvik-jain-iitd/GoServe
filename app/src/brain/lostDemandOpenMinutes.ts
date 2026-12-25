// A1-S06: how many minutes of a slot a dish could be bought. Works for any slot length, so F1's one-hour Slot fits.
import { minutesBetween, type IsoTime } from "./time";

type Span = { from: IsoTime; to: IsoTime };
export type LostDemandOpenMinutes = { slotMin: number; openMin: number; cutShort: boolean };

export function lostDemandOpenMinutes(slot: Span, windows: readonly Span[]): LostDemandOpenMinutes {
  const s = Date.parse(slot.from), e = Date.parse(slot.to);
  const cut = windows
    .map((w) => [Math.max(s, Date.parse(w.from)), Math.min(e, Date.parse(w.to))])
    .filter(([a, b]) => a < b)
    .sort((x, y) => x[0] - y[0]);
  let offMs = 0, end = s;
  for (const [a, b] of cut) {
    if (b <= end) continue;            // inside what is already taken off
    offMs += b - Math.max(a, end);
    end = b;
  }
  const slotMin = Math.max(0, minutesBetween(slot.from, slot.to));
  const openMin = Math.max(0, slotMin - offMs / 60_000);
  return { slotMin, openMin, cutShort: openMin < slotMin };
}
