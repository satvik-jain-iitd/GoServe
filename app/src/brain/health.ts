// F3-S01: one shape for every data health finding, and which time uses which steps.
// A finding names its check, the params version that made it, and the uses it spoils.
// A finding that spoils nothing is a note: the row can still teach.

export type HealthStep = "placed" | "accepted" | "preparing" | "ready" | "picked_up" | "arriving" | "delivered";
export const HEALTH_STEPS: readonly HealthStep[] = Object.freeze(["placed", "accepted", "preparing", "ready", "picked_up", "arriving", "delivered"]);

export type HealthUse = "cook_time" | "ride_time" | "door_time" | "total_time" | "rider_track" | "decision_line";
export const HEALTH_USES: readonly HealthUse[] = Object.freeze(["cook_time", "ride_time", "door_time", "total_time", "rider_track", "decision_line"]);

export const HEALTH_ORDER_CHECKS = Object.freeze([
  "missing_step", "out_of_order", "ready_at_pickup", "arriving_at_door", "cook_too_short", "closed_without_code",
  "no_pings", "ping_gap", "weak_accuracy", "accuracy_missing", "ping_jump",
] as const);
export type HealthCheckName = (typeof HEALTH_ORDER_CHECKS)[number] | "no_outcome";

/** missing_step and out_of_order spoil nothing here: their checks pass the spoils of the steps they hit. */
export const HEALTH_SPOILS: Readonly<Record<HealthCheckName, readonly HealthUse[]>> = Object.freeze({
  missing_step: [], out_of_order: [],
  ready_at_pickup: ["cook_time"], cook_too_short: ["cook_time"],
  arriving_at_door: ["ride_time", "door_time"],
  closed_without_code: ["door_time", "total_time"],
  no_pings: ["rider_track"], ping_gap: ["rider_track"], weak_accuracy: ["rider_track"], ping_jump: ["rider_track"],
  accuracy_missing: [],
  no_outcome: ["decision_line"],
});

export type HealthTimeUse = "cook_time" | "ride_time" | "door_time" | "total_time";
export const HEALTH_STEP_USES: Readonly<Record<HealthTimeUse, readonly [HealthStep, HealthStep]>> = Object.freeze({
  cook_time: ["accepted", "ready"],
  ride_time: ["picked_up", "arriving"],
  door_time: ["arriving", "delivered"],
  total_time: ["placed", "delivered"],
});

/** Every use whose pair of steps holds this step, in HEALTH_USES order. */
export const healthUsesOfStep = (step: HealthStep): HealthUse[] =>
  HEALTH_USES.filter((u) => (HEALTH_STEP_USES as Record<string, readonly HealthStep[] | undefined>)[u]?.includes(step));

/** Counts, seconds, metres, km/h, step names. Never a place, a phone, a name or a rider id. */
export type HealthDetail = Record<string, number | string>;

export type HealthFinding = {
  check: HealthCheckName; checkVersion: string; day: string;
  orderId?: string; kitchenId?: string; lineId?: string;
  spoils: HealthUse[]; teach: boolean; detail: HealthDetail;
};
export type HealthFindingBase = { checkVersion: string; day: string; orderId?: string; kitchenId?: string; lineId?: string };

export type HealthPing = { at: string; lat: number; lng: number; accuracyM?: number | null };
/** pings null means the pings were not read. */
export type HealthOrder = {
  orderId: string; kitchenId: string; day: string; status: "delivered" | "cancelled";
  steps: Partial<Record<HealthStep, string>>; closedWithoutCode: boolean; synthetic: boolean; pings: HealthPing[] | null;
};

const isCheck = (c: string): c is HealthCheckName => Object.prototype.hasOwnProperty.call(HEALTH_SPOILS, c);

/** Makes a finding. Throws on an unknown check. teach is true only when it spoils nothing. */
export function healthFinding(check: string, base: HealthFindingBase, detail: HealthDetail = {}, spoils?: readonly HealthUse[]): HealthFinding {
  if (!isCheck(check)) throw new Error(`unknown health check: ${check}`);
  const list = [...(spoils ?? HEALTH_SPOILS[check])];
  const out: HealthFinding = { check, checkVersion: base.checkVersion, day: base.day, spoils: list, teach: list.length === 0, detail: { ...detail } };
  if (base.orderId !== undefined) out.orderId = base.orderId;
  if (base.kitchenId !== undefined) out.kitchenId = base.kitchenId;
  if (base.lineId !== undefined) out.lineId = base.lineId;
  return out;
}

/** The base of every finding about one order: the params version, its day, its order and its kitchen. */
export const healthBaseOf = (order: HealthOrder, params: { version: string }): HealthFindingBase =>
  ({ checkVersion: params.version, day: order.day, orderId: order.orderId, kitchenId: order.kitchenId });
