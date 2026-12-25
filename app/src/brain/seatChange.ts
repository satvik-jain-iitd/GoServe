// F4-S16: change a seat. Every change is a new version with who and when; decide needs the gate, the golden set and the owner's yes.
// Web origin/main d7bd1305: app/supabase/migrations/0031_decision_engine.sql:20-35 (each change is a new params row with who).
// Turning off is not here: it is seatOff (F4-S17), which needs no check.
import type { DecisionKind } from "./diary";
import { seatKeyOf, seatRowOf, type OwnerYes, type Seat, type SeatRow } from "./seat";
import type { SeatGate } from "./seatGate";

export type SeatChange = { kind: DecisionKind; kitchenId: string; mode: "shadow" | "decide"; adviser: string; dailyCap: number; by: string; at: string };
export type SeatChecks = { card: { ok: boolean }; golden: { pass: boolean } | null; gate: SeatGate | null; yes: OwnerYes | null };

/** Never changes the rows that came in. */
export function seatChange(
  rows: SeatRow[],
  change: SeatChange,
  checks: SeatChecks,
): { ok: true; row: SeatRow } | { ok: false; why: "one_kitchen_at_a_time" | "card_not_accepted" | "golden_not_passed" | "gate_not_passed" | "needs_owner_yes" } {
  if (!change.kitchenId.trim()) return { ok: false, why: "one_kitchen_at_a_time" };
  if (!checks.card.ok) return { ok: false, why: "card_not_accepted" };
  const value: Seat = { ...change };
  if (change.mode === "decide") {
    if (!checks.golden?.pass) return { ok: false, why: "golden_not_passed" };
    if (!checks.gate?.pass) return { ok: false, why: "gate_not_passed" };
    if (!checks.yes || !checks.yes.note.trim()) return { ok: false, why: "needs_owner_yes" };
    value.yes = { ...checks.yes };
  }
  const version = (seatRowOf(rows, change.kind, change.kitchenId)?.version ?? 0) + 1;
  return { ok: true, row: { key: seatKeyOf(change.kind, change.kitchenId), version, value, created_at: change.at } };
}
