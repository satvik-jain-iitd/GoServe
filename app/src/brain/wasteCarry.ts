// Epic 6 (6-S09): what was carried in from the last count. Only kept food carries, and only for params.keptCarryDays days.
import { addDays, type IstDay } from "./time";
import type { WasteParams } from "./waste.params";
import { wasteLatestLines } from "./wasteLatest";
import type { WasteLine } from "./wasteLine";

/** Plates of a dish kept from an earlier day. The lines are of one kitchen (the read of 6-S16 filters by kitchen). */
export function wasteCarry(lines: readonly WasteLine[], dishId: string, day: IstDay, params: WasteParams): number {
  const latest = wasteLatestLines(lines.filter((l) => l.dishId === dishId));
  for (let n = 1; n <= params.keptCarryDays; n++) {
    const l = latest.find((x) => x.day === addDays(day, -n));
    if (l) return l.went === "kept" ? l.left : 0;
  }
  return 0;
}
