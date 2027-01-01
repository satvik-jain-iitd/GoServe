// A1-S07: looks, refusals and lost orders per slot (one India hour, F1-S19), kitchen, kind and dish.
import type { LostDemandKind } from "./lostDemand";
import type { LostDemandMarked } from "./lostDemandRecovered";
import { slotKeyOf, type SlotKey } from "./time";

export type LostDemandSlotRow = { kitchenId: string | null; slot: SlotKey; kind: LostDemandKind; dishId: string | null; looks: number; refused: number; lost: number };

/** look and ask add to looks; bill and place add to refused. Lost: refused and not recovered (the dish for sold_out, the kitchen for every other kind). A line with no dish goes to dishId null. */
export function lostDemandSlots(lines: readonly LostDemandMarked[]): LostDemandSlotRow[] {
  const rows = new Map<string, LostDemandSlotRow>();
  for (const l of lines) {
    const slot = slotKeyOf(l.at);
    const refused = l.stage === "bill" || l.stage === "place";
    const lost = refused && !(l.kind === "sold_out" ? l.dishRecovered : l.kitchenRecovered);
    const dishIds = l.dishes.length ? [...new Set(l.dishes.map((d) => d.id))] : [null];
    for (const dishId of dishIds) {
      const key = [slot, l.kitchenId ?? "", l.kind, dishId ?? ""].join("|");
      const r = rows.get(key) ?? { kitchenId: l.kitchenId, slot, kind: l.kind, dishId, looks: 0, refused: 0, lost: 0 };
      rows.set(key, r);
      if (refused) r.refused++; else r.looks++;
      if (lost) r.lost++;
    }
  }
  return [...rows.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, r]) => r);
}
