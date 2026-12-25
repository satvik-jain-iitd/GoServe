// F1-S05: one fixed shape for each delivery time a customer's screen showed (web order_tracking eta_* columns, d7bd130).
import { isIsoTime, type IsoTime } from "./time";

/** The tracking row as the server keeps it. Other columns (the rider's place) may ride along; they never reach the line. */
export type ShownRow = { order_id: string; updated_at: IsoTime; status: string; eta_lo_min: number | null; eta_hi_min: number | null; eta_floor_min: number | null; eta_late: boolean | null };
/** One shown time. `low` null means the screen showed no number then. */
export type ShownLine = { orderId: string; at: IsoTime; status: string; low: number | null; high: number | null; floor: number | null; late: boolean; surface: "live" };

/** The line, or null when the time is not ISO or the low end is above the high end. */
export function shownLine(r: ShownRow): ShownLine | null {
  if (!isIsoTime(r.updated_at)) return null;
  if (r.eta_lo_min !== null && r.eta_hi_min !== null && r.eta_lo_min > r.eta_hi_min) return null;
  return { orderId: r.order_id, at: r.updated_at, status: r.status, low: r.eta_lo_min, high: r.eta_hi_min, floor: r.eta_floor_min, late: !!r.eta_late, surface: "live" };
}
