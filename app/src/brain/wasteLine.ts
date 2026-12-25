// Epic 6 (6-S01): one count line of a dish at closing, and the check that refuses a count that cannot be true.
import type { IsoTime, IstDay } from "./time";

/** Where the left-over plates went. */
export type WasteFate = "thrown" | "staff_meal" | "given_away" | "kept";
export const WASTE_FATES: readonly WasteFate[] = Object.freeze(["thrown", "staff_meal", "given_away", "kept"] as WasteFate[]);

/** One count of one dish for one kitchen day. `slot` is "day" until epic 1 names slots. */
export type WasteLine = {
  kitchenId: string; day: IstDay; slot: string; dishId: string; dishName: string;
  cooked: number; left: number; went: WasteFate | null; savedAt?: IsoTime;
};

const whole = (n: number) => Number.isInteger(n) && n >= 0;

/** The first problem with a count, in plain words, or null. `carriedIn` is the plates kept from yesterday. */
export function wasteLineProblem(line: WasteLine, carriedIn = 0): string | null {
  if (!whole(line.cooked) || !whole(line.left) || !whole(carriedIn)) return "Cooked and left must be whole plates, 0 or more.";
  if (line.left > line.cooked + carriedIn)
    return carriedIn > 0 ? `Left cannot be more than cooked plus ${carriedIn} kept from yesterday.` : "Left cannot be more than cooked.";
  if (line.left > 0 && !(line.went !== null && WASTE_FATES.includes(line.went))) return "Pick where the left-over went.";
  return null;
}
