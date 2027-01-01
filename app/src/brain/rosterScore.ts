// A4-S10: score the roster in hindsight: the riders the rule would have asked for, given the orders that really turned Ready,
// against the riders really online (architecture.md 5.4). A gap under rightGap is right. A ledger hole cannot be scored.
import type { RiderLedgerRow } from "./riderLedger";
import { ridersNeeded } from "./roster";
import type { RosterParams } from "./roster.params";
import { slotOf, type SlotKey } from "./time";

/** verdict: 'right' | 'short by N' | 'over by N' | 'cannot say'. */
export type RosterVerdict = { slot: SlotKey; needHindsight: number | null; online: number | null; verdict: string };

export function scoreRosterSlot(row: RiderLedgerRow, params: RosterParams): RosterVerdict {
  if (row.hole) return { slot: row.slot, needHindsight: null, online: row.ridersOnline, verdict: "cannot say" };
  const need = ridersNeeded({ now: slotOf(row.slot).from, slot: row.slot, open: true, ordersExpected: row.ordersReady, tripMin: params.tripMin }, params).chose.riders;
  const online = row.onlineMin / 60;
  const gap = Math.round((online - need) * 10) / 10;
  const verdict = Math.abs(gap) < params.rightGap ? "right" : gap < 0 ? `short by ${String(-gap)}` : `over by ${String(gap)}`;
  return { slot: row.slot, needHindsight: need, online: Math.round(online * 100) / 100, verdict };
}

/** '<right> of <n> right, <short> short, <over> over'; n counts every verdict given, 'cannot say' too. */
export function scoreRosterDay(verdicts: readonly RosterVerdict[]): string {
  const n = (p: string) => verdicts.filter((v) => v.verdict.startsWith(p)).length;
  return `${n("right")} of ${verdicts.length} right, ${n("short")} short, ${n("over")} over`;
}
