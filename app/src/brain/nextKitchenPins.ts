// 9-S03: totals per pin, and a pin with fewer people than the privacy floor shows no counts.
import type { NextKitchenParams } from "./nextKitchen.params";
import type { NextKitchenPinDay } from "./nextKitchenPinDays";

/** The full totals; used inside brain for the score. Never shown as is. */
export type NextKitchenPin = { pin: string; lookers: number; askers: number; lookedNotAsked: number; hidden: boolean };
export type NextKitchenPinShow = { pin: string; lookers: number; askers: number; lookedNotAsked: number } | { pin: string; hidden: "fewer than 3" };

/** Sorted by lookers, most first, then pin. */
export function nextKitchenPins(days: readonly NextKitchenPinDay[], p: NextKitchenParams): NextKitchenPin[] {
  const by = new Map<string, NextKitchenPin>();
  for (const d of days) {
    const r = by.get(d.pin) ?? { pin: d.pin, lookers: 0, askers: 0, lookedNotAsked: 0, hidden: false };
    r.askers += d.askers;
    r.lookedNotAsked += d.lookedNotAsked;
    by.set(d.pin, r);
  }
  const pins = [...by.values()].map((r) => ({ ...r, lookers: r.askers + r.lookedNotAsked, hidden: r.askers + r.lookedNotAsked < p.privacyFloor }));
  return pins.sort((a, b) => b.lookers - a.lookers || (a.pin < b.pin ? -1 : 1));
}

export function nextKitchenPinShow(pin: NextKitchenPin): NextKitchenPinShow {
  // ponytail: the words say 3 even if the floor param changes; change the words with the floor.
  if (pin.hidden) return { pin: pin.pin, hidden: "fewer than 3" };
  return { pin: pin.pin, lookers: pin.lookers, askers: pin.askers, lookedNotAsked: pin.lookedNotAsked };
}
