// golden v0, 11 Dec 2026, made up, A6-S08. Written by hand without reading riskRule.ts, so the set stays honest.
// Shadow only: these rows score the rule; nothing here ever blocks an order. Never change a label to fit the rule.
import type { GoldenSet } from "../golden";
import type { RiskSeen, RiskSignals } from "../riskSignals";

const NOW = "2026-12-11T12:00:00+05:30";
const base: RiskSignals = { pastDelivered: 0, pastRefused: 0, pastNotHome: 0, pastMoneyNotCollected: 0, ordersLast60Min: 1, billRs: 250, firstOrder: true, placedHour: 13 };
let n = 0;
const row = (label: "bad" | "good", s: Partial<RiskSignals>, note: string) =>
  ({ id: `rk-${String(++n).padStart(2, "0")}`, seen: { ...base, ...s, now: NOW } as RiskSeen, want: { label }, madeUp: true, note });

export const RISK_GOLDEN: GoldenSet<RiskSeen, { label: "bad" | "good" }> = {
  kind: "risk",
  version: "risk_golden@0",
  cases: [
    // bad
    row("bad", { firstOrder: false, pastDelivered: 2, pastRefused: 2, billRs: 320, placedHour: 20 }, "refused at the door twice before; refused again"),
    row("bad", { firstOrder: false, pastDelivered: 5, pastRefused: 1, billRs: 280, placedHour: 13 }, "one past refusal; refused this one too"),
    row("bad", { firstOrder: false, pastDelivered: 3, pastMoneyNotCollected: 1, billRs: 400, placedHour: 21 }, "money was not collected once before; not paid again"),
    row("bad", { billRs: 2400, placedHour: 19 }, "first order with a very big bill; not at the door"),
    row("bad", { ordersLast60Min: 5, billRs: 600, placedHour: 20 }, "five orders in an hour from one phone; all refused"),
    row("bad", { firstOrder: false, pastDelivered: 4, billRs: 260, placedHour: 14 }, "looks clean, four good orders; still refused (the rule should miss it)"),
    // good
    row("good", { billRs: 220, placedHour: 13 }, "first order, normal lunch bill"),
    row("good", { firstOrder: false, pastDelivered: 12, billRs: 300, placedHour: 20 }, "regular customer at dinner"),
    row("good", { firstOrder: false, pastDelivered: 6, billRs: 180, placedHour: 9 }, "regular, small breakfast"),
    row("good", { billRs: 2200, placedHour: 13 }, "big first bill for an office lunch; paid (looks risky)"),
    row("good", { billRs: 350, placedHour: 23 }, "first order late at night; paid (looks risky)"),
    row("good", { firstOrder: false, pastDelivered: 7, pastNotHome: 1, billRs: 290, placedHour: 19 }, "was not at home once before; paid this time (looks risky)"),
    row("good", { firstOrder: false, pastDelivered: 2, billRs: 450, placedHour: 20 }, "second week, family dinner"),
    row("good", { billRs: 160, placedHour: 16 }, "first order, evening snack"),
    row("good", { firstOrder: false, pastDelivered: 20, ordersLast60Min: 2, billRs: 500, placedHour: 13 }, "regular, two orders for two homes"),
    row("good", { firstOrder: false, pastDelivered: 1, billRs: 240, placedHour: 12 }, "second order, lunch"),
    row("good", { firstOrder: false, pastDelivered: 9, billRs: 380, placedHour: 21 }, "regular, late dinner"),
    row("good", { billRs: 300, placedHour: 14 }, "first order, lunch for two"),
    row("good", { firstOrder: false, pastDelivered: 3, billRs: 210, placedHour: 8 }, "early breakfast"),
    row("good", { firstOrder: false, pastDelivered: 15, billRs: 700, placedHour: 20 }, "regular, a party order"),
  ],
};
