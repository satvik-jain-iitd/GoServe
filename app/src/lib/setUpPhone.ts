// CR-0186, Set up this phone: what the phone itself must allow, so no order and no delivery is missed. Only our installed app can read and open these pages of the phone:
// "setup" answers "alerts=1,battery=0,..." (1 set, 0 not yet; a part this phone does not have is left out), "setup:<part>" opens the phone's page and answers when he is back.
// In a browser, and in an app that does not know the question, the answer is null and the page never shows.
import type { SupabaseClient } from "@supabase/supabase-js";
import { askShell } from "./shellBridge";

export type StaffApp = "kitchen" | "rider";
export type Part = "place" | "alerts" | "lock" | "battery" | "start" | "silent" | "bubble";
export type PhoneSet = Partial<Record<Part, boolean>>;
export const PARTS: Record<StaffApp, Part[]> = { kitchen: ["alerts", "lock", "battery", "start", "silent"], rider: ["place", "alerts", "battery", "bubble"] };
type Ask = (call: string, ms?: number) => Promise<string | null>;

export function readSet(app: StaffApp, said: string | null): PhoneSet | null {
  if (!said) return null;
  const all = Object.fromEntries(said.split(",").map((x) => x.trim().split("=")));
  const out = Object.fromEntries(PARTS[app].filter((p) => all[p] === "1" || all[p] === "0").map((p) => [p, all[p] === "1"])) as PhoneSet;
  return Object.keys(out).length ? out : null;
}
export const askSet = async (app: StaffApp, ask: Ask = askShell): Promise<PhoneSet | null> => readSet(app, await ask("setup"));
export const openPart = async (p: Part, ask: Ask = askShell): Promise<void> => { await ask(`setup:${p}`, 10 * 60_000); };
/** The bubble is only if he wants it: it is never counted as missing. */
export const leftOver = (s: PhoneSet): number => Object.entries(s).filter(([p, ok]) => p !== "bubble" && !ok).length;
export const leftWords = (n: number): string => n === 0 ? "Nothing is left." : n === 1 ? "One thing is left." : `${["", "", "Two", "Three", "Four", "Five"][n] ?? n} things are left.`;

// Later: not again on this day. While something is left the page comes back the next day.
const KEY = "gs-setup-later", today = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
export const saidLater = (now = new Date()): boolean => { try { return localStorage.getItem(KEY) === today(now); } catch { return false; } };
export const sayLater = (now = new Date()): void => { try { localStorage.setItem(KEY, today(now)); } catch { /* it comes back at the next start */ } };

/** The whole way: our server, Google, this phone. Null when it was sent, else the line to show. */
export async function ringTest(c: Pick<SupabaseClient, "rpc">): Promise<string | null> {
  const { data, error } = await c.rpc("ring_test_v1");
  const a = data as { ok?: boolean; message?: string } | null;
  return !error && a?.ok ? null : a?.message ?? "Could not ring. Tap Ring once again.";
}
