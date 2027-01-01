// 12-S02: the storage path of a packed-food photo, made only of ids and the India day, never a name.
// The India day is as web day numbers: created_at at time zone 'Asia/Kolkata' (MA/0017_day_numbers.sql:5, d7bd1305).
import { istDayOf, type IsoTime } from "./time";

const PACK_ID = /^[A-Za-z0-9-]+$/;

export function packPathOf(kitchenId: string, orderId: string, n: number, at: IsoTime): string | { refused: "bad_id" | "bad_number" } {
  if (!PACK_ID.test(kitchenId) || !PACK_ID.test(orderId)) return { refused: "bad_id" };
  if (!Number.isInteger(n) || n < 1 || n > 10) return { refused: "bad_number" };
  return `pack/${kitchenId}/${istDayOf(at)}/${orderId}-${n}.jpg`;
}
