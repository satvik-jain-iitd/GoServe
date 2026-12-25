// F5-S05: what came in, the share of delivered orders that kept the promised time. The words are drafts for the owner.
import type { BriefLine, BriefMark } from "./brief";
import type { BriefParams } from "./brief.params";
import type { OrderRow } from "./orderRow";

/** No line when nothing was delivered; a null read gives no line, because the orders line already says so. */
export function briefPromiseLines(rows: OrderRow[] | null, p: BriefParams): BriefLine[] {
  const delivered = (rows ?? []).filter((r) => !r.synthetic && r.status === "delivered");
  if (delivered.length === 0) return [];
  const judged = delivered.filter((r) => r.keptPromise !== null);
  if (judged.length === 0) return [{ text: "Promise times were not saved.", mark: "bad" }];
  const kept = judged.filter((r) => r.keptPromise).length;
  const share = kept / judged.length;
  const mark: BriefMark = share < p.keptBad ? "bad" : share < p.keptWatch ? "watch" : "ok";
  let text = `${kept} of ${judged.length} delivered on time (${Math.round(share * 100)}%).`;
  if (mark === "bad") {
    const latest = Math.max(0, ...judged.map((r) => r.lateMin ?? 0));
    if (latest > 0) text += ` The latest was ${Math.round(latest)} minutes late.`;
  }
  return [{ text, mark }];
}
