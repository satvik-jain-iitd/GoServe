// F4-S04: who decides, for one decision at one kitchen. A seat row is a params row keyed "seat:<kind>:<kitchenId>".
// Web origin/main d7bd1305: ops/n8n/order/code/decide_engine.js:7-12 (unreadable means rules);
// app/supabase/migrations/0031_decision_engine.sql:14 (the latest version wins).
import type { DecisionKind } from "./diary";

/** off: the rule alone. shadow: a model watches. decide: a model decides. */
export type SeatMode = "off" | "shadow" | "decide";
export type OwnerYes = { by: string; at: string; note: string };
export type Seat = { kind: DecisionKind; kitchenId: string; mode: SeatMode; adviser: string | null; dailyCap: number; by: string; at: string; yes?: OwnerYes };
export type SeatRow = { key: string; version: number; value: unknown; created_at: string };

const SEAT_MODES: readonly string[] = ["off", "shadow", "decide"];

export function seatKeyOf(kind: DecisionKind, kitchenId: string): string {
  return `seat:${kind}:${kitchenId}`;
}

/** The newest row of this seat, or null. */
export function seatRowOf(rows: SeatRow[] | null, kind: DecisionKind, kitchenId: string): SeatRow | null {
  const key = seatKeyOf(kind, kitchenId);
  let best: SeatRow | null = null;
  for (const r of rows ?? []) if (r.key === key && (!best || r.version > best.version)) best = r;
  return best;
}

const str = (v: unknown, d: string): string => (typeof v === "string" ? v : d);

function yesOf(v: unknown): OwnerYes | undefined {
  if (!v || typeof v !== "object") return undefined;
  const y = v as Record<string, unknown>;
  return typeof y.by === "string" && typeof y.at === "string" ? { by: y.by, at: y.at, note: str(y.note, "") } : undefined;
}

/** The seat for this decision at this kitchen. Anything unreadable or odd is the off seat. Never throws. */
export function seatOf(rows: SeatRow[] | null, kind: DecisionKind, kitchenId: string): Seat {
  const off: Seat = { kind, kitchenId, mode: "off", adviser: null, dailyCap: 0, by: "system", at: "" };
  const v = seatRowOf(rows, kind, kitchenId)?.value;
  if (!v || typeof v !== "object") return off;
  const o = v as Record<string, unknown>;
  if (typeof o.mode !== "string" || !SEAT_MODES.includes(o.mode)) return off;
  const seat: Seat = {
    kind,
    kitchenId,
    mode: o.mode as SeatMode,
    adviser: typeof o.adviser === "string" ? o.adviser : null,
    dailyCap: typeof o.dailyCap === "number" && Number.isFinite(o.dailyCap) && o.dailyCap > 0 ? o.dailyCap : 0,
    by: str(o.by, "system"),
    at: str(o.at, ""),
  };
  const yes = yesOf(o.yes);
  if (yes) seat.yes = yes;
  return seat;
}
