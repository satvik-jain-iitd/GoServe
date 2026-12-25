// 12-S01, 12-S18: the shape of one packed-food photo record. Ids and numbers only, never a person.
// Only kitchen or rider may take it: web staff roles are kitchen, owner, staff and a rider lives in riders
// (platform_backend origin/main d7bd1305: app/supabase/migrations/0012_staff_role.sql:2, 0013_city_model.sql:37).
import { PACK_PHOTO_PARAMS, type PackPhotoParams } from "./packPhoto.params";

export type PackRole = "kitchen" | "rider";
export const PACK_PHOTO_RECORD_VERSION = "pack_photo_record@1";
export type PackPhoto = { orderId: string; kitchenId: string; takenAt: string; role: PackRole; path: string | null; bagCount: number | null; widthPx: number | null; bytes: number | null; skipped: boolean; version: typeof PACK_PHOTO_RECORD_VERSION };
export type PackPhotoRefused = { refused: "bad_role" | "bad_bag_count" | "bad_id" };

const isRole = (r: string): r is PackRole => r === "kitchen" || r === "rider";

/** The checks a photo and a Skip share: the role first, then the ids. */
function packWhoCheck(role: string, orderId: string, kitchenId: string): PackPhotoRefused | null {
  if (!isRole(role)) return { refused: "bad_role" };
  if (!orderId || !kitchenId) return { refused: "bad_id" };
  return null;
}

export function packPhoto(input: { orderId: string; kitchenId: string; takenAt: string; role: string; path: string; bagCount: number; widthPx: number; bytes: number }, params: PackPhotoParams = PACK_PHOTO_PARAMS): PackPhoto | PackPhotoRefused {
  const { orderId, kitchenId, takenAt, role, path, bagCount, widthPx, bytes } = input;
  const bad = packWhoCheck(role, orderId, kitchenId);
  if (bad) return bad;
  if (!Number.isInteger(bagCount) || bagCount < params.minBags || bagCount > params.maxBags) return { refused: "bad_bag_count" };
  // A new object with only the ten keys: the input is never spread, so no extra key can slip in.
  return { orderId, kitchenId, takenAt, role: role as PackRole, path, bagCount, widthPx, bytes, skipped: false, version: PACK_PHOTO_RECORD_VERSION };
}

/** 12-S18: a Skip is a record with no photo, so the share of orders with a photo can count it. */
export function packSkip(input: { orderId: string; kitchenId: string; at: string; role: string }): PackPhoto | PackPhotoRefused {
  const { orderId, kitchenId, at, role } = input;
  const bad = packWhoCheck(role, orderId, kitchenId);
  if (bad) return bad;
  return { orderId, kitchenId, takenAt: at, role: role as PackRole, path: null, bagCount: null, widthPx: null, bytes: null, skipped: true, version: PACK_PHOTO_RECORD_VERSION };
}
