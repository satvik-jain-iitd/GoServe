// Story #1067: the real library builds the request (RFC 8291 payload, RFC 8292 VAPID); our fetch sends it. No push service is reached: the fetch is the test's own.
import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { topicOf, TTL_S, webSender } from "./webpush.ts";

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

Deno.test("a push carries VAPID, ttl 600, urgency high and an encrypted body, to the subscription's address", async () => {
  const phone = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const server = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const vapid = { subject: "mailto:ops@goserve.test", publicKey: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", server.publicKey))), privateKey: (await crypto.subtle.exportKey("jwk", server.privateKey)).d! };
  const seen: { url: string; init: RequestInit }[] = [];
  const fake = ((url: string, init: RequestInit) => { seen.push({ url, init }); return Promise.resolve(new Response(null, { status: 201 })); }) as unknown as typeof fetch;
  const sub = { endpoint: "https://push.example/send/abc", p256dh: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", phone.publicKey))), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) };
  const res = await webSender(vapid, fake)(sub, JSON.stringify({ title: "GoServe", body: "Your order is ready." }));
  assertEquals(res.status, 201);
  assertEquals(seen.length, 1);
  assertEquals(seen[0].url, sub.endpoint);
  const h = new Headers(seen[0].init.headers);
  assertMatch(h.get("authorization") ?? "", /^vapid t=.+, k=.+$/);
  assertEquals([h.get("ttl"), h.get("urgency"), h.get("content-encoding")], [String(TTL_S), "high", "aes128gcm"]);
  assertEquals(seen[0].init.method, "POST");
  assertEquals((seen[0].init.body as Uint8Array).length > 80, true);   // the text is inside, encrypted; it is not the plain JSON
  assertEquals(new TextDecoder().decode(seen[0].init.body as Uint8Array).includes("Your order is ready"), false);
});

// 24 Dec: old news never covers new. The topic lets the push service keep only the newest push of an order.
Deno.test("topicOf: an order's id without dashes, 32 characters; a kitchen alert has its own; anything else has none", () => {
  const id = "7e57ab1e-0000-4000-8000-0000000000f1";
  assertEquals(topicOf(id, "ready"), "7e57ab1e0000400080000000000000f1");
  assertEquals(topicOf(id, "delivered"), topicOf(id, "ready"));
  assertEquals([topicOf(id, "kitchen_new"), topicOf(id, "kitchen_new")!.length], ["ke57ab1e0000400080000000000000f1", 32]);
  assertEquals([topicOf("kitchen-7e57ab1e-0000-4000-8000-0000000000f1", "open"), topicOf(null, null), topicOf("o1", "ready")], [undefined, undefined, undefined]);
});

Deno.test("a push carries its order as the topic; the end of an order waits 8 hours, a running step 10 minutes", async () => {
  const phone = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const server = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const vapid = { subject: "mailto:ops@goserve.test", publicKey: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", server.publicKey))), privateKey: (await crypto.subtle.exportKey("jwk", server.privateKey)).d! };
  const seen: Headers[] = [];
  const fake = ((_url: string, init: RequestInit) => { seen.push(new Headers(init.headers)); return Promise.resolve(new Response(null, { status: 201 })); }) as unknown as typeof fetch;
  const sub = { endpoint: "https://push.example/send/abc", p256dh: b64u(new Uint8Array(await crypto.subtle.exportKey("raw", phone.publicKey))), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) };
  const order_id = "7e57ab1e-0000-4000-8000-0000000000f1";
  for (const about of [{ order_id, status: "ready" }, { order_id, status: "delivered" }, undefined]) await webSender(vapid, fake)(sub, "{}", about);
  assertEquals(seen.map((h) => [h.get("topic"), h.get("ttl")]), [["7e57ab1e0000400080000000000000f1", "600"], ["7e57ab1e0000400080000000000000f1", "28800"], [null, "600"]]);
});

Deno.test("noticeTopic: letters and digits, 32 at most, one for each place on the phone", async () => {
  const { noticeTopic } = await import("./webpush.ts");
  const O = "7e57ab1e-0000-4000-8000-0000000000f1", a = noticeTopic(`order:${O}`), b = noticeTopic(`rate:${O}`);
  assertEquals([/^[0-9a-z]{1,32}$/i.test(a), a !== b, noticeTopic("")], [true, true, "goserve"]);
});
