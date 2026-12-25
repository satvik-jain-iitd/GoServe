import { test } from "node:test";
import assert from "node:assert/strict";
import { gapShare } from "./gapShare";
import type { PinGap } from "./pinGap";

const four: PinGap[] = [{ metres: 80, verdict: "off" }, { metres: 20, verdict: "ok" }, { metres: 10, verdict: "ok" }, { metres: 60, verdict: "off" }];

test("2 of 4 over the line", () => {
  assert.deepEqual(gapShare(four), { withPin: 4, over: 2, share: 0.5 });
});

test("no pin and no stop are not counted", () => {
  assert.deepEqual(gapShare([...four, { metres: null, verdict: "no_pin" }, { metres: null, verdict: "no_stop" }]), { withPin: 4, over: 2, share: 0.5 });
});

test("nothing to count is no answer", () => {
  assert.deepEqual(gapShare([]), { withPin: 0, over: 0, share: null });
});
