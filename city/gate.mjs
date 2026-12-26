// The door of the city (one address for everything, as Supabase has it) and its edge: Google's messages, the browsers' push services and Razorpay, all played on this machine.
// What our functions ask of somebody outside comes to /edge/outside/<the real host>/<the real path> (city/functions.ts).
// The edge can be told to behave badly, because the real ones do: POST /edge/control {"fcm": "ok|slow|down|hang", "push": ..., "razorpay": ...}. GET /edge/seen lists what came.
import { createDecipheriv, createECDH, createHmac, randomUUID } from "node:crypto";
import http from "node:http";
import net from "node:net";

const PORT = 54321, TO = { rest: 54331, auth: 54332, realtime: 54333, storage: 54334, functions: 54335 };
const seen = [], mode = { fcm: "ok", push: "ok", razorpay: "ok", map: "ok", telegram: "ok", functions: "ok" }, dead = new Set(), phones = new Map(), orders = new Map(), refunds = new Map();
const note = (kind, what) => { seen.push({ n: seen.length + 1, at: Date.now(), kind, ...what }); if (seen.length > 20000) seen.splice(0, 5000); };
const read = (req) => new Promise((done) => { const all = []; req.on("data", (d) => all.push(d)); req.on("end", () => done(Buffer.concat(all))); });
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
const say = (res, status, body) => { res.writeHead(status, { ...cors, "content-type": "application/json" }); res.end(JSON.stringify(body)); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** True when the call was answered (badly) here already. */
const bad = async (res, who) => { if (mode[who] === "slow") await wait(2000); if (mode[who] === "down") { say(res, 503, { error: { status: "UNAVAILABLE" } }); return true; } return mode[who] === "hang"; };

// A browser's message is sealed for that browser (RFC 8291). The city's phones give the edge their keys, so the test can read what would stand on the screen.
function open(phone, body) {
  const salt = body.subarray(0, 16), theirs = body.subarray(21, 21 + body[20]), sealed = body.subarray(21 + body[20]);
  const me = createECDH("prime256v1"); me.setPrivateKey(Buffer.from(phone.priv, "base64url"));
  const mac = (k, v) => createHmac("sha256", k).update(v).digest();
  const ikm = mac(mac(Buffer.from(phone.auth, "base64url"), me.computeSecret(theirs)), Buffer.concat([Buffer.from("WebPush: info\0"), me.getPublicKey(), theirs, Buffer.from([1])]));
  const prk = mac(salt, ikm), key = mac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16), nonce = mac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);
  const d = createDecipheriv("aes-128-gcm", key, nonce); d.setAuthTag(sealed.subarray(-16));
  const text = Buffer.concat([d.update(sealed.subarray(0, -16)), d.final()]);
  return JSON.parse(text.subarray(0, text.lastIndexOf(2)).toString());
}

async function edge(req, res, path) {
  const body = await read(req);
  if (path === "/edge/seen") return say(res, 200, seen.slice(Number(new URL(req.url, "http://x").searchParams.get("from") ?? 0)));
  if (path === "/edge/control") { const c = JSON.parse(body.toString() || "{}"); for (const k of Object.keys(mode)) if (c[k]) mode[k] = c[k]; for (const t of c.dead ?? []) dead.add(t); if (c.reset) { seen.length = 0; dead.clear(); for (const k of Object.keys(mode)) mode[k] = "ok"; } return say(res, 200, { mode, seen: seen.length }); }
  if (path === "/edge/phone") { const p = JSON.parse(body.toString()); phones.set(p.id, p); return say(res, 200, { ok: true }); }
  if (path === "/edge/outside/oauth2.googleapis.com/token") { note("google_login", {}); return say(res, 200, { access_token: randomUUID(), expires_in: 3600 }); }
  if (path.startsWith("/edge/outside/fcm.googleapis.com/")) {
    const m = JSON.parse(body.toString()).message;
    note("fcm", { to: m.token, priority: m.android?.priority, ttl: m.android?.ttl, collapse: m.android?.collapse_key ?? null, message: m.data?.m ? JSON.parse(m.data.m) : null, flat: m.data });
    if (await bad(res, "fcm")) return;
    return dead.has(m.token) ? say(res, 404, { error: { status: "NOT_FOUND" } }) : say(res, 200, { name: randomUUID() });
  }
  if (path.startsWith("/edge/push/")) {
    const id = path.slice(11), phone = phones.get(id); let message = null;
    try { message = phone ? open(phone, body) : null; } catch (e) { note("unreadable", { to: id, why: String(e) }); }
    note("push", { to: id, urgency: req.headers.urgency, ttl: Number(req.headers.ttl), topic: req.headers.topic ?? null, vapid: String(req.headers.authorization ?? "").startsWith("vapid "), message });
    if (await bad(res, "push")) return;
    res.writeHead(dead.has(id) ? 410 : 201); return res.end();
  }
  if (path.startsWith("/edge/outside/api.razorpay.com/v1/")) {
    const p = path.slice(33), b = body.length ? JSON.parse(body.toString()) : null; let m;
    note("razorpay", { call: `${req.method} ${p}` });
    if (await bad(res, "razorpay")) return;
    if (p === "/orders") { const o = { id: `order_${randomUUID().slice(0, 14)}`, amount: b.amount, currency: b.currency, receipt: b.receipt, payments: [] }; orders.set(o.id, o); return say(res, 200, o); }
    if ((m = /^\/orders\/([^/]+)\/payments$/.exec(p))) return say(res, 200, { items: orders.get(m[1])?.payments ?? [] });
    if ((m = /^\/payments\/([^/]+)\/refund$/.exec(p))) { const key = req.headers["x-refund-idempotency"]; const r = refunds.get(key) ?? { id: `rfnd_${randomUUID().slice(0, 14)}`, payment_id: m[1], amount: b.amount, status: "processed" }; if (!refunds.has(key)) refunds.set(key, r); return say(res, 200, r); }
    if ((m = /^\/payments\/([^/]+)\/refunds\/([^/]+)$/.exec(p))) return say(res, 200, [...refunds.values()].find((r) => r.id === m[2]) ?? { status: "failed" });
  }
  if (path === "/edge/outside/api.olamaps.io/auth/v1/token") return say(res, 200, { access_token: `city.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.city` });
  if (path === "/edge/outside/api.olamaps.io/places/v1/reverse-geocode") {
    note("map", { asked: "place" });
    if (await bad(res, "map")) return;
    if (Number(/latlng=[\d.]+(?:,|%2C)([\d.]+)/i.exec(req.url)?.[1]) > 77.3) return say(res, 200, { results: [{ address_components: [{ types: ["sublocality"], long_name: "Sector 62" }, { types: ["locality"], long_name: "Noida" }, { types: ["administrative_area_level_1"], long_name: "Uttar Pradesh" }, { types: ["postal_code"], long_name: "201309" }] }] });   // across the river, where no kitchen of ours reaches
    return say(res, 200, { results: [{ address_components: [{ types: ["sublocality"], long_name: "Green Park" }, { types: ["locality"], long_name: "New Delhi" }, { types: ["administrative_area_level_1"], long_name: "Delhi" }, { types: ["postal_code"], long_name: "110016" }] }] });
  }
  if (path.startsWith("/edge/outside/api.telegram.org/")) { note("telegram", JSON.parse(body.toString())); if (await bad(res, "telegram")) return; return say(res, 200, { ok: true }); }
  if (path.startsWith("/edge/tiles/")) { res.writeHead(200, { ...cors, "content-type": "image/png" }); return res.end(TILE); }
  if (path.startsWith("/edge/outside/")) { note("stranger", { path }); return say(res, 502, { message: "nobody plays this one in the city" }); }
  // The customer paid in his UPI app: from now on Razorpay's books hold it. The message about it is the test's to send, late, twice or never.
  if (path === "/edge/pay") { const { order } = JSON.parse(body.toString()); const o = orders.get(order); if (!o) return say(res, 404, {}); const pay = { id: `pay_${randomUUID().slice(0, 14)}`, order_id: order, amount: o.amount, currency: o.currency, status: "captured" }; o.payments.push(pay); return say(res, 200, pay); }
  say(res, 404, { edge: path });
}

const pass = (req, res, port, path, host) => {
  const go = http.request({ host: "127.0.0.1", port, path, method: req.method, headers: { ...req.headers, host: host ?? `127.0.0.1:${port}`, "x-forwarded-for": req.headers["x-forwarded-for"] ?? "127.0.0.1" } }, (r) => { const h = { ...r.headers }; if (!h["access-control-allow-origin"]) Object.assign(h, cors); res.writeHead(r.statusCode, h); r.pipe(res); });
  go.on("error", () => { if (!res.headersSent) say(res, 502, { message: "this part of the city does not answer" }); else res.end(); });
  req.pipe(go);
};
const TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkeP7/PwAGhQLoF6m3XQAAAABJRU5ErkJggg==", "base64");   // one grey point: the map has a ground
const LIVE_HOST = "realtime-dev.localhost";   // the live lines know their tenant by this name
const server = http.createServer(async (req, res) => {
  const path = req.url.split("?")[0], [, part, v, ...rest] = path.split("/"), q = req.url.slice(path.length);
  if (part === "edge") return edge(req, res, path);
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  if (v !== "v1" || !TO[part]) return say(res, 404, { message: "no such door" });
  if (part === "functions") { if (await bad(res, "functions")) return; if (rest[0] === "push") note("asked_to_send", {}); }
  if (part === "rest" && !req.headers.authorization && req.headers.apikey) req.headers.authorization = `Bearer ${req.headers.apikey}`;
  if (part === "realtime") return pass(req, res, TO.realtime, (rest[0] === "ready" ? "/" : `/${rest.join("/")}`) + q, LIVE_HOST);
  pass(req, res, TO[part], `/${rest.join("/")}${q}`);
});
server.on("upgrade", (req, sock, head) => {   // the live lines
  if (!req.url.startsWith("/realtime/v1/")) return sock.destroy();
  const to = net.connect(TO.realtime, "127.0.0.1", () => {
    const h = Object.entries({ ...req.headers, host: LIVE_HOST }).map(([k, val]) => `${k}: ${val}`).join("\r\n");
    to.write(`GET /socket/${req.url.slice("/realtime/v1/".length)} HTTP/1.1\r\n${h}\r\n\r\n`); if (head.length) to.write(head);
    to.pipe(sock); sock.pipe(to);
  });
  to.on("error", () => sock.destroy()); sock.on("error", () => to.destroy());
});
// 26 Dec 2026: Node closes a quiet connection after 5 seconds. A test that took the same connection up again in that very moment got "ECONNRESET"
// (2 and 3 of 50 stories on the owner's Mac, another one each time). The door now keeps a quiet connection for a minute, longer than any pause in a story.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 70_000;
server.listen(PORT, "0.0.0.0", () => console.log(`the door is open on ${PORT}`));
