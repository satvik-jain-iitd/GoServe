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

// 24 Dec (owner's yes): old news never covers new. A phone that was offline got "On the way" after "Delivered", and the old words stayed on top.
describe("an older step never covers a newer one", () => {
  type Shown = { title: string; body: string; data?: { status?: string | null }; tag: string; silent?: boolean };
  const phone = (list = true) => {
    const handlers: Record<string, (e: unknown) => void> = {};
    const tray = new Map<string, Shown>();   // like the real one: one per tag
    const all: Shown[] = [];
    const registration = {
      pushManager: { getSubscription: async () => null },
      showNotification: async (title: string, o: Omit<Shown, "title">) => { const n = { ...o, title }; tray.set(o.tag, n); all.push(n); },
      ...(list ? { getNotifications: async ({ tag }: { tag: string }) => (tray.has(tag) ? [tray.get(tag)!] : []) } : {}),
    };
    new Function("self", "fetch", "clients", pushWorkerSource("https://x.supabase.co", "anon"))({ addEventListener: (n: string, f: (e: unknown) => void) => { handlers[n] = f; }, registration }, async () => ({ ok: true, json: async () => null }), {});
    const push = async (status: string, body: string, order_id = "o1", url?: string) => {
      const waits: Promise<unknown>[] = [];
      handlers.push({ data: { json: () => ({ title: "GoServe", body, order_id, status, url }) }, waitUntil: (p: Promise<unknown>) => waits.push(p) });
      await Promise.all(waits);
    };
    return { push, tray, all };
  };
  it("Delivered stays when On the way comes late, without a second sound", async () => {
    const p = phone();
    await p.push("delivered", "Delivered. Enjoy your food.");
    await p.push("out_for_delivery", "Your food is on the way.");
    expect(p.tray.get("o1")).toMatchObject({ body: "Delivered. Enjoy your food.", silent: true, data: { status: "delivered" } });
    expect(p.all).toHaveLength(2);   // a push always shows something: the browser takes the permission away from a site that stays silent
  });
  it("a third late one is kept out too, and Cancelled is an end like Delivered", async () => {
    const p = phone();
    await p.push("cancelled", "The kitchen could not take this order.");
    await p.push("accepted", "The kitchen took your order.");
    await p.push("preparing", "Your food is being cooked.");
    expect(p.tray.get("o1")?.body).toBe("The kitchen could not take this order.");
  });
  it("every newer or same step is shown with its sound, step after step", async () => {
    const p = phone();
    for (const s of ["accepted", "preparing", "ready", "out_for_delivery", "arriving", "door_check", "delivered"]) {
      await p.push(s, s);
      expect(p.tray.get("o1")).toMatchObject({ body: s, silent: false });
    }
  });
  it("another order is another notification", async () => {
    const p = phone();
    await p.push("delivered", "Delivered.", "o1");
    await p.push("accepted", "The kitchen took your order.", "o2");
    expect([p.tray.get("o1")?.body, p.tray.get("o2")?.body]).toEqual(["Delivered.", "The kitchen took your order."]);
  });
  it("a kitchen's reminder is not a step: it rings again (renotify), a customer's next step does not yet", async () => {
    const p = phone();
    await p.push("kitchen_new", "New order", "o1", "/kitchen/");
    await p.push("kitchen_again", "Still waiting", "o1", "/kitchen/");
    expect(p.tray.get("o1")).toMatchObject({ body: "Still waiting", silent: false, renotify: true });
    await p.push("ready", "Your food is ready.", "o2");
    expect(p.tray.get("o2")).toMatchObject({ renotify: false });
  });
  it("a browser that cannot list its notifications shows the push as before", async () => {
    const p = phone(false);
    await p.push("ready", "Your food is ready.");
    expect(p.tray.get("o1")?.body).toBe("Your food is ready.");
  });
});
