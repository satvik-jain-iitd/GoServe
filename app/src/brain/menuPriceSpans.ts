// 11-S03: the prices of one dish as spans of time, so a price change is judged on the days of each price.
import type { ChangeLine } from "./changeLine";
import { factAt } from "./factAt";
import type { IsoTime } from "./time";

export type MenuPriceSpan = { from: IsoTime; to: IsoTime; pricePaise: number };
export type MenuPriceAsk = { dishId: string; from: IsoTime; to: IsoTime; startPrice: number | null };

/** Spans over [from, to). The first price is startPrice, else what factAt reads at `from`. Null when no price is known. */
export function menuPriceSpansOf(changes: readonly ChangeLine[], q: MenuPriceAsk): MenuPriceSpan[] | null {
  const mine = changes.filter((l) => l.thing === "dish" && l.id === q.dishId && l.field === "price_paise");
  const first = q.startPrice ?? factAt(mine, { thing: "dish", id: q.dishId, field: "price_paise", at: q.from, logStart: q.from });
  if (typeof first !== "number") return null;
  const from = Date.parse(q.from), to = Date.parse(q.to);
  const inside = mine.filter((l) => Date.parse(l.at) > from && Date.parse(l.at) < to && typeof l.new === "number")
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const spans: MenuPriceSpan[] = [];
  let open = { from: q.from, pricePaise: first };
  for (const l of inside) {
    spans.push({ from: open.from, to: l.at, pricePaise: open.pricePaise });
    open = { from: l.at, pricePaise: l.new as number };
  }
  spans.push({ from: open.from, to: q.to, pricePaise: open.pricePaise });
  return spans;
}
