// 12-S09: the sealed-bag seat. packHandover (12-S04) always decides, in every seat mode; a model only watches.
// The decision is ready at once; the shadow is a promise the caller writes into the diary line later (kind "risk").
import type { Adviser, ShadowSlot } from "./adviser";
import type { Decision } from "./diary";
import { packHandover, type PackHandoverChose, type PackHandoverSeen } from "./packHandover";
import { PACK_PHOTO_PARAMS, PACK_SEAL_PARAMS, type PackPhotoParams, type PackSealParams } from "./packPhoto.params";
import type { PackSealChose, PackSealSeen } from "./packSeal";
import type { SeatMode } from "./seat";
import { shadowOf } from "./shadow";

const BAGS: readonly string[] = ["sealed", "open", "no_bag"];
const packSealValid = (c: PackSealChose) => BAGS.includes(c.bag) && typeof c.confidence === "number" && c.confidence >= 0 && c.confidence <= 1;

export function packSealSeat(
  seen: PackHandoverSeen & { photoPath: string | null },
  seat: { mode: SeatMode },
  adviser: Adviser<PackSealSeen, PackSealChose> | null,
  opts: { clock: () => number; sleep: (ms: number) => Promise<void>; personalKeys: readonly string[] },
  params: { photo: PackPhotoParams; seal: PackSealParams } = { photo: PACK_PHOTO_PARAMS, seal: PACK_SEAL_PARAMS },
): { decision: Decision<PackHandoverChose>; shadow: Promise<ShadowSlot<PackSealChose> | null> } {
  const decision = packHandover(seen, params.photo);
  if (seat.mode === "off" || !adviser || !seen.photoPath) return { decision, shadow: Promise.resolve(null) };
  const shadow = shadowOf({ now: seen.now, orderId: seen.orderId, kitchenId: seen.kitchenId, photoPath: seen.photoPath }, adviser, {
    maxMs: params.seal.maxMs, minConfidence: params.seal.minConfidence, clock: opts.clock, sleep: opts.sleep, valid: packSealValid, personalKeys: opts.personalKeys,
  });
  return { decision, shadow };
}
