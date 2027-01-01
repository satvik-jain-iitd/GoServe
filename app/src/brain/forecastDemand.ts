// 1-S05: forecast demand, not sales (FreshRetailNet-50K, arXiv 2505.16319). A cut-short slot uses A1's guess; cannot tell is unknown.
import type { ForecastCut } from "./forecastCut";
import type { ForecastOf, SlotCount, SlotKey } from "./time";

export type ForecastDemandMark = "sold" | "fixed" | "with_lost" | "unknown";
export type ForecastDemandRow = { kitchenId: string; slot: SlotKey; of: ForecastOf; sold: number; demand: number | null; mark: ForecastDemandMark };

export function forecastDemandOf(count: SlotCount, cut: ForecastCut | null): ForecastDemandRow {
  const base = { kitchenId: count.kitchenId, slot: count.slot, of: count.of, sold: count.count };
  if (cut?.cutShort) return cut.guess === null ? { ...base, demand: null, mark: "unknown" } : { ...base, demand: cut.guess, mark: "fixed" };
  // A dish's lost orders are already inside A1's guess, so a whole dish slot never adds them.
  if (count.of === "orders" && cut && cut.lost > 0) return { ...base, demand: count.count + cut.lost, mark: "with_lost" };
  return { ...base, demand: count.count, mark: "sold" };
}
