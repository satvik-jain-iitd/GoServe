// The installed app's side of the bridge (lib/shellBridge.ts), for a test: it posts its port when the page has loaded, and answers from `parts` like a phone.
import type { BrowserContext, Page } from "@playwright/test";

export async function inOurApp(context: BrowserContext, parts: Record<string, 0 | 1>, more: Record<string, string> = {}): Promise<void> {
  await context.addInitScript(([parts, more]) => {
    const w = window as unknown as { __parts: Record<string, number>; __asked: string[] };
    w.__parts = { ...parts }; w.__asked = [];
    const ua = navigator.userAgent; Object.defineProperty(navigator, "userAgent", { get: () => `${ua} GoServeApp/2.0` });
    window.addEventListener("load", () => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = (e) => {
        const [id, call] = String(e.data).split(/\|(.*)/s), say = (v: string) => port1.postMessage(`${id}|${v}`);
        w.__asked.push(call);
        if (call === "setup") return say(Object.entries(w.__parts).map(([k, v]) => `${k}=${v}`).join(","));
        if (call.startsWith("setup:")) { w.__parts[call.slice(6)] = 1; return say("ok"); }
        say((more as Record<string, string>)[call] ?? ({ alertsState: "granted", askAlerts: "granted", fcmToken: "token-of-this-phone", speaks: "2" } as Record<string, string>)[call] ?? "");
      };
      window.postMessage("goserve-bridge", "*", [port2]);
    });
  }, [parts, more] as const);
}
export const asked = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { __asked: string[] }).__asked);
