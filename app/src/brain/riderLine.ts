// 4-S15: a diary line for a rider choice. The picture is kept word for word; no clock, no chance.
import type { Decision, DecisionLine } from "./diary";
import type { RiderPicture } from "./riderPicture";
import { riderNoneReason } from "./riderNoneReason";
import type { RiderChose } from "./riderRule";

export function riderChoiceLine(o: { id: string; picture: RiderPicture; decision: Decision<RiderChose>; shadow?: DecisionLine["shadow"] }): DecisionLine {
  const p = o.picture;
  const chose: Record<string, unknown> = { riderId: o.decision.chose.riderId };
  if (chose.riderId === "none") {
    const why = riderNoneReason(p);
    if (why) chose.reason = why.reason;
  }
  const line: DecisionLine = {
    id: o.id, kind: "rider_choice", at: p.now, orderId: p.orderId, kitchenId: p.kitchenId,
    seen: JSON.parse(JSON.stringify(p)), ruleVersion: o.decision.ruleVersion, chose,
  };
  if (o.shadow) line.shadow = JSON.parse(JSON.stringify(o.shadow));
  return line;
}
