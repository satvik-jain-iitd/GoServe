// Story 1896: what the Android order card gets in the FCM data map. Only strings; a field that is empty is left out; nothing about distance or a clock time.
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { fcmAndroid, fcmData } from "./fcm.ts";

Deno.test("fcmData: every field the card draws, as strings", () => {
  assertEquals(
    fcmData({ title: "GoServe", body: "Your order is on the way.", status: "out_for_delivery", order_id: "o1", eta_min: 9, kitchen: "K", line: "Your order is on the way.", kitchen_phone: "9000000001", rider_phone: "9000000002" }),
    { title: "GoServe", body: "Your order is on the way.", status: "out_for_delivery", order_id: "o1", eta_min: "9", kitchen: "K", line: "Your order is on the way.", kitchen_phone: "9000000001", rider_phone: "9000000002" },
  );
});

Deno.test("fcmData: an empty or missing field is left out; minutes of zero are left out", () => {
  assertEquals(fcmData({ title: "t", body: "b", status: "placed", eta_min: 0, kitchen: "", rider_phone: null }), { title: "t", body: "b", status: "placed" });
});

Deno.test("fcmData: whose number the button has, and a kitchen alert's kind and url", () => {
  assertEquals(fcmData({ title: "t", body: "b", status: "ready", rider_phone: "9000000009", call: "support" }), { title: "t", body: "b", status: "ready", rider_phone: "9000000009", call: "support" });
  assertEquals(fcmData({ title: "GoServe Kitchen", body: "New order #00000000 · 3 items", kind: "kitchen_alert", status: "new", order_id: "o1", url: "/kitchen/" }),
    { title: "GoServe Kitchen", body: "New order #00000000 · 3 items", kind: "kitchen_alert", status: "new", order_id: "o1", url: "/kitchen/" });
});

// 24 Dec: an old step must never come after Delivered. One collapse key per order: FCM keeps only the newest message for a phone that is off.
Deno.test("fcmAndroid: every step of one order shares one key, two orders never do, a kitchen alert has none", () => {
  const key = (o: Partial<Parameters<typeof fcmAndroid>[0]>) => fcmAndroid({ title: "t", body: "b", ...o }).collapse_key;
  assertEquals(key({ order_id: "o1", status: "ready" }), key({ order_id: "o1", status: "delivered" }));
  assertEquals(key({ order_id: "o1", status: "ready" }) === key({ order_id: "o2", status: "ready" }), false);
  assertEquals(key({ order_id: "o1", status: "new", kind: "kitchen_alert" }), undefined);   // FCM keeps four keys a phone: with keys, the fifth waiting order would be lost
  assertEquals(key({ status: "ready" }), undefined);
});

Deno.test("fcmAndroid: always high priority; a step waits an hour, the end 8 hours, a kitchen's ring 10 minutes", () => {
  const m = { title: "t", body: "b", order_id: "o1" };
  assertEquals(fcmAndroid({ ...m, status: "out_for_delivery" }), { priority: "HIGH", ttl: "3600s", collapse_key: "o1" });
  assertEquals([fcmAndroid({ ...m, status: "delivered" }).ttl, fcmAndroid({ ...m, status: "cancelled" }).ttl], ["28800s", "28800s"]);
  assertEquals(fcmAndroid({ ...m, status: "new", kind: "kitchen_alert" }).ttl, "600s");
});

// 24 Dec: a line of the notices.
import { fcm, noticeAndroid, noticeData } from "./fcm.ts";
import type { Row } from "./push.ts";
const row = (m: Partial<Row["message"]> = {}, ttl = 3600): Row => ({ send: 1, kind: "android", address: "tok", p256dh: null, auth: null, old: false, ttl, message: { title: "Order accepted", body: "Ready about 13:20", v: 2, send: 1, receipt: "r1", kind: "accepted", app: "customer", tag: "order:1", level: "sound", status: "accepted", order_id: "o1", eta_min: 25, ...m } });

Deno.test("noticeData: the whole message as one string, and beside it the fields the app from before draws from; all strings", () => {
  const d = noticeData(row({ rider_phone: null, line: "" }));
  assertEquals(JSON.parse(d.m).receipt, "r1");
  assertEquals([d.title, d.status, d.order_id, d.eta_min, "rider_phone" in d, "line" in d], ["Order accepted", "accepted", "o1", "25", false, false]);
  assertEquals(Object.values(d).every((v) => typeof v === "string"), true);
});

Deno.test("noticeAndroid: a ring is never folded into another; words without a sound do not wake the phone; taking away does", () => {
  assertEquals(noticeAndroid(row({ level: "ring" }, 60)), { priority: "HIGH", ttl: "60s" });
  assertEquals(noticeAndroid(row()), { priority: "HIGH", ttl: "3600s", collapse_key: "order:1" });
  assertEquals(noticeAndroid(row({ level: "silent" })).priority, "NORMAL");
  assertEquals(noticeAndroid(row({ level: "silent", stop: true })), { priority: "HIGH", ttl: "3600s" });
});

// A small Google of our own: the login and the send, on this machine only.
const google = (answer: (n: number) => Response) => {
  const seen = { logins: 0, sends: 0 };
  const srv = Deno.serve({ port: 0, onListen: () => {} }, async (req) => {
    await req.body?.cancel();
    if (new URL(req.url).pathname === "/token") { seen.logins++; await new Promise((r) => setTimeout(r, 20)); return Response.json({ access_token: `t${seen.logins}`, expires_in: 3600 }); }
    return answer(++seen.sends);
  });
  return { seen, base: `http://127.0.0.1:${(srv.addr as Deno.NetAddr).port}`, stop: () => srv.shutdown() };
};
const head = (w: string) => `-----${w} PRIVATE ${"KEY"}-----`;   // made fresh in every run, never a real key
const withKey = async (base: string, run: () => Promise<void>) => {
  const k = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const pem = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey("pkcs8", k.privateKey))));
  Deno.env.set("FCM_SERVICE_ACCOUNT", JSON.stringify({ project_id: "p", client_email: "e@test", private_key: [head("BEGIN"), pem, head("END"), ""].join("\n"), token_uri: `${base}/token` }));
  Deno.env.set("FCM_BASE", base);
  try { await run(); } finally { Deno.env.delete("FCM_SERVICE_ACCOUNT"); Deno.env.delete("FCM_BASE"); }
};

const free = ["env", "net"].every((name) => Deno.permissions.querySync({ name } as Deno.PermissionDescriptor).state === "granted");   // the plain check run has neither; the full suite has both
Deno.test({ name: "fcm: twenty at once ask Google for one login; a dead phone is gone; a login taken back is asked for again", ignore: !free, fn: async () => {
  const g = google((n) => n === 21 ? Response.json({ error: { status: "NOT_FOUND" } }, { status: 404 }) : n === 22 ? Response.json({ error: {} }, { status: 401 }) : Response.json({ name: "x" }));
  try {
    await withKey(g.base, async () => {
      const f = fcm();
      const all = await Promise.all(Array.from({ length: 20 }, () => f.notice!(row())));
      assertEquals([all.every((a) => !a.gone), g.seen.logins, g.seen.sends], [true, 1, 20]);
      assertEquals(await f.notice!(row()), { gone: true });
      await assertRejects(() => f.notice!(row()), Error, "401");
      assertEquals(await f.notice!(row()), { gone: false });
      assertEquals(g.seen.logins, 2);
    });
  } finally { await g.stop(); }
} });
