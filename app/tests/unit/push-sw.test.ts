// Story #1067: the service worker shows the words that come inside the push (no round trip to the database), and still asks the database when a push has none (the empty pushes of MAIN 34).
import { describe, expect, it, vi } from "vitest";
import { pushWorkerSource } from "../../src/pwa-push";

function worker() {
  const handlers: Record<string, (e: unknown) => void> = {};
  const shown: { title: string; opts: { body: string; tag: string } }[] = [];
  const fetched: string[] = [];
  const self = {
    addEventListener: (n: string, f: (e: unknown) => void) => { handlers[n] = f; },
    registration: { pushManager: { getSubscription: async () => ({ endpoint: "https://push.example/abc" }) }, showNotification: async (title: string, opts: { body: string; tag: string }) => { shown.push({ title, opts }); } },
  };
  const fetchFn = vi.fn(async (url: string) => {
    fetched.push(url);
    return { ok: true, json: async () => (url.endsWith("push_latest") ? { title: "GoServe", body: "From the database.", order_id: "dbo" } : null) };
  });
  new Function("self", "fetch", "clients", pushWorkerSource("https://x.supabase.co", "anon"))(self, fetchFn, { openWindow: async () => undefined });
  const push = async (data: unknown) => {
    const waits: Promise<unknown>[] = [];
    handlers.push({ data: data === undefined ? null : { json: () => data }, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  return { push, shown, fetched };
}

describe("push event", () => {
  it("shows the title, the words and the order tag that came inside the push, and does not ask the database for them", async () => {
    const w = worker();
    await w.push({ title: "GoServe", body: "Your order is ready.", order_id: "o1", status: "ready" });
    expect(w.shown).toEqual([{ title: "GoServe", opts: expect.objectContaining({ body: "Your order is ready.", tag: "o1" }) }]);
    expect(w.fetched.filter((u) => u.endsWith("push_latest"))).toEqual([]);
  });
  it("a push with no words still asks the database, as before", async () => {
    const w = worker();
    await w.push(undefined);
    expect(w.fetched.some((u) => u.endsWith("push_latest"))).toBe(true);
    expect(w.shown[0].opts).toMatchObject({ body: "From the database.", tag: "dbo" });
  });
  it("words that cannot be read, or an empty body, fall back to asking the database; a notification is always shown", async () => {
    const w = worker();
    await w.push({ title: "GoServe", body: "" });
    expect(w.shown).toHaveLength(1);
    expect(w.fetched.some((u) => u.endsWith("push_latest"))).toBe(true);
  });
});

describe("item: a kitchen push opens the kitchen app, never the customer screen", () => {
  const build = () => {
    const handlers: Record<string, (e: unknown) => void> = {};
    const shown: { opts: { data?: { url?: string }; requireInteraction?: boolean; icon?: string } }[] = [];
    const opened: string[] = [];
    const self = { addEventListener: (n: string, f: (e: unknown) => void) => { handlers[n] = f; }, registration: { pushManager: { getSubscription: async () => null }, showNotification: async (_t: string, opts: { data?: { url?: string }; requireInteraction?: boolean }) => { shown.push({ opts }); } } };
    new Function("self", "fetch", "clients", pushWorkerSource("https://x.supabase.co", "anon"))(self, async () => ({ ok: true, json: async () => null }), { openWindow: async (u: string) => { opened.push(u); } });
    return { handlers, shown, opened };
  };
  it("the push carries its url; the click opens it", async () => {
    const w = build();
    const waits: Promise<unknown>[] = [];
    w.handlers.push({ data: { json: () => ({ title: "New order", body: "No. 1043aaaa · 3 items", url: "/kitchen/" }) }, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
    expect(w.shown[0].opts.data?.url).toBe("/kitchen/");
    expect(w.shown[0].opts.requireInteraction).toBe(true);   // a kitchen alert stays until a person acts
    const clicks: Promise<unknown>[] = [];
    w.handlers.notificationclick({ notification: { close: () => undefined, data: w.shown[0].opts.data }, waitUntil: (p: Promise<unknown>) => clicks.push(p) });
    await Promise.all(clicks);
    expect(w.opened).toEqual(["/kitchen/"]);
  });
  it("a customer push with no url still opens the customer app", async () => {
    const w = build();
    const clicks: Promise<unknown>[] = [];
    w.handlers.notificationclick({ notification: { close: () => undefined, data: undefined }, waitUntil: (p: Promise<unknown>) => clicks.push(p) });
    await Promise.all(clicks);
    expect(w.opened).toEqual(["/customer/"]);
  });
  it("only a same-site path is opened: https://evil.example, //x and /\\x fall back to the customer app", async () => {
    for (const bad of ["https://evil.example", "//x", "/\\x", "javascript:alert(1)", 5]) {
      const w = build();
      const waits: Promise<unknown>[] = [];
      w.handlers.push({ data: { json: () => ({ title: "t", body: "b", url: bad }) }, waitUntil: (p: Promise<unknown>) => waits.push(p) });
      await Promise.all(waits);
      expect(w.shown[0].opts.data?.url, String(bad)).toBe("/customer/");
    }
  });
  it("a kitchen url gets the kitchen icon, others keep the customer icon", async () => {
    const icons: Record<string, string> = {};
    for (const url of ["/kitchen/", "/customer/"]) {
      const w = build();
      const waits: Promise<unknown>[] = [];
      w.handlers.push({ data: { json: () => ({ title: "t", body: "b", url }) }, waitUntil: (p: Promise<unknown>) => waits.push(p) });
      await Promise.all(waits);
      icons[url] = (w.shown[0].opts as { icon?: string }).icon ?? "";
    }
    expect(icons).toEqual({ "/kitchen/": "/icons/kitchen-192.png", "/customer/": "/icons/customer-192.png" });
  });
});
