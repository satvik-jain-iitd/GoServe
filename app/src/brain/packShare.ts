// 12-S05: the share of handed-over orders with a fresh photo, for one kitchen and one India day.
import { packFresh } from "./packFresh";
import type { PackPhoto } from "./packPhoto";
import { PACK_PHOTO_PARAMS, type PackPhotoParams } from "./packPhoto.params";
import { istDayOf } from "./time";

export type PackShare = { handed: number; withPhoto: number; skipped: number; none: number; share: number | null };

/** Each order once. A stale photo is not a photo. A photo record with no width or bytes counts them as 0, so the caller must fill them. */
export function packShareOf(handovers: { orderId: string; kitchenId: string; at: string }[], records: PackPhoto[], q: { kitchenId: string; day: string }, params: PackPhotoParams = PACK_PHOTO_PARAMS): PackShare {
  const day = new Map<string, { orderId: string; at: string }>();
  for (const h of handovers) if (h.kitchenId === q.kitchenId && istDayOf(h.at) === q.day) day.set(h.orderId, h);
  const out: PackShare = { handed: day.size, withPhoto: 0, skipped: 0, none: 0, share: null };
  for (const h of day.values()) {
    const mine = records.filter((r) => r.orderId === h.orderId);
    const fresh = mine.some((r) => !r.skipped && packFresh({ orderId: r.orderId, takenAt: r.takenAt, widthPx: r.widthPx ?? 0, bytes: r.bytes ?? 0 }, h, params) === "ok");
    if (fresh) out.withPhoto++;
    else if (mine.some((r) => r.skipped)) out.skipped++;
    else out.none++;
  }
  if (out.handed > 0) out.share = Math.round((out.withPhoto / out.handed) * 100) / 100;
  return out;
}
