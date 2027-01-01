// A2-S09: the summary of a day's stops. Shares have two decimals and are null when nothing is under them.
import type { StopLine } from "./stopLine";
import { stopReasonsFor, type StopCode, type StopSide } from "./stopReason";

type Person = "customer" | "kitchen" | "admin" | "rider";
export type StopSummary = {
  stops: number;
  bySide: Record<StopSide, number>;
  byCode: Partial<Record<StopCode, number>>;
  knownShare: number | null;
  thalisLost: number;
  thalisMaybe: number;
  tripsLost: number;
  firstRowShare: Record<Person, number | null>;
  otherShare: number | null;
};

const PEOPLE: readonly Person[] = ["customer", "kitchen", "admin", "rider"];
const NOT_KNOWN: readonly StopCode[] = ["unknown", "other", "not_given"];
const share = (part: number, whole: number): number | null => (whole ? Math.round((part / whole) * 100) / 100 : null);

export function stopSummaryOf(lines: readonly StopLine[]): StopSummary {
  const bySide: Record<StopSide, number> = { kitchen: 0, customer: 0, riders: 0, unclear: 0 };
  const byCode: Partial<Record<StopCode, number>> = {};
  let known = 0, other = 0, thalisLost = 0, thalisMaybe = 0, tripsLost = 0;
  const picked = { customer: 0, kitchen: 0, admin: 0, rider: 0 };
  const first = { customer: 0, kitchen: 0, admin: 0, rider: 0 };
  for (const l of lines) {
    bySide[l.side] += 1;
    byCode[l.code] = (byCode[l.code] ?? 0) + 1;
    if (!NOT_KNOWN.includes(l.code)) known += 1;
    if (l.code === "other") other += 1;
    if (l.loss?.thali === "yes") thalisLost += 1;
    if (l.loss?.thali === "maybe") thalisMaybe += 1;
    if (l.loss?.trip) tripsLost += 1;
    const by = l.by as Person;
    if (l.source === "picked" && PEOPLE.includes(by)) {
      picked[by] += 1;
      if (stopReasonsFor(by)[0]?.code === l.code) first[by] += 1;
    }
  }
  const n = lines.length;
  return {
    stops: n,
    bySide,
    byCode,
    knownShare: share(known, n),
    thalisLost,
    thalisMaybe,
    tripsLost,
    firstRowShare: { customer: share(first.customer, picked.customer), kitchen: share(first.kitchen, picked.kitchen), admin: share(first.admin, picked.admin), rider: share(first.rider, picked.rider) },
    otherShare: share(other, n),
  };
}
