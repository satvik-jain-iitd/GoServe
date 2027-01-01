// The one key of an order that is being placed. It is kept with the bag, so that a phone that closed the app before the answer came (a payment app, a call, low memory) asks again
// with the same key, and the server answers with the first order instead of making a second one. The same dishes to the same door keep their key for half an hour; an answer ends it.
import { newId } from "./newId";
const KEY = "gs-order-key", LIVES_MS = 30 * 60_000;
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
let held: { fingerprint: string; key: string; at: number } | null = null;   // storage may be blocked: then the page remembers

export function orderKey(fingerprint: string, now = Date.now(), store: Store = window.localStorage): string {
  let was = held;
  try { const kept = JSON.parse(store.getItem(KEY) ?? "null"); if (kept && typeof kept.key === "string" && typeof kept.at === "number") was = kept; } catch { /* the page's own copy */ }
  if (was?.fingerprint === fingerprint && now - was.at >= 0 && now - was.at < LIVES_MS) return (held = was).key;
  held = { fingerprint, key: newId(), at: now };
  try { store.setItem(KEY, JSON.stringify(held)); } catch { /* blocked */ }
  return held.key;
}
export function orderAnswered(store: Store = window.localStorage): void {
  held = null;
  try { store.removeItem(KEY); } catch { /* blocked */ }
}
