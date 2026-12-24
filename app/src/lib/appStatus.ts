// One question to the server at the start of the app, when it comes back to the front, and every five minutes while it is looked at (24 Dec 2026). Before, every open customer app asked three
// times every 8 seconds, and held three live lines open, only to know which ways to sign in are on.
import type { SupabaseClient } from "@supabase/supabase-js";
import { clientPlatform } from "./platform";

export type AppStatus = { login: { otp: boolean; email: boolean; google: boolean }; pay_online: boolean; paused: boolean; too_old: boolean; level: number };
type Rpc = Pick<SupabaseClient, "rpc">;

export async function readStatus(c: Rpc, app: string): Promise<AppStatus | null> {
  try {
    const { data, error } = await c.rpc("app_status_v1", { p: { app, platform: clientPlatform(navigator.userAgent) } });   // no build number: a page updates itself, so it is never too old
    const s = data as (AppStatus & { ok?: boolean }) | null;
    return error || s?.ok !== true || typeof s.login !== "object" ? null : s;
  } catch {
    return null;
  }
}

const EVERY_MS = 300_000, GAP_MS = 60_000, AGAIN_MS = [3_000, 8_000, 20_000];
/** Tells `said` every answer; null when there was none. A first question without an answer is asked again soon, so a sign-in screen on a slow network still finds its ways. */
export function watchStatus(c: Rpc, app: string, said: (s: AppStatus | null) => void, doc: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener"> = document): () => void {
  let alive = true, last = -Infinity, tries = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const ask = () => {
    last = Date.now();
    clearTimeout(timer);
    void readStatus(c, app).then((s) => {
      if (!alive) return;
      said(s);
      timer = setTimeout(() => { if (doc.visibilityState === "visible") ask(); else last = -Infinity; }, s ? EVERY_MS : AGAIN_MS[Math.min(tries++, AGAIN_MS.length - 1)]);
      if (s) tries = 0;
    });
  };
  const back = () => { if (doc.visibilityState === "visible" && Date.now() - last > GAP_MS) ask(); };
  const net = () => { last = -Infinity; back(); };
  ask();
  doc.addEventListener("visibilitychange", back);
  window.addEventListener("online", net);
  return () => { alive = false; clearTimeout(timer); doc.removeEventListener("visibilitychange", back); window.removeEventListener("online", net); };
}
