// 11-S27: the before and after sides of one price change. Before is [from, changeAt), after is [changeAt, to).
import { menuOpenMinutesOf } from "./menuOpenMinutes";
import type { MenuSide } from "./menuPriceCheck";
import type { MenuSaleLine } from "./menuWindow";
import type { IsoTime } from "./time";

type Span = { from: IsoTime; to: IsoTime };

function side(dishId: string, span: Span, lines: readonly MenuSaleLine[], slots: readonly Span[], off: readonly Span[]): MenuSide {
  const s = Date.parse(span.from), e = Date.parse(span.to);
  const inside = (at: IsoTime) => s <= Date.parse(at) && Date.parse(at) < e;
  const plates = lines.filter((l) => l.dishId === dishId && inside(l.placedAt)).reduce((n, l) => n + l.plates, 0);
  const cut = slots
    .map((x) => ({ from: Date.parse(x.from) < s ? span.from : x.from, to: Date.parse(x.to) > e ? span.to : x.to }))
    .filter((x) => Date.parse(x.from) < Date.parse(x.to));
  return { plates, ...menuOpenMinutesOf(cut, off) };
}

export function menuPriceSidesOf(q: { dishId: string; changeAt: IsoTime; from: IsoTime; to: IsoTime }, lines: readonly MenuSaleLine[], slots: readonly Span[], offWindows: readonly Span[]): { before: MenuSide; after: MenuSide } {
  return {
    before: side(q.dishId, { from: q.from, to: q.changeAt }, lines, slots, offWindows),
    after: side(q.dishId, { from: q.changeAt, to: q.to }, lines, slots, offWindows),
  };
}
