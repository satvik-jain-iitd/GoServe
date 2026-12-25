// Alerts on this phone, for every app the same: a browser by its own line (phone.ts), one of our installed apps by the token its native part holds (pushNative.ts).
import { useEffect, useRef, useState } from "react";
import { readOff, writeOff } from "./alerts";
import { appWorker, canPush, forgetPhone, keepAlerts, takeLink, onWorkerWord, webAlerts, type AlertApp } from "./phone";
import { alertsState, unlockSound, type AlertsState, type PushResult } from "./push";
import { appAlertsPermission, appToken, askAppAlerts, registerNative, wrapperToken } from "./pushNative";
import { inAppAgent } from "./shellBridge";

const inApp = (): boolean => typeof navigator !== "undefined" && inAppAgent(navigator.userAgent);

/** Saves this phone for this app. `ask` puts the phone's question first (only ever after a tap). */
export async function saveThisPhone(app: AlertApp, ask: boolean): Promise<PushResult> {
  if (!inApp()) return webAlerts(app, ask);
  if ((ask ? await askAppAlerts() : await appAlertsPermission()) !== "granted") return "denied";
  const t = await appToken(window);
  return t && (await registerNative(t, app)) ? "on" : "failed";
}

/** Signing out: this phone is told nothing more of this app. The server first (it needs the login), then the browser. Never throws, and never holds the sign out longer than `wait`. */
export async function leavePhone(app: AlertApp, wait = 2000): Promise<void> {
  const late = new Promise<void>((r) => setTimeout(r, wait));
  const go = async () => {
    const t = await wrapperToken(window);
    if (t) await forgetPhone(app, t.token);
    if (inApp() || !("serviceWorker" in navigator)) return;
    const sub = await (await appWorker(app)).pushManager?.getSubscription?.();
    if (!sub) return;
    await forgetPhone(app, sub.endpoint).catch(() => null);   // offline: the browser still stops below
    await sub.unsubscribe();
  };
  await Promise.race([go().catch(() => undefined), late]);
}

/** The staff apps' alerts. "on" is only said once the server has this phone. */
export function useAlerts(app: AlertApp, signedIn: boolean): { state: AlertsState; turnOn: () => Promise<void> } {
  const native = inApp();
  const [state, setState] = useState<AlertsState>(() => (native ? "on" : alertsState(canPush() ? Notification.permission : undefined, canPush(), readOff(window.localStorage))));
  const saw = (r: PushResult) => setState(r === "on" ? "on" : r === "denied" ? (native || (canPush() && Notification.permission === "denied") ? "blocked" : "ask") : r === "unsupported" ? "none" : "ask");
  const latest = useRef(saw);
  latest.current = saw;
  useEffect(() => {
    if (!signedIn) return;
    return keepAlerts(app, () => !readOff(window.localStorage) && (native || (canPush() && Notification.permission === "granted")), (r) => latest.current(r), () => saveThisPhone(app, false));
  }, [app, signedIn, native]);
  return { state, turnOn: async () => { unlockSound(); writeOff(window.localStorage, false); saw(await saveThisPhone(app, true)); } };
}

/** The place an alert leads to, at the start of the page and while it is open. */
export function useAlertLink(app: AlertApp | undefined, go: (link: ReturnType<typeof takeLink>) => void): void {
  const latest = useRef(go);
  latest.current = go;
  useEffect(() => {
    if (!app) return;
    const first = takeLink();
    if (first.order || first.rate || first.dish || first.see) latest.current(first);
    return onWorkerWord(() => undefined, (url) => { try { const l = takeLink({ location: new URL(url, window.location.origin) as unknown as Location, history: { state: null, replaceState: () => undefined } as unknown as History }); if (l.order || l.rate || l.dish) latest.current(l); } catch { /* not an address */ } });
  }, [app]);
}
