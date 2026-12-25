// F5-S04: what came in, one line per kitchen, with the same day a week before beside it
// (web d7bd1305: MA/0017_day_numbers.sql:4-16 counts orders, delivered, cancelled per kitchen per India day).
// The words are plain drafts; they wait for the owner's yes.
import type { BriefLine } from "./brief";
import type { OrderRow } from "./orderRow";

const briefCountByKitchen = (rows: OrderRow[]) => {
  const m = new Map<string, { all: number; delivered: number; cancelled: number }>();
  for (const r of rows) {
    if (r.synthetic) continue;
    const c = m.get(r.kitchenId) ?? { all: 0, delivered: 0, cancelled: 0 };
    c.all++;
    if (r.status === "delivered") c.delivered++;
    if (r.status === "cancelled") c.cancelled++;
    m.set(r.kitchenId, c);
  }
  return m;
};

// ponytail: the mark is always ok; a drop against last week gets a mark when the pilot shows what a normal drop is.
export function briefOrderLines(rows: OrderRow[] | null, weekBefore: OrderRow[] | null, names: Readonly<Record<string, string>> | null): BriefLine[] {
  if (rows === null) return [{ text: "Orders could not be read.", mark: "bad" }];
  const now = briefCountByKitchen(rows);
  if (now.size === 0) return [{ text: "No order came in.", mark: "watch" }];
  const before = weekBefore === null ? null : briefCountByKitchen(weekBefore);
  return [...now.entries()]
    .sort(([a, x], [b, y]) => y.all - x.all || (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, c]) => {
      const last = before === null ? "last week not read" : `last week ${before.get(k)?.all ?? 0}`;
      return { text: `${names?.[k] ?? k}: ${c.all} orders (${last}). ${c.delivered} delivered, ${c.cancelled} cancelled.`, mark: "ok" as const };
    });
}
