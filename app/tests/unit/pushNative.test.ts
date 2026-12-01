// Story #554: the native push seam. The row and the web push are tested in tests/e2e/alerts.spec.ts.
import { describe, expect, it } from "vitest";
import { placeholderLeft, resaveAlerts, wrapperToken } from "../../src/lib/pushNative";

describe("the native push seam", () => {
  it("a browser has no wrapper, so there is no token", async () => {
    expect(await wrapperToken({})).toBeNull();
  });
  it("a wrapper hands over its platform and token", async () => {
    expect(await wrapperToken({ GoServeNative: { platform: "ios", pushToken: async () => "tok-i" } })).toEqual({ platform: "ios", token: "tok-i" });
  });
  it("a wrapper with a platform we do not send to, or an empty token, gives nothing", async () => {
    expect(await wrapperToken({ GoServeNative: { platform: "web", pushToken: async () => "t" } })).toBeNull();
    expect(await wrapperToken({ GoServeNative: { platform: "android", pushToken: async () => "" } })).toBeNull();
    expect(await wrapperToken({ GoServeNative: { platform: "android", pushToken: async () => { throw new Error("denied"); } } })).toBeNull();
  });
  it("seam: switched on with the bridge built is not a placeholder", () => {
    expect(placeholderLeft({ VITE_PUSH_NATIVE: "real" })).toBe(false);
    expect(placeholderLeft({})).toBe(false);
  });
  it("seam: the env this run was started with must not hold the placeholder with the native push on", () => {
    expect(placeholderLeft(import.meta.env), "VITE_PUSH_NATIVE=real needs the wrapper bridge in src/lib/pushNative.ts (owner click: FCM and Apple)").toBe(false);
  });
  it("story 1851: Android app, granted, signed in: the device token is registered and web push is skipped", async () => {
    const calls: string[] = [];
    const w = { GoServeNative: { platform: "android", pushToken: async () => "tok-a" } };
    await resaveAlerts(w, async (d) => { calls.push(`native:${d.token}`); return true; }, async () => { calls.push("web"); });
    expect(calls).toEqual(["native:tok-a"]);
  });
  it("story 1851: a browser has no token, so the web push is re-saved", async () => {
    const calls: string[] = [];
    await resaveAlerts({}, async () => { calls.push("native"); return true; }, async () => { calls.push("web"); });
    expect(calls).toEqual(["web"]);
  });
});
