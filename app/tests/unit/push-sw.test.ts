// CR-0175 (24 Dec 2026): the browser's worker, one for each of our apps. It shows what the server says, answers "heard", and does the one thing of a button while the app stays closed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pushWorkerSource } from "../../src/pwa-push";

type Shown = { title: string; o: { body: string; tag: string; silent: boolean; renotify: boolean; requireInteraction: boolean; icon: string; image?: string; actions: { action: string; title: string }[]; data: any } };
const ORDER = "7e57ab1e-0000-4000-8000-0000000000f1";
const msg = (more: object = {}) => ({ v: 2, send: 7, receipt: "r7", kind: "step", app: "customer", tag: `order:${ORDER}`, level: "sound", version: 100, at: 1, title: "6 min • On the way", body: "Rahul is bringing your order.", order_id: ORDER, url: `/customer/?order_id=${ORDER}`, ...more });
const RING = msg({ app: "kitchen", kind: "kitchen_ring", tag: "ring:k1", level: "ring", title: "New order", body: "2 Veg thali.", url: "/kitchen/", buttons: [{ do: "open", words: "See the order" }] });

function phone(app = "customer", o: { answer?: (name: string, body: any) => unknown; windows?: { url: string; visibilityState?: string }[]; memory?: Map<string, string>; vapid?: string } = {}) {
  const on: Record<string, (e: unknown) => void> = {}, shown: Shown[] = [], tray = new Map<string, Shown>(), calls: { name: string; body: any }[] = [], opened: string[] = [], told: unknown[] = [], focused: string[] = [], subs: unknown[] = [];
  const memory = o.memory ?? new Map<string, string>();
  const self = {
    addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; },
    registration: {
      scope: `https://app.test/${app}/`,
      showNotification: async (title: string, opts: Shown["o"]) => { const s = { title, o: opts }; shown.push(s); tray.set(opts.tag, s); },
      getNotifications: async ({ tag }: { tag: string }) => (tray.has(tag) ? [tray.get(tag)] : []),
      pushManager: { subscribe: async (x: unknown) => { subs.push(x); return { toJSON: () => ({ endpoint: "https://p.test/new", keys: { p256dh: "K2", auth: "A2" } }) }; } },
    },
  };
  const fetchFn = async (url: string, init: { body: string }) => {
    const name = String(url).split("/").pop()!, body = JSON.parse(init.body);
    calls.push({ name, body });
    const a = o.answer?.(name, body);
    if (a instanceof Error) throw a;
    return { ok: true, json: async () => a ?? null };
  };
  const windows = (o.windows ?? []).map((w) => ({ ...w, focus: async () => { focused.push(w.url); }, postMessage: (m: unknown) => told.push(m) }));
  const clients = { matchAll: async () => windows, openWindow: async (u: string) => { opened.push(u); } };
  const caches = { open: async () => ({ match: async (k: string) => (memory.has(k) ? { json: async () => JSON.parse(memory.get(k)!) } : undefined), put: async (k: string, r: { text: () => Promise<string> }) => { memory.set(k, await r.text()); } }) };
  new Function("self", "fetch", "clients", "caches", pushWorkerSource("https://db.test", "anon-key", o.vapid ?? "AQID"))(self, fetchFn, clients, caches);
  const go = async (n: string, e: object) => { const w: Promise<unknown>[] = []; on[n]({ ...e, waitUntil: (p: Promise<unknown>) => w.push(p) }); await vi.runAllTimersAsync(); await Promise.all(w); };
  return {
    shown, tray, calls, opened, told, focused, subs, memory,
    push: (data: unknown) => go("push", { data: data === undefined ? null : { json: () => { if (data === "broken") throw new Error("x"); return data; } } }),
    tap: (action = "", tag = [...tray.keys()].pop()!) => { const s = tray.get(tag); return go("notificationclick", { action, notification: { data: s?.o.data, close: () => tray.delete(tag) } }); },
    renew: (e: object) => go("pushsubscriptionchange", e),
  };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("a message", () => {
  it("shows its words with a sound, under the name and icon of its own app, and says heard with its receipt", async () => {
    const p = phone();
    await p.push(msg());
    expect(p.shown).toHaveLength(1);
    expect(p.shown[0]).toMatchObject({ title: "6 min • On the way", o: { body: "Rahul is bringing your order.", tag: `order:${ORDER}`, silent: false, renotify: true, icon: "/icons/customer-192.png" } });
    expect(p.calls).toEqual([{ name: "notice_heard_v1", body: { p_send: 7, p_receipt: "r7" } }]);
  });
  it("is silent when the server says so", async () => {
    const p = phone();
    await p.push(msg({ level: "silent" }));
    expect(p.shown[0].o).toMatchObject({ silent: true, renotify: false });
  });
  it("shows its photo only when it was asked for; a step of the order has none", async () => {
    const p = phone();
    await p.push(msg({ photo: "https://x.test/a.webp" }));
    await p.push(msg({ kind: "open", tag: "open", photo: "https://x.test/a.webp" }));
    expect(p.shown.map((s) => s.o.image)).toEqual([undefined, "https://x.test/a.webp"]);
  });
  it("always shows something, also when it cannot be read or is empty", async () => {
    for (const bad of [undefined, "broken", {}, { title: "" }]) { const p = phone(); await p.push(bad); expect(p.shown, String(bad)).toHaveLength(1); }
  });
  it("a lost heard, or a full storage, never stops the alert", async () => {
    const p = phone("customer", { answer: () => new Error("offline") });
    await p.push(msg());
    expect(p.shown).toHaveLength(1);
  });
  it("tells an open page of this app, so it reads again at once; a page of another app is left alone", async () => {
    const p = phone("customer", { windows: [{ url: "https://app.test/customer/", visibilityState: "hidden" }, { url: "https://app.test/kitchen/", visibilityState: "hidden" }] });
    await p.push(msg());
    expect(p.told).toEqual([{ gs: "told", kind: "step", order_id: ORDER }]);
  });
});

describe("old news never covers new", () => {
  it("On the way after Delivered: Delivered stands, without a sound", async () => {
    const p = phone();
    await p.push(msg({ version: 200, title: "Delivered", body: "Enjoy your meal." }));
    await p.push(msg({ version: 100 }));
    expect(p.tray.size).toBe(1);
    expect(p.shown[1]).toMatchObject({ title: "Delivered", o: { silent: true } });
  });
  it("also when the newer one was wiped away and the worker had gone to sleep", async () => {
    const memory = new Map<string, string>();
    await phone("customer", { memory }).push(msg({ version: 200, title: "Delivered" }));
    const p = phone("customer", { memory });
    await p.push(msg({ version: 100 }));
    expect(p.shown[0]).toMatchObject({ title: "Delivered", o: { silent: true } });
  });
  it("another order has its own place", async () => {
    const p = phone();
    await p.push(msg({ version: 200 }));
    await p.push(msg({ version: 100, tag: "order:other" }));
    expect(p.shown[1].o.silent).toBe(false);
  });
  it("a message that is over by now makes no sound", async () => {
    const p = phone();
    await p.push(msg({ ends: Date.now() - 1 }));
    expect(p.shown[0].o.silent).toBe(true);
  });
});

describe("a ring", () => {
  it("sounds three times for each message and stays until somebody acts, with the kitchen's icon", async () => {
    const p = phone("kitchen");
    await p.push(RING);
    expect(p.shown.map((s) => [s.title, s.o.silent, s.o.renotify, s.o.requireInteraction, s.o.icon])).toEqual(Array(3).fill(["New order", false, true, true, "/icons/kitchen-192.png"]));
  });
  it("the server's reminder has the same version and rings again", async () => {
    const p = phone("kitchen");
    await p.push(RING);
    await p.push({ ...RING, send: 8 });
    expect(p.shown).toHaveLength(6);
    expect(p.shown[5].o.silent).toBe(false);
  });
  it("answered: it stops, says so without a sound, and a reminder that comes late does not start it again", async () => {
    const p = phone("kitchen");
    await p.push(RING);
    await p.push({ ...RING, send: 9, stop: true });
    expect(p.shown[3]).toMatchObject({ title: "No order waits", o: { silent: true, requireInteraction: false, actions: [] } });
    await p.push({ ...RING, send: 8 });
    expect(p.shown).toHaveLength(5);
    expect(p.shown[4]).toMatchObject({ title: "No order waits", o: { silent: true } });
  });
  it("wiped away between two sounds: it does not come back by itself", async () => {
    const p = phone("kitchen");
    setTimeout(() => p.tray.clear(), 1000);
    await p.push(RING);
    expect(p.shown).toHaveLength(1);
  });
  it("with the page open in front it sounds once: the page rings by itself", async () => {
    const p = phone("kitchen", { windows: [{ url: "https://app.test/kitchen/", visibilityState: "visible" }] });
    await p.push(RING);
    expect(p.shown).toHaveLength(1);
  });
});

describe("a tap", () => {
  it("opens the place the message names; an open page is brought to the front and goes there", async () => {
    const p = phone();
    await p.push(msg());
    await p.tap();
    expect([p.opened, p.tray.size]).toEqual([[`/customer/?order_id=${ORDER}`], 0]);
    const q = phone("customer", { windows: [{ url: "https://app.test/customer/", visibilityState: "hidden" }] });
    await q.push(msg());
    await q.tap();
    expect([q.opened, q.focused, q.told.at(-1)]).toEqual([[], ["https://app.test/customer/"], { gs: "open", url: `/customer/?order_id=${ORDER}` }]);
  });
  it("only a path of our own site is opened, else the app itself", async () => {
    for (const bad of ["https://evil.example", "//x", "/\\x", "javascript:alert(1)", 5, undefined]) {
      const p = phone("kitchen");
      await p.push(msg({ url: bad }));
      await p.tap();
      expect(p.opened, String(bad)).toEqual(["/kitchen/"]);
    }
  });
  it("Ready, OK, I am coming, I am on it, Good: done by the server with the receipt, and no page opens", async () => {
    for (const act of ["ready", "ok", "coming", "on_it", "good"]) {
      const p = phone("kitchen", { answer: (n) => (n === "notice_act_v1" ? { ok: true } : true) });
      await p.push(msg({ buttons: [{ do: act, words: "x" }] }));
      expect(p.shown[0].o.actions).toEqual([{ action: act, title: "x" }]);
      await p.tap(act);
      expect(p.calls.at(-1)).toEqual({ name: "notice_act_v1", body: { p_send: 7, p_receipt: "r7", p_do: act } });
      expect([p.opened, p.tray.size]).toEqual([[], 0]);
    }
  });
  it("Not good is saved and opens What went wrong", async () => {
    const p = phone("customer", { answer: (n) => (n === "notice_act_v1" ? { ok: true } : true) });
    await p.push(msg({ kind: "how", url: `/customer/?rate_order=${ORDER}` }));
    await p.tap("not_good");
    expect(p.opened).toEqual([`/customer/?rate_order=${ORDER}`]);
  });
  it("a tap that did not reach the server says so, and the button is still there", async () => {
    const p = phone("kitchen", { answer: (n) => (n === "notice_act_v1" ? new Error("offline") : true) });
    await p.push(msg({ buttons: [{ do: "ready", words: "Ready" }] }));
    await p.tap("ready");
    expect(p.shown[1].o).toMatchObject({ body: "Not sent. Tap again.", silent: true, actions: [{ action: "ready", title: "Ready" }] });
    const q = phone("kitchen", { answer: (n) => (n === "notice_act_v1" ? { ok: false, message: "Too late. Open the app." } : true) });
    await q.push(msg({ buttons: [{ do: "ready", words: "Ready" }] }));
    await q.tap("ready");
    expect(q.shown[1].o.body).toBe("Too late. Open the app.");
  });
  it("Kitchen ka raasta opens the way there, and every other button the app", async () => {
    const p = phone("rider");
    await p.push(msg({ lat: 28.55, lng: 77.2 }));
    await p.tap("kitchen_way");
    expect(p.opened).toEqual(["https://www.google.com/maps/dir/?api=1&destination=28.55,77.2"]);
    const q = phone();
    await q.push(msg());
    await q.tap("call_rider");
    expect(q.opened).toEqual([`/customer/?order_id=${ORDER}`]);
  });
});

describe("the browser changes this phone's address", () => {
  it("the server hears the old and the new one, with a line it was handed or one it asks for itself", async () => {
    const p = phone();
    await p.renew({ oldSubscription: { endpoint: "https://p.test/old" }, newSubscription: null });
    expect(p.subs).toHaveLength(1);
    expect(p.calls).toEqual([{ name: "device_renew_v1", body: { p_old: "https://p.test/old", p_new: "https://p.test/new", p_p256dh: "K2", p_auth: "A2" } }]);
  });
});

it("the worker's text holds no secret and speaks only to our server", () => {
  const text = pushWorkerSource("https://db.test", "anon-key", "AQID");
  expect(text).not.toMatch(/PRIVATE|service_role/i);
  expect([...text.matchAll(/https:\/\/[^/'"]+/g)].map((m) => m[0]).filter((h) => !["https://db.test", "https://www.google.com"].includes(h))).toEqual([]);
});
