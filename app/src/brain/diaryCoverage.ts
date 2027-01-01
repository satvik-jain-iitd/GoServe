// F2-S13: how full the diary is, per kind, over a list of ended orders. An order counts once per kind.
import type { DecisionKind, DecisionLine } from "./diary";
import { versionParts } from "./params";

export type DiaryCoverageRow = {
  kind: DecisionKind;
  orders: number;
  lines: number;           // orders with at least one line
  withOutcome: number;     // orders with a line that has an outcome
  versionUnknown: number;  // orders whose lines all say "@unknown"
  full: number;            // orders with a line that has a known version and an outcome
  share: number | null;    // full / orders; null when there are no orders
  missing: string[];       // orders with no line
};

const known = (v: string) => typeof versionParts(v)?.n === "number";

export function diaryCoverage(
  orderIds: string[],
  lines: DecisionLine[],
  kinds: DecisionKind[] = ["rider_choice", "promise", "kitchen_pick", "ready_time"],
): DiaryCoverageRow[] {
  const orders = new Set(orderIds);
  return kinds.map((kind) => {
    const byOrder = new Map<string, DecisionLine[]>();
    for (const l of lines) {
      if (l.kind !== kind || !l.orderId || !orders.has(l.orderId)) continue;
      byOrder.set(l.orderId, [...(byOrder.get(l.orderId) ?? []), l]);
    }
    const groups = [...byOrder.values()];
    const full = groups.filter((g) => g.some((l) => l.outcome && known(l.ruleVersion))).length;
    return {
      kind,
      orders: orders.size,
      lines: byOrder.size,
      withOutcome: groups.filter((g) => g.some((l) => l.outcome)).length,
      versionUnknown: groups.filter((g) => g.every((l) => versionParts(l.ruleVersion)?.n === "unknown")).length,
      full,
      share: orders.size ? full / orders.size : null,
      missing: [...orders].filter((id) => !byOrder.has(id)),
    };
  });
}
