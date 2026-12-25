// Epic 6 (6-S02): the waste ledger's numbers in one versioned place. The India day is not here: it comes from istDayOf (time.ts).
import { PARAMS_VERSION } from "./params";
import type { WasteFate } from "./wasteLine";

export type WasteParams = Readonly<{
  version: string;
  goal: number;
  lostFates: readonly WasteFate[];
  gapPlates: number;
  gapShare: number;
  minRankCooked: number;
  keptCarryDays: number;
}>;

export const WASTE_PARAMS: WasteParams = Object.freeze({
  version: "waste_ledger@1",
  goal: 0.08,          // left over below this share of what was there is the goal
  lostFates: Object.freeze(["thrown", "staff_meal", "given_away"] as WasteFate[]), // "kept" is never lost
  gapPlates: 3,        // a row off by more than this many plates is checked
  gapShare: 0.1,       // or off by more than this share of what was there
  minRankCooked: 10,   // a dish needs this many cooked plates in a week to be ranked
  keptCarryDays: 1,    // kept food carries this many days
});

const whole = (n: number) => Number.isInteger(n) && n >= 0;

/** The first problem with the numbers, in one plain line, or null. */
export function checkWasteParams(p: WasteParams): string | null {
  if (!PARAMS_VERSION.test(p.version)) return "version must look like waste_ledger@1";
  if (!(p.goal > 0 && p.goal < 1)) return "goal must be above 0 and below 1";
  if (!whole(p.gapPlates) || !whole(p.minRankCooked) || !whole(p.keptCarryDays)) return "gapPlates, minRankCooked and keptCarryDays must be whole, 0 or more";
  if (!(p.gapShare >= 0 && p.gapShare < 1)) return "gapShare must be 0 or more and below 1";
  return null;
}
