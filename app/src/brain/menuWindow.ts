// 11-S02: plates and money of each dish in a window, and each dish's share of all plates.
import type { IsoTime } from "./time";

/** One dish line of one order, with the price the customer paid for one plate. */
export type MenuSaleLine = { kitchenId: string; placedAt: IsoTime; dishId: string; plates: number; pricePaise: number };
/** A dish's window: plates, paise (plates x price, line by line) and its share of all plates (not rounded). */
export type MenuDishTotal = { dishId: string; plates: number; paise: number; share: number };

const good = (n: number) => Number.isFinite(n) && n > 0;

/** Dishes in menu order (a menu dish with no line shows 0), then sold dishes not on the menu. Bad lines are listed, never added. */
export function menuWindowOf(lines: readonly MenuSaleLine[], menuDishIds: readonly string[]): { dishes: MenuDishTotal[]; badLines: MenuSaleLine[] } {
  const totals = new Map<string, MenuDishTotal>();
  const add = (dishId: string) => totals.get(dishId) ?? totals.set(dishId, { dishId, plates: 0, paise: 0, share: 0 }).get(dishId)!;
  menuDishIds.forEach(add);
  const badLines: MenuSaleLine[] = [];
  let all = 0;
  for (const l of lines) {
    if (!good(l.plates) || !good(l.pricePaise)) { badLines.push(l); continue; }
    const d = add(l.dishId);
    d.plates += l.plates;
    d.paise += l.plates * l.pricePaise;
    all += l.plates;
  }
  const dishes = [...totals.values()].map((d) => ({ ...d, share: all > 0 ? d.plates / all : 0 }));
  return { dishes, badLines };
}
