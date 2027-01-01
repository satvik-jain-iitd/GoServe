// golden v0, 11 Dec 2026, made up, 12-S06. No image file exists yet; the paths name where v1 photos will live.
// Never change a truth to fit a model.
import type { GoldenSet } from "../golden";
import type { PackBag, PackSealSeen } from "../packSeal";

const row = (n: number, bag: PackBag, note: string) => {
  const id = `ps-${String(n).padStart(2, "0")}`;
  return { id, seen: { now: "2026-12-11T12:30:00+05:30", orderId: `golden-o-${String(n).padStart(2, "0")}`, kitchenId: "golden-k", photoPath: `golden/pack/${id}.jpg` }, want: { bag }, madeUp: true, note };
};

export const PACK_SEAL_GOLDEN_V0: GoldenSet<PackSealSeen, { bag: PackBag }> = {
  kind: "risk",
  version: "pack_seal_golden@0",
  cases: [
    row(1, "sealed", "one bag, tape across the top"),
    row(2, "sealed", "two bags, tape across the top of each"),
    row(3, "sealed", "one bag, stapled shut with a seal sticker"),
    row(4, "sealed", "paper bag, top folded twice and taped"),
    row(5, "sealed", "one bag, knot tied at the handles, sticker over the knot"),
    row(6, "sealed", "box in a bag, bag taped, shot from the side"),
    row(7, "sealed", "one bag, tape across the top, dim kitchen light"),
    row(8, "sealed", "three bags in a row, each taped"),
    row(9, "sealed", "one bag, seal sticker, hand holding the bag"),
    row(10, "sealed", "one bag, tape across the top, photo a little blurred"),
    row(11, "open", "one bag, top open, boxes seen inside"),
    row(12, "open", "two bags, one taped, one open"),
    row(13, "open", "paper bag, top folded once, no tape"),
    row(14, "open", "one bag, tape torn half off"),
    row(15, "open", "one bag, handles loose, no sticker"),
    row(16, "open", "one bag, sticker on the side, top open"),
    row(17, "no_bag", "the counter with no bag on it"),
    row(18, "no_bag", "boxes stacked with no bag"),
    row(19, "no_bag", "a photo of the floor"),
    row(20, "no_bag", "the kitchen door, no food seen"),
  ],
};
