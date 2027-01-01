// 9-S11: plain sentences for the morning page (F5 passes them as extraCameIn). Counts and pin codes only, never a person or a map point.
import type { NextKitchenPinShow } from "./nextKitchenPins";

export function nextKitchenMorning(x: { pins: readonly NextKitchenPinShow[]; best: { name: string; lo: number; hi: number } | null; noCentre: number }): string[] {
  const out: string[] = [];
  const top = x.pins.find((p) => !("hidden" in p));
  if (top && !("hidden" in top)) out.push(`Pin ${top.pin}: ${top.lookers} people looked, ${top.askers} asked to be told.`);
  if (x.best) {
    const lo = Math.round(x.best.lo), hi = Math.round(x.best.hi);
    out.push(hi === 0 ? `Best next place: ${x.best.name}, less than 1 order a day at first.` : `Best next place: ${x.best.name}, about ${lo} to ${hi} orders a day at first.`);
  }
  if (out.length === 0) out.push("Not enough people outside our area yet.");
  if (x.noCentre === 1) out.push("1 pin has no centre yet, so it is not scored.");
  else if (x.noCentre > 1) out.push(`${x.noCentre} pins have no centre yet, so they are not scored.`);
  return out;
}
