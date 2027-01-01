// The code step, kept for ten minutes. Android may end the page while the customer reads the SMS (little memory, or a new build of ours): he comes back to the six boxes, not to the welcome.
const KEY = "gs-code-step", LIVES_MS = 10 * 60_000;
export type CodeStep = { phone: string; until: number; at: number; noSms: boolean };
export function loadCodeStep(now = Date.now(), store: Pick<Storage, "getItem"> = window.localStorage): CodeStep | null {
  try { const c = JSON.parse(store.getItem(KEY) ?? "null"); return c && /^\d{10}$/.test(c.phone) && typeof c.at === "number" && now >= c.at && now - c.at < LIVES_MS ? { phone: c.phone, until: Number(c.until) || 0, at: c.at, noSms: c.noSms === true } : null; } catch { return null; }
}
export function keepCodeStep(c: CodeStep | null, store: Pick<Storage, "setItem" | "removeItem"> = window.localStorage): void {
  try { if (c) store.setItem(KEY, JSON.stringify(c)); else store.removeItem(KEY); } catch { /* blocked storage: the welcome, as before */ }
}
