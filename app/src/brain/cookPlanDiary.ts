// 5-S09: the day's plan as diary lines, one per dish that has a cook line. The id has no time in it,
// so a second run for the same kitchen, day and dish cannot add a second line (not diaryLineId of F2-S03).
import type { CookPlanChose, CookPlanSeen } from "./cookPlan";
import { diaryLine, isDiaryRefused, type Decision, type DecisionLine } from "./diary";
import type { IstDay } from "./time";

export const cookPlanLineId = (kitchenId: string, day: IstDay, dishId: string): string => `cook_plan:${kitchenId}:${day}:${dishId}`;

export function cookPlanLinesOf(seen: CookPlanSeen, d: Decision<CookPlanChose>): { lines: DecisionLine[]; refused: string[] } {
  const lines: DecisionLine[] = [], refused: string[] = [];
  for (const dish of seen.dishes) {
    const mine = d.chose.lines.filter((l) => l.dishId === dish.dishId);
    if (!mine.length) continue;
    const line = diaryLine({
      id: cookPlanLineId(seen.kitchenId, seen.day, dish.dishId), kind: "cook_plan", at: seen.now, kitchenId: seen.kitchenId,
      seen: { now: seen.now, day: seen.day, kitchenId: seen.kitchenId, potLimit: seen.potLimit, card: dish.card, demand: dish.demand },
      ruleVersion: d.ruleVersion,
      chose: { basis: d.chose.basis, dishId: dish.dishId, lines: mine, clashes: d.chose.clashes.filter((c) => c.dishes.includes(dish.dishName)) },
    });
    if (isDiaryRefused(line)) refused.push(line.refused);
    else lines.push(line);
  }
  return { lines, refused };
}
