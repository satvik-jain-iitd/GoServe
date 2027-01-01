import { test } from "node:test";
import assert from "node:assert/strict";
import type { NudgeScore } from "./nudgeScore";
import { nudgeScoreSentence } from "./nudgeScoreSentence";

const score = (x: Partial<NudgeScore>): NudgeScore => ({
  wouldNudge: 0, shown: 0, tookLater: 0, tookNow: 0, left: 0, takeRate: null, leftRate: null, laterOrders: 0, outsideWindow: 0, peakShare: null, ...x,
});

test("the silent watch sentence", () => {
  assert.equal(nudgeScoreSentence(score({ wouldNudge: 12, peakShare: 0.31 })), "Would have offered a later slot 12 times. Busiest half hour: 31% of orders.");
});

test("the shown sentence", () => {
  assert.equal(nudgeScoreSentence(score({ shown: 10, tookLater: 3, peakShare: 0.3 })), "Offered a later slot 10 times; 3 took it. Busiest half hour: 30% of orders.");
});

test("one time, and no peak yet", () => {
  assert.equal(nudgeScoreSentence(score({ wouldNudge: 1 })), "Would have offered a later slot 1 time. Busiest half hour: not recorded yet.");
});
