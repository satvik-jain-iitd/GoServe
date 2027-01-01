// This phone and its alerts: one way for all four apps (24 Dec 2026, CR-0175). The page asks the phone once, saves the phone's address on the server for this app, and gives it back at
// sign out. What is told, when and how loud is decided by the server (notices.sql); a browser's alert is drawn by its worker (pwa-push.ts), an installed app's by its own native part.
import { enablePush, watchSession, type PushResult } from "./push";
import type { RoleApp } from "./roles";
import { getClient } from "./supabase";

export type AlertApp = Exclude<RoleApp, "ops">;
export type Address = { kind: "web"; address: string; p256dh: string; auth: string } | { kind: "android" | "ios"; address: string; version?: string };

const scope = (app: AlertApp) => `/${app}/`;
const pathOf = (r: ServiceWorkerRegistration): string => { try { return new URL(r.scope).pathname; } catch { return ""; } };

/** Each app has a worker at its own address. The phone then files the alerts under that app, and two of our apps in one browser each have their own line. */
export async function startWorker(app: AlertApp): Promise<void> {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("/sw.js", { scope: scope(app) }).then(() => leaveOldWorker(app, true), () => undefined);   // no worker: the app works, without alerts and without the offline copy
}
/** This app's own worker, awake. Up to 24 Dec one worker at "/" served all four; a page may still open under it. */
export async function appWorker(app: AlertApp): Promise<ServiceWorkerRegistration> {
  const ready = await navigator.serviceWorker.ready;
  if (!ready.scope || pathOf(ready) === scope(app)) return ready;
  const own = await navigator.serviceWorker.register("/sw.js", { scope: scope(app) });
  const w = own.active ?? own.waiting ?? own.installing;
  if (w && w.state !== "activated") await new Promise<void>((done) => w.addEventListener("statechange", () => { if (w.state === "activated" || w.state === "redundant") done(); }));
  return own;
}

type Answer = { ok?: boolean; id?: number; key?: string; left?: number } | null;
/** Null when the server has this phone for this app. `kept`: the number and the phone key of an installed app, said once. */
export async function savePhone(app: AlertApp, a: Address, kept?: (id: number, key: string) => void): Promise<string | null> {
  const { kind, address, ...more } = a;
  const { data, error } = await getClient().rpc("device_save_v1", { p: { app, kind, address, ...("p256dh" in more ? { ...more, version: import.meta.env.VITE_BUILD?.slice(0, 7) ?? "web" } : more) } });
  const got = data as Answer;
  if (error || got?.ok !== true) return error?.message ?? "refused";
  if (got.id && got.key) kept?.(got.id, got.key);
  return null;
}
/** How many of our apps still use this address, or null when the server did not answer. */
export async function forgetPhone(app: AlertApp, address: string): Promise<number | null> {
  const { data, error } = await getClient().rpc("device_forget_v1", { p_address: address, p_app: app });
  return error || (data as Answer)?.ok !== true ? null : (data as Answer)?.left ?? 0;
}

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array): boolean => { if (!a) return true; const x = new Uint8Array(a); return x.length === b.length && x.every((v, i) => v === b[i]); };
export const canPush = (): boolean => "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";

/** The browser's own line for this app, saved on the server. `ask` puts the phone's question (only ever after a tap). */
export function webAlerts(app: AlertApp, ask: boolean): Promise<PushResult> {
  return enablePush({
    vapidKey: import.meta.env.VITE_VAPID_PUBLIC_KEY ?? "",
    supported: canPush,
    permission: async () => (ask ? Notification.requestPermission() : Notification.permission),
    subscribe: async (key) => {
      const pm = (await appWorker(app)).pushManager;
      const have = await pm.getSubscription?.();
      if (have && !sameKey(have.options?.applicationServerKey, key)) await have.unsubscribe();   // our key was changed: the old line is deaf
      return pm.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource });
    },
    save: (s) => savePhone(app, { kind: "web", address: s.p_endpoint, p256dh: s.p_p256dh, auth: s.p_auth }),
  }).then((r) => { if (r === "on") void leaveOldWorker(app); return r; });
}

/** The one worker of before goes when none of our apps on this phone hears through it any more. `idle`: only when no alert comes through it at all (the start of the page: the new line is not saved yet). */
export async function leaveOldWorker(app: AlertApp, idle = false): Promise<void> {
  try {
    const old = (await navigator.serviceWorker.getRegistrations()).find((r) => pathOf(r) === "/");
    if (!old) {   // gone since the last visit: its stored copy of the app goes too
      for (const k of await caches.keys()) if (k.endsWith(`${location.origin}/`)) await caches.delete(k);
      return;
    }
    const sub = await old.pushManager?.getSubscription();
    if (!sub || (!idle && (await forgetPhone(app, sub.endpoint)) === 0)) await old.unregister();
  } catch { /* next time */ }
}

const AGAIN = [5_000, 30_000, 120_000];
/** Alerts are allowed: keeps the phone saved. At the start, after each sign in, and when a save did not work after 5, 30 and 120 seconds. "On" is only said once the server has it. */
export function keepAlerts(app: AlertApp, wanted: () => boolean, said: (r: PushResult) => void, save: () => Promise<PushResult> = () => webAlerts(app, false), again: readonly number[] = AGAIN): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined, over = false;
  const go = (n: number) => {
    clearTimeout(timer);
    if (over || !wanted()) return;
    void save().then((r) => { if (over) return; said(r); if (r === "failed" && n < again.length) timer = setTimeout(() => go(n + 1), again[n]); });
  };
  const back = () => go(0);
  window.addEventListener("online", back);
  const stop = watchSession((cb) => { const { data } = getClient().auth.onAuthStateChange((_e, s) => cb(s?.user.id ?? null)); return () => data.subscription.unsubscribe(); }, () => go(0));
  return () => { over = true; clearTimeout(timer); window.removeEventListener("online", back); stop(); };
}

/** What the worker tells an open page: something new was told (read again), or an alert was tapped (go there). */
export function onWorkerWord(told: () => void, open: (url: string) => void): () => void {
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  const hear = (e: MessageEvent) => { const m = e.data as { gs?: string; url?: string } | null; if (m?.gs === "told") told(); else if (m?.gs === "open" && typeof m.url === "string") open(m.url); };
  sw?.addEventListener?.("message", hear);
  return () => sw?.removeEventListener?.("message", hear);
}
/** What an alert's link asks for: ?order_id=, ?rate_order= or ?dish_id=. It is taken out of the address, so a reload does not do it again. */
export function takeLink(w: Pick<Window, "location" | "history"> = window): { order?: string; rate?: string; dish?: string; see?: "numbers" | "working" } {
  const q = new URLSearchParams(w.location.search), id = (k: string) => { const v = q.get(k) ?? ""; q.delete(k); return /^[0-9a-f-]{36}$/i.test(v) ? v : undefined; };
  const at = q.get("see"), see = at === "numbers" || at === "working" ? at as "numbers" | "working" : undefined;   // a page of the admin app
  q.delete("see");
  const link = { order: id("order_id"), rate: id("rate_order"), dish: id("dish_id"), ...(see ? { see } : {}) };
  if (link.order || link.rate || link.dish || see) w.history.replaceState(w.history.state, "", w.location.pathname + (q.size ? `?${q}` : ""));
  return link;
}
