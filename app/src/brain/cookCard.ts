// 5-S03: a dish's cooking facts, and the check that refuses impossible numbers.
export type CookMode = "batch" | "to_order";

export type CookCard = {
  dishId: string;
  dishName: string;
  mode: CookMode;
  portionsPerBatch: number | null;
  smallestBatch: number | null;
  cookMin: number | null;
  holdMin: number | null;
};

const COOK_CARD_NUMBERS = ["portionsPerBatch", "smallestBatch", "cookMin", "holdMin"] as const;

/** The card's problems in plain words. Empty means good. A to order card skips every number check. Never throws. */
export function checkCookCard(card: CookCard): string[] {
  if (card.mode !== "batch") return [];
  const missing: string[] = [];
  for (const f of COOK_CARD_NUMBERS) {
    const v = card[f];
    if (v === null || v === undefined) missing.push(`${f} is missing`);
    else if (!Number.isInteger(v)) missing.push(`${f} must be a whole number`);
  }
  if (missing.length) return missing;
  const { portionsPerBatch: per, smallestBatch: least, cookMin, holdMin } = card as { [K in (typeof COOK_CARD_NUMBERS)[number]]: number };
  const problems: string[] = [];
  if (per < 1) problems.push("portionsPerBatch must be 1 or more");
  else if (least > per) problems.push("smallestBatch cannot be more than portionsPerBatch");
  if (holdMin < 1) problems.push("a dish that cannot be held is a to order dish");
  if (least < 1) problems.push("smallestBatch must be 1 or more");
  if (cookMin < 0) problems.push("cookMin must be 0 or more");
  return problems;
}
