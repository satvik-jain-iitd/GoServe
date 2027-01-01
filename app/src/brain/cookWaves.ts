// 5-S05: cut a dish's demand into cook waves, so no portion is served after its hold time.
import type { IsoTime } from "./time";
import { checkCookCard, type CookCard } from "./cookCard";
import { cookTimesOf } from "./cookTimes";

export type CookDemand = { from: IsoTime; to: IsoTime; portions: number };
/** from and to: the first slot start and the last slot end the wave covers. */
export type CookWave = { readyBy: IsoTime; startBy: IsoTime; forecast: number; from: IsoTime; to: IsoTime };

/** A slot joins the open wave while it ends at or before readyBy plus the hold. A to order card, or a card with problems, gives []. */
export function cookWavesOf(demand: CookDemand[], card: CookCard, leadMin: number): CookWave[] {
  if (card.mode !== "batch" || checkCookCard(card).length) return [];
  const cookMin = card.cookMin as number;
  const holdMs = (card.holdMin as number) * 60_000;
  const waves: CookWave[] = [];
  let open: CookWave | null = null;
  for (const s of [...demand].sort((a, b) => Date.parse(a.from) - Date.parse(b.from))) {
    if (open && Date.parse(s.to) <= Date.parse(open.readyBy) + holdMs) {
      open.forecast += s.portions;
      open.to = s.to;
      continue;
    }
    open = null;
    if (s.portions > 0) {
      open = { ...cookTimesOf(s.from, cookMin, leadMin), forecast: s.portions, from: s.from, to: s.to };
      waves.push(open);
    }
  }
  return waves;
}
