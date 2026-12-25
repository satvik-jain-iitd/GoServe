// 12-S03: is this photo fresh and for this order. A photo after the handover is not proof of it.
import { PACK_PHOTO_PARAMS, type PackPhotoParams } from "./packPhoto.params";
import { minutesBetween } from "./time";

export type PackFreshAnswer = "ok" | "stale" | "wrong_order" | "too_small" | "too_big";

export function packFresh(photo: { orderId: string; takenAt: string; widthPx: number; bytes: number }, handover: { orderId: string; at: string }, params: PackPhotoParams = PACK_PHOTO_PARAMS): PackFreshAnswer {
  if (photo.orderId !== handover.orderId) return "wrong_order";
  if (!(photo.widthPx >= params.minWidth)) return "too_small";
  if (!(photo.bytes <= params.maxBytes)) return "too_big";
  const m = minutesBetween(photo.takenAt, handover.at);
  return m >= 0 && m <= params.freshMinutes ? "ok" : "stale"; // NaN (a bad time) is stale too
}
