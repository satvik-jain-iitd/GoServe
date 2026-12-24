// Story A7 (#154): web push. The phone subscribes once. The worker's own tests: push-sw.test.ts.
import { afterEach, describe, expect, it, vi } from "vitest";
import { RING_EVERY_MS, alertsState, enablePush, startRing, subscriptionPayload, urlBase64ToUint8Array } from "../../src/lib/push";

describe("urlBase64ToUint8Array", () => {
  it("turns a url-safe base64 key into bytes", () => {
    expect(Array.from(urlBase64ToUint8Array("AQID"))).toEqual([1, 2, 3]);
    expect(Array.from(urlBase64ToUint8Array("-_8"))).toEqual([251, 255]);   // - and _ are + and /, and the padding may be left out
  });
});

describe("subscriptionPayload", () => {
  it("is the endpoint and the two keys, as the database function wants them", () => {
    expect(subscriptionPayload({ endpoint: "https://push.example/abc", keys: { p256dh: "P", auth: "A" } })).toEqual({ p_endpoint: "https://push.example/abc", p_p256dh: "P", p_auth: "A" });
  });
  it("refuses a subscription with no keys", () => {
    expect(() => subscriptionPayload({ endpoint: "https://x", keys: {} })).toThrow();
  });
});

describe("enablePush", () => {
  const sub = { toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "P", auth: "A" } }) };
  const deps = (over: object = {}) => ({
    vapidKey: "AQID", supported: () => true, permission: vi.fn().mockResolvedValue("granted"),
    subscribe: vi.fn().mockResolvedValue(sub), save: vi.fn().mockResolvedValue(null), ...over,
  });
  it("asks permission, subscribes with the public key and saves the subscription", async () => {
    const d = deps();
    expect(await enablePush(d)).toBe("on");
    expect(Array.from(d.subscribe.mock.calls[0][0] as Uint8Array)).toEqual([1, 2, 3]);
    expect(d.save).toHaveBeenCalledWith({ p_endpoint: "https://push.example/abc", p_p256dh: "P", p_auth: "A" });
  });
  it("says denied and saves nothing when the person says no", async () => {
    const d = deps({ permission: vi.fn().mockResolvedValue("denied") });
    expect(await enablePush(d)).toBe("denied");
    expect(d.save).not.toHaveBeenCalled();
  });
  it("says unsupported where the browser has no push, and not_set_up without a key", async () => {
    expect(await enablePush(deps({ supported: () => false }))).toBe("unsupported");
    expect(await enablePush(deps({ vapidKey: "" }))).toBe("not_set_up");
  });
  it("says failed, not on, when the save fails", async () => {
    expect(await enablePush(deps({ save: vi.fn().mockResolvedValue("boom") }))).toBe("failed");
  });
});

// Owner, 1 Dec 2026: the kitchen alert. The ring repeats until stopped, and the strip state.
afterEach(() => vi.useRealTimers());

describe("the ring", () => {
  it("sounds at once, repeats every 4 seconds, and stops when told", () => {
    vi.useFakeTimers();
    const play = vi.fn();
    const stop = startRing(play);
    expect(play).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RING_EVERY_MS * 3);
    expect(play).toHaveBeenCalledTimes(4);
    stop();
    vi.advanceTimersByTime(RING_EVERY_MS * 3);
    expect(play).toHaveBeenCalledTimes(4);
  });
});

describe("the alerts strip", () => {
  it("on, ask, blocked or none", () => {
    expect(alertsState("granted", true, false)).toBe("on");
    expect(alertsState("granted", true, true)).toBe("ask");   // turned off earlier on this phone
    expect(alertsState("default", true, false)).toBe("ask");
    expect(alertsState("denied", true, false)).toBe("blocked");
    expect(alertsState("default", false, false)).toBe("none");
    expect(alertsState(undefined, true, false)).toBe("none");
  });
});
