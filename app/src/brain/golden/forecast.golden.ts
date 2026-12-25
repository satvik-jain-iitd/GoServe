// 1-S15: golden v0 of the forecast, 11 Dec 2026, made up: 6 weeks of one kitchen. Never change a row to fit a rule.
// Base demand 10 in every open hour. Three odd slots, written by hand: a cut-short slot, an unknown slot, a festival day.
// The expect block is worked by hand (see forecastGolden.test.ts), never copied from a run.
import type { ForecastCut } from "../forecastCut";
import type { ForecastScore } from "../forecastScore";
import type { ForecastSpecialDay } from "../forecastSpecial";
import { addDays, type IstDay, type SlotCount, type SlotKey } from "../time";

export type ForecastGolden = {
  kitchenId: "golden-k1"; madeUp: true; openHours: number[]; from: IstDay; to: IstDay; counts: SlotCount[];
  cuts: Record<SlotKey, ForecastCut>; specialDays: ForecastSpecialDay[]; replayDays: IstDay[]; expect: Record<"last_week@1" | "median_4wk@1", ForecastScore>;
};

const OPEN = [12, 13, 14, 19, 20, 21];
const FROM = "2026-10-30", TO = "2026-12-10", FESTIVAL = "2026-12-04", CUT = "2026-12-03T13";
const counts: SlotCount[] = [];
for (let d = FROM; d <= TO; d = addDays(d, 1)) {
  for (const h of OPEN) {
    const slot = `${d}T${String(h).padStart(2, "0")}`;
    counts.push({ kitchenId: "golden-k1", slot, of: "orders", count: d === FESTIVAL ? 30 : slot === CUT ? 4 : 10 });
  }
}
const replayDays: IstDay[] = [];
for (let d = "2026-12-04"; d <= TO; d = addDays(d, 1)) replayDays.push(d);

export const FORECAST_GOLDEN: Readonly<ForecastGolden> = Object.freeze({
  kitchenId: "golden-k1" as const,
  madeUp: true as const,
  openHours: OPEN,
  from: FROM,
  to: TO,
  counts,
  cuts: {
    [CUT]: { cutShort: true, guess: 10, lost: 0 },               // sold 4 in a cut-short hour; A1 guesses 10
    "2026-12-02T20": { cutShort: true, guess: null, lost: 0 },   // A1 cannot tell: unknown
  },
  specialDays: [{ day: FESTIVAL, city: "patna", kind: "festival" as const, name: "made-up festival", source: "made up for the golden set" }],
  replayDays,
  expect: {
    // 4 Dec misses 20 in 6 hours; 9 Dec T20 has no guess (2 Dec T20 is unknown); 10 Dec T13 uses the fixed 10, not the 4 sold.
    "last_week@1": { n: 41, dropped: 1, wape: 120 / 530, bias: -120 / 530, inBand: 35 / 41 },
    // 4 Dec misses 20 in 6 hours; 9 Dec T20 still has 3 of 4 weeks, so every slot has a guess.
    "median_4wk@1": { n: 42, dropped: 0, wape: 120 / 540, bias: -120 / 540, inBand: 36 / 42 },
  },
});
