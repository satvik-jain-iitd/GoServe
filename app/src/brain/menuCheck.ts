// 11-S22: the menu check, one row per menu dish, the whole rule in one pure call (architecture.md 2.7).
// Lines of a dish no longer on the menu are left out: it has no price to suggest from.
import type { DishCost } from "./dishCost";
import type { Decision } from "./diary";
import type { MenuParams } from "./menu.params";
import { menuKeptOf } from "./menuKept";
import { menuKindsOf, type MenuKind } from "./menuKinds";
import { menuRatingsSpread, type MenuRatingRow } from "./menuRatingsSpread";
import { menuFoodScoreOf } from "./menuScore";
import { menuSuggest, type MenuSay } from "./menuSuggest";
import { menuWindowOf, type MenuSaleLine } from "./menuWindow";
import type { IsoTime } from "./time";

export type MenuCheckSeen = { now: IsoTime; kitchenId: string; menu: { dishId: string; pricePaise: number }[]; lines: MenuSaleLine[]; costs: DishCost[]; ratings: MenuRatingRow[] };
export type MenuCheckRow = { dishId: string; plates: number; kind: MenuKind; keptPerPlate: number | null; score: number | null; ratings: number; say: MenuSay; tryPricePaise?: number };

const DAY_MS = 86_400_000;

export function menuCheck(seen: MenuCheckSeen, params: MenuParams): Decision<{ rows: MenuCheckRow[]; badLines: number }> {
  const end = Date.parse(seen.now), start = end - params.windowDays * DAY_MS;
  const onMenu = new Set(seen.menu.map((m) => m.dishId));
  const lines = seen.lines.filter((l) => onMenu.has(l.dishId) && start <= Date.parse(l.placedAt) && Date.parse(l.placedAt) <= end);
  const win = menuWindowOf(lines, [...onMenu]);
  const kept = menuKeptOf(lines, seen.costs);
  const plates = new Map(win.dishes.map((d) => [d.dishId, d.plates]));
  const keptOf = (id: string) => kept.byDish[id]?.keptPerPlate ?? null;
  const kinds = menuKindsOf(seen.menu.map((m) => ({ dishId: m.dishId, plates: plates.get(m.dishId) ?? 0, keptPerPlate: keptOf(m.dishId) })), params).kinds;
  const spread = menuRatingsSpread(seen.ratings);
  const rows = seen.menu.map((m, i): MenuCheckRow => {
    const food = spread.kitchenAvg === null ? null : menuFoodScoreOf(spread.byDish[m.dishId] ?? [], spread.kitchenAvg, params);
    const score = food?.score ?? null;
    const s = menuSuggest({ dishId: m.dishId, kind: kinds[i].kind, pricePaise: m.pricePaise, score }, params);
    const row: MenuCheckRow = { dishId: m.dishId, plates: plates.get(m.dishId) ?? 0, kind: kinds[i].kind, keptPerPlate: keptOf(m.dishId), score, ratings: food?.ratings ?? 0, say: s.say };
    if (s.pricePaise !== undefined) row.tryPricePaise = s.pricePaise;
    return row;
  });
  return { chose: { rows, badLines: win.badLines.length }, ruleVersion: params.version };
}
