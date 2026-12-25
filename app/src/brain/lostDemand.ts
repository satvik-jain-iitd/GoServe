// A1-S01: one fixed shape for every order we could not take. Ids and numbers only: no name, phone, address or map point.
import { isIsoTime, type IsoTime } from "./time";

export type LostDemandKind = "sold_out" | "kitchen_closed" | "not_served" | "too_busy" | "paused" | "day_cap";
export const LOST_DEMAND_KINDS: readonly LostDemandKind[] = Object.freeze(["sold_out", "kitchen_closed", "not_served", "too_busy", "paused", "day_cap"]);
/** How far the customer got. A later stage is a stronger ask. */
export type LostDemandStage = "look" | "ask" | "bill" | "place";
export const LOST_DEMAND_STAGES: readonly LostDemandStage[] = Object.freeze(["look", "ask", "bill", "place"]);
export type LostDemandDish = { id: string; qty: number };
/** What an app sends. */
export type LostDemandAsk = { kind: LostDemandKind; stage: LostDemandStage; kitchenId: string | null; dishes: LostDemandDish[]; pin: string | null };
/** What the server keeps. `who` is a short code made by the server, never a login id. */
export type LostDemandLine = LostDemandAsk & { id: string; at: IsoTime; who?: string };
export type LostDemandRefused = { refused: string };

const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isDish = (d: unknown): d is LostDemandDish => {
  const x = d as LostDemandDish;
  return typeof d === "object" && d !== null && isText(x.id) && Number.isInteger(x.qty) && x.qty > 0;
};

/** The line, built key by key (never a spread, so nothing personal rides along), or why it is refused. Never throws. */
export function lostDemandLine(x: Record<string, unknown>): LostDemandLine | LostDemandRefused {
  const kitchenId = x.kitchenId ?? null;
  const pin = x.pin ?? null;
  if (!isText(x.id)) return { refused: "bad id" };
  if (!LOST_DEMAND_KINDS.includes(x.kind as LostDemandKind)) return { refused: "bad kind" };
  if (!LOST_DEMAND_STAGES.includes(x.stage as LostDemandStage)) return { refused: "bad stage" };
  if (!isIsoTime(x.at)) return { refused: "bad time" };
  if (kitchenId !== null && !isText(kitchenId)) return { refused: "bad kitchen" };
  if (pin !== null && !(typeof pin === "string" && /^[0-9]{6}$/.test(pin))) return { refused: "bad pin" };
  if (!Array.isArray(x.dishes) || !x.dishes.every(isDish)) return { refused: "bad dish" };
  if (x.kind === "sold_out" && x.dishes.length === 0) return { refused: "sold_out needs a dish" };
  const line: LostDemandLine = {
    id: x.id, kind: x.kind as LostDemandKind, stage: x.stage as LostDemandStage, kitchenId,
    dishes: x.dishes.map((d) => ({ id: d.id, qty: d.qty })), pin, at: x.at,
  };
  if (isText(x.who)) line.who = x.who;
  return line;
}
