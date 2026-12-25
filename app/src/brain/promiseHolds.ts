// 3-S06: count each time the server's live number had to hold: it went up, or went blank while the order was open.
// Web app/src/lib/eta.ts holdView (d7bd1305) holds such a number on the screen; this logs where it happens, by step.
// ponytail: counts the server's number only, not the screen's countdown; add that when F1 keeps the minute the screen drew.
import type { ShownLine } from "./shownLine";
import type { IsoTime } from "./time";

export type PromiseHold = { orderId: string; kind: "rise" | "blank"; status: string; at: IsoTime; byMin?: number };

const CLOSED = new Set(["delivered", "cancelled"]);

export function promiseHolds(lines: readonly ShownLine[]): PromiseHold[] {
  const by = new Map<string, ShownLine[]>();
  for (const l of lines) by.set(l.orderId, [...(by.get(l.orderId) ?? []), l]);
  const out: PromiseHold[] = [];
  for (const id of [...by.keys()].sort()) {
    let last: number | null = null;
    for (const l of by.get(id)!.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
      if (l.low === null) {
        if (last !== null && !CLOSED.has(l.status)) out.push({ orderId: id, kind: "blank", status: l.status, at: l.at });
        continue;
      }
      if (last !== null && l.low > last) out.push({ orderId: id, kind: "rise", status: l.status, at: l.at, byMin: l.low - last });
      last = l.low;
    }
  }
  return out;
}
