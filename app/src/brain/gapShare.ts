// A3-S10: the owner's one number: the share of delivered orders with a pin and a stop that ended over the line.
// The line (wrongPinM) is already inside each verdict, so no params here.
import type { PinGap } from "./pinGap";

export type GapShare = { withPin: number; over: number; share: number | null };

export function gapShare(gaps: readonly PinGap[]): GapShare {
  const withPin = gaps.filter((g) => g.verdict === "ok" || g.verdict === "off").length;
  const over = gaps.filter((g) => g.verdict === "off").length;
  return { withPin, over, share: withPin ? over / withPin : null };
}
