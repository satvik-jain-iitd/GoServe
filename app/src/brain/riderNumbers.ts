// 4-S18: the rider numbers for the scorecard. A real choice needs 2 or more free riders; only those can be judged.
import type { RiderRuleParams } from "./rider.params";
import type { RiderChoice } from "./riderChoice";
import { riderMinutesLost } from "./riderGuess";
import { median } from "./stats";

export type RiderNumbers = {
  choices: number; noRider: number; oneFree: number; realChoice: number; agreed: number; differed: number;
  pickLostMin: number; secondLostMin: number; medianShelfWaitS: number | null; verdict: string;
};

/** Guessed minutes are added only on differing real choices of new pictures; an old picture's metres are not trusted. */
export function riderNumbers(choices: RiderChoice[], params: RiderRuleParams): RiderNumbers {
  const n = { noRider: 0, oneFree: 0, realChoice: 0, agreed: 0, differed: 0, pickLost: 0, secondLost: 0 };
  for (const c of choices) {
    const free = c.picture.riders.filter((x) => x.free).length;
    if (c.pick === "none") { n.noRider++; continue; }
    if (free === 1) n.oneFree++;
    if (free < 2) continue;
    n.realChoice++;
    if (!c.second) continue;
    if (c.second.riderId === c.pick) { n.agreed++; continue; }
    n.differed++;
    if (c.picture.old) continue;
    n.pickLost += riderMinutesLost(c.picture, c.pick, params).minutes ?? 0;
    n.secondLost += riderMinutesLost(c.picture, c.second.riderId, params).minutes ?? 0;
  }
  const round1 = (x: number) => Math.round(x * 10) / 10;
  return {
    choices: choices.length, noRider: n.noRider, oneFree: n.oneFree, realChoice: n.realChoice, agreed: n.agreed, differed: n.differed,
    pickLostMin: round1(n.pickLost), secondLostMin: round1(n.secondLost),
    medianShelfWaitS: median(choices.flatMap((c) => (c.shelfWaitS === null ? [] : [c.shelfWaitS]))),
    verdict: n.realChoice < params.realChoiceFloor
      ? `Too few real choices to judge: ${n.realChoice} of ${params.realChoiceFloor}.`
      : `Enough real choices to judge: ${n.realChoice}.`,
  };
}
