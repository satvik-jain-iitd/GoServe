// 11-S05: the four kinds of dish (Kasavana and Smith menu engineering): sells well or not, keeps well or not.
import type { MenuParams } from "./menu.params";

export type MenuKind = "star" | "workhorse" | "puzzle" | "weak" | "too_few" | "no_cost";

type Dish = { dishId: string; plates: number; keptPerPlate: number | null };

/** Kinds in input order. Thin dishes and dishes with no cost are named, and left out of both lines. */
export function menuKindsOf(dishes: readonly Dish[], params: MenuParams): { kinds: { dishId: string; kind: MenuKind }[]; popularLine: number | null; keptLine: number | null } {
  const counted = dishes.filter((d) => d.plates >= params.minPlates && d.keptPerPlate !== null);
  const plates = counted.reduce((s, d) => s + d.plates, 0);
  const popularLine = counted.length ? Math.round((params.popularShare / counted.length) * 10000) / 10000 : null;
  const keptLine = plates > 0 ? Math.round(counted.reduce((s, d) => s + d.plates * d.keptPerPlate!, 0) / plates) : null;
  const kinds = dishes.map((d): { dishId: string; kind: MenuKind } => {
    if (d.plates < params.minPlates) return { dishId: d.dishId, kind: "too_few" };
    if (d.keptPerPlate === null) return { dishId: d.dishId, kind: "no_cost" };
    const sells = d.plates / plates >= popularLine!; // "at or above" the line
    const keeps = d.keptPerPlate >= keptLine!;
    return { dishId: d.dishId, kind: sells ? (keeps ? "star" : "workhorse") : keeps ? "puzzle" : "weak" };
  });
  return { kinds, popularLine, keptLine };
}
