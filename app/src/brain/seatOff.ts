// F4-S17: turn a seat off in one step. No check, no question: the undo is one new version (architecture.md 5.6).
import type { DecisionKind } from "./diary";
import { seatOf, seatRowOf, type Seat, type SeatRow } from "./seat";

/** A seat that is already off (or missing) gives back the same row (or null) and changes nothing. */
export function seatOff(rows: SeatRow[], kind: DecisionKind, kitchenId: string, by: string, at: string): { changed: boolean; row: SeatRow | null } {
  const now = seatRowOf(rows, kind, kitchenId);
  const seat = seatOf(rows, kind, kitchenId);
  if (!now || seat.mode === "off") return { changed: false, row: now };
  const { yes: _yes, ...rest } = seat;
  const value: Seat = { ...rest, mode: "off", adviser: null, by, at };
  return { changed: true, row: { key: now.key, version: now.version + 1, value, created_at: at } };
}
