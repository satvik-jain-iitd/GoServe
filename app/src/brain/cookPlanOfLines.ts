// 5-S25: rebuild the day's plan from its cook_plan diary lines, so a phone that opens late shows the 06:00 plan.
// ponytail: noCard and toOrder are only on the phone that made the plan; add a kitchen line for them if the owner misses them.
import type { CookClash } from "./cookClash";
import type { CookLine, CookPlanChose } from "./cookPlan";
import { cookPlanLineId } from "./cookPlanDiary";
import type { DecisionLine } from "./diary";
import type { IstDay } from "./time";

export function cookPlanOfLines(lines: DecisionLine[], kitchenId: string, day: IstDay): CookPlanChose | null {
  const head = cookPlanLineId(kitchenId, day, "");
  const mine = lines.filter((l) => l.kind === "cook_plan" && l.kitchenId === kitchenId && l.id.startsWith(head));
  if (!mine.length) return null;
  const cook: CookLine[] = [];
  const clashes = new Map<string, CookClash>();
  for (const l of mine) {
    cook.push(...((l.chose.lines as CookLine[] | undefined) ?? []));
    for (const c of (l.chose.clashes as CookClash[] | undefined) ?? []) if (!clashes.has(c.from + c.to)) clashes.set(c.from + c.to, c);
  }
  cook.sort((a, b) => Date.parse(a.startBy) - Date.parse(b.startBy) || a.dishName.localeCompare(b.dishName));
  return {
    basis: "forecast", lines: cook, clashes: [...clashes.values()].sort((a, b) => Date.parse(a.from) - Date.parse(b.from)),
    limitKnown: mine.some((l) => typeof l.seen.potLimit === "number"), noCard: [], toOrder: [],
  };
}
