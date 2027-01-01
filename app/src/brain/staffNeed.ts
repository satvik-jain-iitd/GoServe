// 10-S11: kitchen staff needed for one hour: a floor plus a step (industry row 4).
// The caller reads the forecast of epic 1 (SlotForecast.mid); this file never forecasts.
import type { AutopilotParams } from "./autopilot.params";
import type { Decision } from "./diary";
import type { IsoTime, SlotKey } from "./time";

export type StaffNeedSeen = { now: IsoTime; kitchenId: string; slot: SlotKey; open: boolean; ordersExpected: number | null };
export type StaffNeedChose = { staff: number; basis: "forecast" | "closed" | "no forecast" };
export const STAFF_RULE = "staff";

export function staffNeed(seen: StaffNeedSeen, params: AutopilotParams): Decision<StaffNeedChose> {
  const ruleVersion = `${STAFF_RULE}_${params.version}`;
  if (!seen.open) return { chose: { staff: 0, basis: "closed" }, ruleVersion };
  const n = seen.ordersExpected;
  if (n === null || !Number.isFinite(n) || n < 0) return { chose: { staff: params.minCrew, basis: "no forecast" }, ruleVersion };
  return { chose: { staff: Math.max(params.minCrew, Math.ceil(n / params.ordersPerStaffHour)), basis: "forecast" }, ruleVersion };
}
