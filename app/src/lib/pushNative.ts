// Story #554: order alerts on a phone wrapper (Android or iOS). A browser uses the web push (push.ts); a wrapper that hands over a device token also registers it
// with POST /push/register, with its platform, so FCM or APNs can reach it.
// PLACEHOLDER (owner click): FCM and Apple Developer — no wrapper bridge exists yet, so no real device token is ever handed over. When the owner has the Firebase
// project and the Apple key: the wrapper sets `window.GoServeNative = { platform, pushToken }`, `bridgeBuilt` below becomes true, VITE_PUSH_NATIVE=real is set in
// .github/workflows/deploy-app.yml. The backend half is supabase/functions/_shared/fcm.ts and apns.ts. Both are listed under the FCM and Apple rows of
// docs/product/founder-checklist.md ("code seam").
import { askShell, inAppAgent } from "./shellBridge";
import { getClient } from "./supabase";

type Env = { VITE_PUSH_NATIVE?: string };
type Wrapper = { GoServeNative?: { platform?: string; pushToken?: () => Promise<string> } };
export type Native = { platform: "android" | "ios"; token: string };

const bridgeBuilt = true;
export const placeholderLeft = (env: Env): boolean => env.VITE_PUSH_NATIVE === "real" && !bridgeBuilt;

// null in a browser, and for anything we do not send to: the web push then does the job alone.
export async function wrapperToken(w: object): Promise<Native | null> {
  const n = (w as Wrapper).GoServeNative;
  if (n && (n.platform === "android" || n.platform === "ios") && typeof n.pushToken === "function") {
    try {
      const token = (await n.pushToken()).trim();
      return token ? { platform: n.platform, token } : null;
    } catch {
      return null;
    }
  }
  const win = w as { location?: { search?: string; pathname?: string }; history?: { replaceState?: (d: unknown, t: string, u: string) => void }; localStorage?: Storage };
  try {
    const params = new URLSearchParams(win.location?.search ?? "");
    const fromUrl = params.get("fcm_token")?.trim();
    if (fromUrl) {
      win.localStorage?.setItem("goserve_fcm_token", fromUrl);
      params.delete("fcm_token");
      const qs = params.toString();
      win.history?.replaceState?.(null, "", `${win.location?.pathname ?? "/"}${qs ? `?${qs}` : ""}`);
      return { platform: "android", token: fromUrl };
    }
    const cached = win.localStorage?.getItem("goserve_fcm_token")?.trim();
    return cached ? { platform: "android", token: cached } : null;
  } catch {
    return null;
  }
}

export async function registerNative(d: Native): Promise<boolean> {
  try {
    const session = (await getClient().auth.getSession()).data.session?.access_token ?? "";
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/push/register`, {
      method: "POST", headers: { "content-type": "application/json", apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, authorization: `Bearer ${session}` }, body: JSON.stringify(d),
    });
    return res.ok && (await res.json().catch(() => null))?.ok === true;
  } catch {
    return false;
  }
}

// Story 1991: Order alerts off, and sign out, remove this phone's device row (the login is still on, so only the caller's own row goes).
// True when the row is gone or this phone has no token. Never throws, and gives up after `wait` ms, so a sign out with no network still finishes.
const forgetMine = async (token: string) => {
  const { data, error } = await getClient().rpc("push_device_forget_mine_v2", { p_token: token });
  return !error && (data as { ok?: boolean } | null)?.ok === true;
};
export async function forgetNative(w: object, forget: (token: string) => Promise<boolean> = forgetMine, wait = 2000): Promise<boolean> {
  try {
    const t = await wrapperToken(w);
    if (!t) return true;
    return await Promise.race([forget(t.token), new Promise<boolean>((r) => setTimeout(() => r(false), wait))]);
  } catch {
    return false;
  }
}

// Story 1991 (review): in the Android app alerts off is only the device row; the WebView has no PushManager, so the web path must not run there.
// "web" when this phone holds no device token (a browser): the caller turns off the web push as before.
// Review of W5: app or browser is told by the user agent mark, not by the token; in the app with no token yet, off is just off (no row to remove).
export async function alertsOffNative(w: object, forget: (token: string) => Promise<boolean> = forgetMine, inApp = typeof navigator !== "undefined" && inAppAgent(navigator.userAgent)): Promise<"off" | "failed" | "web"> {
  if (!(await wrapperToken(w))) return inApp ? "off" : "web";
  return (await forgetNative(w, forget)) ? "off" : "failed";
}

// Epic 1986, W5: the Play app's WebView has no Notification API. The page reads the app's state and asks through the bridge, only on a tap (no ask at launch, story 1990).
type Ask = (call: string, ms?: number) => Promise<string | null>;
export async function appAlertsPermission(ask: Ask = askShell): Promise<NotificationPermission> {
  const s = await ask("alertsState");
  return s === "granted" ? "granted" : s === "denied" ? "denied" : "default";   // no answer is not called blocked
}
export async function askAppAlerts(ask: Ask = askShell): Promise<"granted" | "denied"> {
  return (await ask("askAlerts", 10 * 60_000)) === "granted" ? "granted" : "denied";   // the customer may sit on the popup or in the app's settings
}
/** The device token: from the first URL or this phone's store, else from the app itself (Firebase may answer after the page opened). */
export async function appToken(w: object, ask: Ask = askShell): Promise<Native | null> {
  const t = await wrapperToken(w);
  if (t) return t;
  const token = ((await ask("fcmToken")) ?? "").trim();
  return token ? { platform: "android", token } : null;
}

// Story #1851: the re-save at app start and after sign in. A phone wrapper registers its device token; only a browser re-saves the web push.
export async function resaveAlerts(w: object, native: (d: Native) => Promise<boolean> = registerNative, web: () => Promise<unknown>): Promise<void> {
  const t = await wrapperToken(w);
  if (t) await native(t); else await web();
}
