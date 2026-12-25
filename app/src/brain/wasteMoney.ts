// Epic 6 (6-S12): rupees lost on a row, in whole paise. No rupee sign here: the screen words it (formatRupees).
import type { WasteRow } from "./wasteRow";

export type WasteMoney = { leftPaise: number | null; lostPaise: number | null; totalPaise: number | null; note: "cost not set" | null };

/** No cost on that day gives null and "cost not set", never 0. A row not counted has no left-over plates to price. */
export function wasteMoney(row: WasteRow, costPaise: number | null): WasteMoney {
  if (costPaise === null) return { leftPaise: null, lostPaise: null, totalPaise: null, note: "cost not set" };
  const leftPaise = (row.countedLeft ?? 0) * costPaise, lostPaise = row.lost * costPaise;
  return { leftPaise, lostPaise, totalPaise: leftPaise + lostPaise, note: null };
}
