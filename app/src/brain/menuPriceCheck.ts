// 11-S07: plates per open hour before and after a price change. It says what moved, never what caused it.
import type { MenuParams } from "./menu.params";

export type MenuPriceVerdict = "rose" | "fell" | "about_same" | "too_soon";
export type MenuSide = { plates: number; minutes: number; days: number };

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

export function menuPriceCheck(side: { before: MenuSide; after: MenuSide }, params: MenuParams): { verdict: MenuPriceVerdict; beforePerHour: number | null; afterPerHour: number | null; change: number | null; ruleVersion: string } {
  const ruleVersion = params.version;
  const { before, after } = side;
  if ([before, after].some((s) => s.days < params.minSideDays || !(s.minutes > 0)))
    return { verdict: "too_soon", beforePerHour: null, afterPerHour: null, change: null, ruleVersion };
  const b = before.plates / (before.minutes / 60), a = after.plates / (after.minutes / 60);
  if (b === 0) return { verdict: "too_soon", beforePerHour: null, afterPerHour: null, change: null, ruleVersion }; // no plates before: no share to compare
  const raw = (a - b) / b;
  const verdict: MenuPriceVerdict = Math.abs(raw) < params.noticeChange ? "about_same" : raw > 0 ? "rose" : "fell";
  return { verdict, beforePerHour: round(b, 2), afterPerHour: round(a, 2), change: round(raw, 3), ruleVersion };
}
