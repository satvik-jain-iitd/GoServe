// F3-S05: an order the rider closed without the door code is marked (web admin_deliver_without_code_v1
// writes order.delivered_without_code). Its delivered time is a tap, not a stamp.
import { healthBaseOf, healthFinding, type HealthFinding, type HealthOrder } from "./health";
import type { HealthParams } from "./health.params";

export const healthClosedWithoutCode = (order: HealthOrder, params: HealthParams): HealthFinding[] =>
  order.status === "delivered" && order.closedWithoutCode ? [healthFinding("closed_without_code", healthBaseOf(order, params))] : [];
