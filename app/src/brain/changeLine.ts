// F1-S02: one fixed shape for every change of a kitchen, a dish or a rider.
import { isIsoTime, type IsoTime } from "./time";

export type ChangeThing = "kitchen" | "dish" | "rider";
export type ChangeValue = string | number | boolean | null;
/** The fields that are written down, per thing. */
export const CHANGE_FIELDS: Readonly<Record<ChangeThing, readonly string[]>> = Object.freeze({
  kitchen: ["open", "opens_at", "closes_at"],
  dish: ["available", "price_paise"],
  rider: ["online"],
});
export type ChangeLine = { thing: ChangeThing; id: string; field: string; old: ChangeValue; new: ChangeValue; at: IsoTime; role: string };
export type ChangeLineInput = ChangeLine;

/** The line, or null when it is not a change: the same value, a field of another thing, or a time that is not ISO. */
export function changeLine(i: ChangeLineInput): ChangeLine | null {
  if (!CHANGE_FIELDS[i.thing]?.includes(i.field) || i.old === i.new || !isIsoTime(i.at)) return null;
  return { thing: i.thing, id: i.id, field: i.field, old: i.old, new: i.new, at: i.at, role: i.role };
}
