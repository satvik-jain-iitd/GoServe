// Epic 2 (2-S11): the gate, in one plain line. It only reports; nothing is switched. The owner says yes.
import type { ReadyTimeParams } from "./readyTime.params";
import type { ReadyTimeScore } from "./readyTimeScore";

export type ReadyTimeGate = { pass: boolean; line: string };

export function readyTimeGate(kitchenName: string, rule: ReadyTimeScore, median: ReadyTimeScore, params: ReadyTimeParams): ReadyTimeGate {
  if (rule.maeMin === null || median.maeMin === null) return { pass: false, line: `${kitchenName}: the median has no guess yet.` };
  const head = `${kitchenName}, ${median.n} orders: fixed minutes missed by ${rule.maeMin.toFixed(1)} min, the median by ${median.maeMin.toFixed(1)} min.`;
  const fail = (why: string): ReadyTimeGate => ({ pass: false, line: `${head} ${why}` });
  if (!rule.trusted || !median.trusted) return fail("Too many bad Ready taps to judge.");
  if (median.n < params.gateMinOrders) return fail(`Too few orders: ${median.n} of ${params.gateMinOrders}.`);
  if ((median.lateShare ?? 0) > (rule.lateShare ?? 0)) return fail("The median is late more often.");
  // In tenths, so 5.1 against 6.0 is not lost to float error.
  if (Math.round(median.maeMin * 10) > Math.round(rule.maeMin * (1 - params.gateGain) * 10)) return fail(`The median is not ${Math.round(params.gateGain * 100)}% better yet.`);
  return { pass: true, line: `${head} The median wins.` };
}
