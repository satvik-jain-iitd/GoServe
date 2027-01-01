// Story #1037 (board C6-PinMap): the words and the strips of the pin map card.
import type { V2Deps } from "./ordersV2";
import { metres } from "./riderMap";
import type { Place } from "./locate";

export const cardWords = (address: string | null): { name: string; rest: string } => {
  const parts = (address ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length === 0 ? { name: "Pin on the map", rest: "" } : { name: parts[0], rest: parts.slice(1).join(", ") };
};

export type Serve = { serviceable: boolean; kitchenM: number | null };
export type Strip = { kind: "ready" | "warn" | "error" | "check"; text: string };   // check: CR-0036, the place is being checked
const FAR_FROM_PHONE_M = 2_000;   // assumption: past 2 km from where the phone is, the customer is told the pin is elsewhere

export function stripsFor(o: { serve: Serve | null; here: Place | null; pin: Place }): Strip[] {
  const out: Strip[] = [];
  if (o.here) {   // board C6b: the far-from-you strip sits above the area strip
    const m = metres(o.here.lat, o.here.lng, o.pin.lat, o.pin.lng);
    if (m > FAR_FROM_PHONE_M) out.push({ kind: "warn", text: "Far from your current location" });   // story #1871: no km for the customer (rule 30)
  }
  if (o.serve?.serviceable) out.push({ kind: "ready", text: "We deliver here" });
  else if (o.serve) out.push({ kind: "warn", text: "We don't reach here yet" });
  return out.slice(0, 2);
}

// One call to the serviceability function: can a kitchen reach this place, and how far is the nearest one. null = could not ask.
export async function serveAt(p: Place, deps?: V2Deps, pin?: string | null): Promise<Serve | null> {   // story #1102: the pin the map read goes with the place
  try {
    const d = deps ?? (await import("./ordersV2")).v2Deps();
    const res = await d.fetchFn(`${d.url}/functions/v1/serviceability?lat=${p.lat}&lng=${p.lng}${pin ? `&pin=${pin}` : ""}`, { headers: { apikey: d.anon, authorization: `Bearer ${await d.token()}` } });
    if (!res.ok) return null;
    const body = await res.json();
    if (body?.ok !== true || typeof body.serviceable !== "boolean" || !Array.isArray(body.kitchens)) return null;
    const first = body.kitchens[0];
    return { serviceable: body.serviceable, kitchenM: body.serviceable && typeof first?.distance_m === "number" ? first.distance_m : null };
  } catch {
    return null;
  }
}

// What the rider reads (story #1038): the house, a landmark as "near ...", then the words the pin gave. Empty parts are left out.
export const addressText = (house: string, landmark: string, words: string): string => {
  const near = landmark.trim().replace(/^near\s+(?=\S)/i, "").trim();   // story 1421: "near the park gate" typed in the box is not doubled
  return [house.trim(), near ? `near ${near}` : "", words.trim()].filter(Boolean).join(", ");
};

// Story 1421 (board ED1): what Edit puts in the box and the landmark. A row saved with its box gives it back whole (no cutting at commas).
// An older row has only the joined text: all of it before the words of the pin goes in the box, so nothing is lost.
export function boxOf(saved: { address: string; house?: string | null; landmark?: string | null }, words: string): { house: string; landmark: string } {
  if (saved.house) return { house: saved.house, landmark: saved.landmark ?? "" };
  const w = words.trim();
  const text = saved.address.trim();
  return { house: w && text.endsWith(`, ${w}`) ? text.slice(0, -(w.length + 2)) : text, landmark: "" };
}
