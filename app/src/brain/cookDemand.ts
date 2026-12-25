// 5-S24: turn the hourly dish forecast of one kitchen into cook demand per dish.
import { slotOf, type SlotForecast } from "./time";
import type { CookDemand } from "./cookWaves";

const DISH = "dish:";

/** Key: the dish id after "dish:". Pieces sorted by from. Uses mid, not hi: the safety share is the buffer's job. */
export function cookDemandOf(forecasts: SlotForecast[], kitchenId: string): Record<string, CookDemand[]> {
  const out: Record<string, CookDemand[]> = {};
  for (const f of forecasts) {
    if (f.kitchenId !== kitchenId || !f.of.startsWith(DISH)) continue;
    const { from, to } = slotOf(f.slot);
    (out[f.of.slice(DISH.length)] ??= []).push({ from, to, portions: Number.isFinite(f.mid) && f.mid > 0 ? f.mid : 0 });
  }
  for (const pieces of Object.values(out)) pieces.sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
  return out;
}
