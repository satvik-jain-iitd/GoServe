// Story #554: the native push seam. The row and the web push are tested in tests/e2e/alerts.spec.ts.
import { describe, expect, it } from "vitest";
import { alertsOffNative, appAlertsPermission, appToken, askAppAlerts, forgetNative, placeholderLeft, resaveAlerts, wrapperToken } from "../../src/lib/pushNative";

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

// Story 1991: Order alerts off, and sign out, remove this phone's device row, so alerts stop on this phone.
describe("story 1991: forget this phone's device row", () => {
  const app = { GoServeNative: { platform: "android", pushToken: async () => "tok-a" } };
  it("Given the Android app with its token, when alerts are turned off or I sign out, then this phone's row is removed", async () => {
    const gone: string[] = [];
    expect(await forgetNative(app, async (t) => { gone.push(t); return true; })).toBe(true);
    expect(gone).toEqual(["tok-a"]);
  });
  it("Given the token the Android app left in storage, when I sign out, then that token's row is removed", async () => {
    const gone: string[] = [];
    const w = { localStorage: { getItem: (k: string) => (k === "goserve_fcm_token" ? "tok-c" : null), setItem: () => {} } };
    expect(await forgetNative(w, async (t) => { gone.push(t); return true; })).toBe(true);
    expect(gone).toEqual(["tok-c"]);
  });
  it("Given a browser with no device token, when I sign out, then nothing is sent and it is done", async () => {
    let called = false;
    expect(await forgetNative({}, async () => { called = true; return true; })).toBe(true);
    expect(called).toBe(false);
  });
  it("Given the server refuses, when alerts are turned off, then it says it failed", async () => {
    expect(await forgetNative(app, async () => false)).toBe(false);
  });
  it("Given no network, when I sign out, then the removal fails quietly and the sign out still goes on", async () => {
    expect(await forgetNative(app, async () => { throw new TypeError("Failed to fetch"); })).toBe(false);
    const steps: string[] = [];
    await forgetNative(app, () => new Promise<boolean>(() => {}), 20).then((ok) => steps.push(`forget:${ok}`));   // a call that never answers is given up
    steps.push("signed out");
    expect(steps).toEqual(["forget:false", "signed out"]);
  });
});

describe("alerts off in the Android app (story 1991, review)", () => {
  const app = { localStorage: { getItem: (k: string) => (k === "goserve_fcm_token" ? "tok-c" : null), setItem: () => {} } };
  it("Given the app, when the row is forgotten, then alerts are off and the web push path is not needed", async () => {
    expect(await alertsOffNative(app, async () => true)).toBe("off");
  });
  it("Given the app, when the row cannot be forgotten, then it fails and the switch stays on", async () => {
    expect(await alertsOffNative(app, async () => false)).toBe("failed");
  });
  it("Given a browser with no device token, when alerts go off, then the web push path takes over", async () => {
    let called = false;
    expect(await alertsOffNative({}, async () => { called = true; return true; })).toBe("web");
    expect(called).toBe(false);
  });
});

// Epic 1986, W5: the Play app's WebView has no Notification API, so the page reads and asks for alerts through the bridge; it never asks at launch.
describe("alerts in the Play app go through the bridge (epic 1986 W5)", () => {
  const bridge = (answers: Record<string, string | null>) => { const asked: string[] = []; return { asked, ask: async (call: string) => { asked.push(call); return answers[call] ?? null; } }; };

  it("Given the Play app, when the page reads the alerts state, then the app's granted, denied or prompt becomes the page's permission", async () => {
    expect(await appAlertsPermission(bridge({ alertsState: "granted" }).ask)).toBe("granted");
    expect(await appAlertsPermission(bridge({ alertsState: "denied" }).ask)).toBe("denied");
    expect(await appAlertsPermission(bridge({ alertsState: "prompt" }).ask)).toBe("default");
    expect(await appAlertsPermission(bridge({}).ask)).toBe("default");   // no answer: nothing is said blocked
  });
  it("Given the alerts step, when I tap Allow, then the app asks Android once and the page hears yes or no", async () => {
    const yes = bridge({ askAlerts: "granted" });
    expect(await askAppAlerts(yes.ask)).toBe("granted");
    expect(yes.asked).toEqual(["askAlerts"]);
    expect(await askAppAlerts(bridge({ askAlerts: "denied" }).ask)).toBe("denied");
    expect(await askAppAlerts(bridge({}).ask)).toBe("denied");
  });
  it("Given no token in the first URL, when the page needs the device token, then it asks the app for it", async () => {
    expect(await appToken({}, bridge({ fcmToken: "tok-b" }).ask)).toEqual({ platform: "android", token: "tok-b" });
    expect(await appToken({}, bridge({ fcmToken: "" }).ask)).toBeNull();
    const kept = { localStorage: { getItem: (k: string) => (k === "goserve_fcm_token" ? "tok-c" : null), setItem: () => {} } };
    const b = bridge({ fcmToken: "tok-b" });
    expect(await appToken(kept, b.ask)).toEqual({ platform: "android", token: "tok-c" });
    expect(b.asked).toEqual([]);
  });
  it("Given the Play app with no device token yet, when alerts go off, then off is just off and the web path never runs", async () => {
    let called = false;
    expect(await alertsOffNative({}, async () => { called = true; return true; }, true)).toBe("off");
    expect(called).toBe(false);
  });
});
