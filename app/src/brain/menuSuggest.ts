// 11-S08: one plain suggestion per dish. A price is only ever suggested to the owner, never set.
import type { MenuParams } from "./menu.params";
import type { MenuKind } from "./menuKinds";

export type MenuSay = "try_price" | "fix_the_food" | "think_of_dropping" | "show_it_more" | "keep" | "wait";

export function menuSuggest(d: { dishId: string; kind: MenuKind; pricePaise: number; score: number | null }, params: MenuParams): { dishId: string; say: MenuSay; pricePaise?: number; ruleVersion: string } {
  const say = (s: MenuSay) => ({ dishId: d.dishId, say: s, ruleVersion: params.version });
  switch (d.kind) {
    case "star": return say("keep");
    case "puzzle": return say("show_it_more");
    case "weak": return say("think_of_dropping");
    case "too_few": case "no_cost": return say("wait");
    case "workhorse": {
      if (d.score === null) return say("wait");
      if (d.score < params.goodScore) return say("fix_the_food");
      const step = params.priceRoundPaise;
      const tryPaise = Math.floor((d.pricePaise * (1 + params.maxPriceStepShare)) / step) * step;
      return tryPaise > d.pricePaise ? { ...say("try_price"), pricePaise: tryPaise } : say("keep");
    }
  }
}
