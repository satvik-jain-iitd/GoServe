// The people and the phones of the city. Everything goes through the real server on this machine: real logins, real rules, real functions, real messages; only Google, the push services and
// Razorpay are played by the city's edge (city/gate.mjs). Names, numbers and places are made up.
import { execFileSync } from "node:child_process";
import { createECDH, createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

// 26 Dec 2026: a call from a test that dies on a connection the door had just closed is made once more. Only that one fault, at most twice; every other fault stands.
const plainFetch = globalThis.fetch;
globalThis.fetch = (async (...a: Parameters<typeof fetch>) => {
  for (let n = 0; ; n++) {
    try { return await plainFetch(...a); } catch (e) {
      const code = (e as { cause?: { code?: string } }).cause?.code;
      if (n >= 2 || (code !== "ECONNRESET" && code !== "EPIPE" && code !== "UND_ERR_SOCKET")) throw e;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
}) as typeof fetch;

export const KEYS = JSON.parse(readFileSync(`${process.env.CITY_RUN ?? "/tmp/goserve-city"}/keys.json`, "utf8")) as { anon: string; service: string };
export const DOOR = "http://localhost:54321";
const PG = "postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres";

/** Asks the database itself, past every rule: only a test may. */
export function db<T = Record<string, unknown>>(query: string): T[] {
  const out = execFileSync("psql", [PG, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", "set client_min_messages = warning", "-c", query.trim().toLowerCase().startsWith("select") ? `select coalesce(json_agg(x), '[]') from (${query}) x` : query], { encoding: "utf8", maxBuffer: 1 << 26 });
  try { return JSON.parse(out) as T[]; } catch { return []; }
}
const post = async (path: string, body: unknown, key = KEYS.service): Promise<any> => { const r = await fetch(`${DOOR}${path}`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return r.json().catch(() => null); };

export type Seen = { n: number; at: number; kind: string; to?: string; message?: any; [k: string]: unknown };
export const edge = {
  seen: async (from = 0): Promise<Seen[]> => (await fetch(`${DOOR}/edge/seen?from=${from}`)).json(),
  set: (c: Record<string, unknown>) => post("/edge/control", c),
  pay: (order: string) => post("/edge/pay", { order }),
};
/** The clock of the server moves one step (every 15 seconds in real life). */
export const STEP = "call tick_run()";
export const tick = () => { db("update job_runs set ran_at = clock_timestamp() where name = 'tick'"); return db(STEP); };   // in a test the clock never stood still, so the calm three minutes after a standstill do not begin
/** The order gets older: a test never sleeps. */
export const older = (order: string, minutes: number) => db(`update orders set created_at = created_at - interval '${minutes} minutes' where id = '${order}'`);

export const KITCHEN = "11111111-1111-1111-1111-111111111111", HOME = { latitude: 28.5494, longitude: 77.2001 }, FAR = { latitude: 28.556, longitude: 77.206 };
export function clean(): void {
  db("delete from notice_wishes"); db("delete from notice_choices");
  db("truncate lost_demand, stop_reasons, dish_day_counts, candidate_places, area_requests, special_days, dish_cook_cards, kitchen_cook_limits, decision_lines, consent_lines cascade");   // the AI part's own books
  db(`do $$ begin perform set_config('goserve.reset', 'on', true); truncate orders, notices, notice_devices, order_events, run_log, order_trace, otp_asks, otp_codes, admin_log, money_log cascade; delete from riders; delete from kitchen_staff; delete from admins; delete from auth.users; end $$`);
  db(`update kitchens set name = 'Hauz Khas Kitchen', open = true, active = true, opens_at = null, closes_at = null, lat = 28.5494, lng = 77.2001, radius_m = 5000, prep_minutes = 12, pin_codes = '{110016}', phone = '9876500099', synthetic = false, busy_until = null where id = '${KITCHEN}'`);
  db(`update menu_items set available = true, ran_out_at = null, category = coalesce(category, 'Mains'), description = 'Made fresh for you.' where kitchen_id = '${KITCHEN}'`);
  db(`delete from kitchen_day_photos`); db(`delete from job_runs`); db(`update settings set value = 'true' where name = 'otp_login_on'`); db(`update settings set value = 'false' where name in ('orders_paused', 'live_customers', 'drop_code_on', 'pickup_code_on')`); db(`update settings set value = '[]' where name = 'pay_online_ways'`);
  db(`update settings set value = '{"amount_paise": 2000}' where name = 'delivery_fee'`);
}

export type Person = { id: string; email: string; session: Record<string, unknown> };
export async function staff(name: string, as: "kitchen" | "rider" | "admin"): Promise<Person> {
  const email = `${name.toLowerCase()}@goserve.test`, password = randomBytes(12).toString("hex");
  const u = await post("/auth/v1/admin/users", { email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (as === "kitchen") db(`insert into kitchen_staff (kitchen_id, user_id) values ('${KITCHEN}', '${u.id}')`);
  if (as === "rider") db(`insert into riders (user_id, name, phone, online) values ('${u.id}', '${name}', '98765${String(Math.floor(Math.random() * 1e5)).padStart(5, "0")}', false)`);
  if (as === "admin") db(`insert into admins (user_id) values ('${u.id}')`);
  return { id: u.id, email, session: await post("/auth/v1/token?grant_type=password", { email, password }, KEYS.anon) };
}

export type Phone = { app: string; page: Page; context: BrowserContext; id: string };
/** A phone with one of our apps open on it. Its line to the push service is the city's edge, which can read what is sent to it. */
export async function phone(browser: Browser, app: "customer" | "kitchen" | "rider" | "admin", o: { who?: Person; at?: { latitude: number; longitude: number }; alerts?: boolean; open?: boolean } = {}): Promise<Phone> {
  const context = await browser.newContext({ geolocation: o.at ?? HOME, permissions: ["geolocation"], viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: "en-IN", timezoneId: "Asia/Kolkata" });
  const id = randomUUID(), me = createECDH("prime256v1"); me.generateKeys();
  const keys = { p256dh: me.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
  await post("/edge/phone", { id, priv: me.getPrivateKey().toString("base64url"), auth: keys.auth });
  await context.addInitScript(({ address, keys, on }) => {
    let answer = on ? "granted" : "default", sub: object | null = null;
    Object.defineProperty(Notification, "permission", { get: () => answer, configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = async () => (answer = "granted");
    const make = () => (sub = { endpoint: address, options: {}, unsubscribe: async () => { sub = null; return true; }, toJSON: () => ({ endpoint: address, keys }) });
    Object.defineProperty(ServiceWorkerRegistration.prototype, "pushManager", { get: () => ({ getSubscription: async () => sub, subscribe: async () => sub ?? make() }), configurable: true });
  }, { address: `http://127.0.0.1:54321/edge/push/${id}`, keys, on: o.alerts ?? true });
  if (o.who) await context.addInitScript((s) => { if (!localStorage.getItem("sb-localhost-auth-token")) localStorage.setItem("sb-localhost-auth-token", JSON.stringify(s)); }, o.who.session);
  await context.route((u) => !["localhost", "127.0.0.1"].includes(u.hostname), (r) => r.abort());   // nothing leaves this machine
  const page = await context.newPage();
  if (o.open !== false) await page.goto(`/${app}/`);
  return { app, page, context, id };
}
let shot = 0;
/** For the owner's report (scripts/suite.sh): what stands on each phone at this moment. Without the report nothing is kept. */
export async function picture(step: string, phones: Phone[]): Promise<void> {
  const to = process.env.SUITE_OUT; if (!to) return;
  mkdirSync(`${to}/pictures`, { recursive: true });
  for (const p of phones) await p.page.screenshot({ path: `${to}/pictures/${String(++shot).padStart(2, "0")}--${step.replaceAll(" ", "-")}--${p.app[0].toUpperCase()}${p.app.slice(1)}.jpg`, type: "jpeg", quality: 55, scale: "css", animations: "disabled" });
}
/** What was told to this phone, in order. */
export const told = async (p: Phone): Promise<any[]> => (await edge.seen()).filter((s) => s.kind === "push" && s.to === p.id).map((s) => s.message);
export const until = async <T>(what: () => T | Promise<T>, ok: (v: T) => boolean, why: string, ms = 20_000): Promise<T> => { let v!: T; await expect.poll(async () => ok((v = await what())), { message: why, timeout: ms }).toBe(true); return v; };

/** A new customer signs in on his phone, turns on alerts and lets it find him; the menu stands. */
export async function customer(browser: Browser, number = "9876500009", at = HOME, far = false): Promise<Phone> {
  const c = await phone(browser, "customer", { alerts: false, at }), p = c.page;
  await p.getByRole("button", { name: "Continue with mobile" }).click();
  await p.getByRole("textbox", { name: "Mobile" }).fill(number);
  await p.getByRole("button", { name: "Send code" }).click();
  await p.getByRole("textbox", { name: "Digit 1" }).pressSequentially("123456");
  await p.getByRole("button", { name: "Turn on alerts" }).click();
  await p.getByRole("button", { name: "Use my current location" }).click();
  await expect(p.getByRole("heading", { name: far ? "We don't reach here yet" : /Dal Makhani/ })).toBeVisible();
  return c;
}
/** On the bill: his place is confirmed on the map and his door is written down. */
export async function atHisDoor(c: Phone): Promise<void> {
  const p = c.page;
  await p.getByRole("button", { name: /Confirm on the map/ }).click();
  await p.getByRole("button", { name: "Confirm & proceed" }).click();
  await p.getByRole("textbox", { name: /House/ }).fill("Flat 4");
  await p.getByRole("textbox", { name: /Landmark/ }).fill("Blue gate");
  await p.getByRole("button", { name: "Save address" }).click();
}
/** He orders what is named, to his door, to pay there. Answers the order's id. */
export async function orders(c: Phone, dishes: string[], o: { note?: string; first?: boolean } = {}): Promise<string> {
  const p = c.page;
  for (const d of dishes) await p.getByRole("button", { name: `Add ${d}` }).click();
  await p.getByRole("button", { name: /View bill/ }).click();
  if (o.note) { await p.getByRole("button", { name: /note/i }).first().click(); await p.getByRole("textbox", { name: /Note for the kitchen/ }).fill(o.note); }
  if (o.first !== false) await atHisDoor(c);
  await p.getByRole("button", { name: /Place order/ }).click();
  await expect(p.getByRole("heading", { name: "Order placed" })).toBeVisible();
  return db<{ id: string }>("select id from orders order by created_at desc limit 1")[0].id;
}
export const statusOf = (id: string): string => db<{ status: string }>(`select status from orders where id = '${id}'`)[0]?.status;
/** What the customer's own order page says now. */
export const sees = (c: Phone, step: RegExp) => expect(c.page.getByRole("region", { name: "Order" })).toContainText(step);
/** One tap on a button of an alert, with the app closed: what the phone's own worker sends. */
export const tap = (message: { send: number; receipt: string }, act: string) => post("/rest/v1/rpc/notice_act_v1", { p_send: message.send, p_receipt: message.receipt, p_do: act }, KEYS.anon);
/** A call to the server as this person, through the same door and the same rules as his app. */
export const ask = async (who: Person, name: string, args: object = {}): Promise<any> => {
  const r = await fetch(`${DOOR}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: KEYS.anon, authorization: `Bearer ${(who.session as { access_token: string }).access_token}`, "content-type": "application/json" }, body: JSON.stringify(args) });
  return r.json().catch(() => null);
};
/** A customer who only calls the server, for the tests with many people: signed in with a password, as good a login as a code. */
export async function guest(name: string): Promise<Person> {
  const email = `${name.toLowerCase()}@goserve.test`, password = randomBytes(12).toString("hex");
  const u = await post("/auth/v1/admin/users", { email, password, email_confirm: true, user_metadata: { full_name: name } });
  return { id: u.id, email, session: await post("/auth/v1/token?grant_type=password", { email, password }, KEYS.anon) };
}
/** A call to one of our functions as this person. */
export const fn = async (who: Person, path: string, body: object): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${DOOR}/functions/v1/${path}`, { method: "POST", headers: { apikey: KEYS.anon, authorization: `Bearer ${(who.session as { access_token: string }).access_token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
/** He orders without a page: the bill first, then the order, as the page does. */
export async function placeByCall(who: Person, dish: string, o: { method?: "cod" | "online"; key?: string } = {}): Promise<{ status: number; body: any }> {
  const id = db<{ id: string }>(`select id from menu_items where kitchen_id = '${KITCHEN}' and name = '${dish}'`)[0].id;
  const ask = { kitchen_id: KITCHEN, lines: [{ menu_item_id: id, qty: 1, option_ids: [] }], address: { pin_code: "110016", text: "Flat 4, Test Lane, Hauz Khas", lat: HOME.latitude, lng: HOME.longitude }, no_coupon: true };
  const bill = await fn(who, "quote", ask);
  return await fn(who, "orders", { ...ask, method: o.method ?? "cod", app: { platform: "android", version: "city" }, idempotency_key: o.key ?? randomUUID(), expected_to_pay_paise: bill.body.to_pay_paise });
}
/** The payment company's message to us, signed as theirs are. A wrong secret plays a stranger. */
export async function hook(event: string, entity: object, secret = "city-hook-secret"): Promise<{ status: number; body: any }> {
  const raw = JSON.stringify({ event, payload: { [event.startsWith("refund") ? "refund" : "payment"]: { entity } } });
  const r = await fetch(`${DOOR}/functions/v1/payments/webhook`, { method: "POST", headers: { apikey: KEYS.anon, "content-type": "application/json", "x-razorpay-signature": createHmac("sha256", secret).update(raw).digest("hex") }, body: raw });
  return { status: r.status, body: await r.json().catch(() => null) };
}
/** The rider begins his day by hand: Go online, his yes to the page about his place (CR-0185), and the server knows him as online. */
export async function goesOnline(r: Phone, first = true): Promise<void> {
  await r.page.getByRole("button", { name: "Go online" }).click();
  if (first) await r.page.getByRole("dialog", { name: "Your location" }).getByRole("button", { name: "I agree" }).click();   // his phone is asked for its place only after this
  await expect(r.page.getByRole("button", { name: "Go offline" })).toBeVisible();
  await until(() => db<{ online: boolean }>("select online from riders")[0].online, (v) => v === true, "the rider is online");
}
/** An installed app on this person's phone, for alerts; what was sent to it. */
export const app = (who: Person, name: string) => db(`insert into notice_devices (person, app, kind, address) values ('${who.id}', '${name}', 'android', 'city-${name}-${who.id}')`);
export const heard = async (who: Person, name: string): Promise<any[]> => (await edge.seen()).filter((s) => s.kind === "fcm" && s.to === `city-${name}-${who.id}`).map((s) => s.message);
/** What must hold after every story, whatever happened in it. */
export async function fair(): Promise<void> {
  tick();
  const seen = (await edge.seen()).filter((s) => s.kind === "push" && s.message);
  const loud = new Map<string, number>();
  for (const s of seen) if (s.message.level === "sound" && !["delivery", "kitchen_silent"].includes(s.message.kind)) { const k = `${s.to} ${s.message.tag} ${s.message.kind} ${s.message.step}`; loud.set(k, (loud.get(k) ?? 0) + 1); }
  expect([...loud].filter(([, n]) => n > 1), "a thing was said twice with a sound").toEqual([]);
  expect(db(`select n.kind, n.app from notices n join orders o on o.id = n.order_id where n.closed_at is null and o.status in ('delivered', 'cancelled') and n.level = 'ring'`), "something still rings for an order that is over").toEqual([]);
  expect(db(`select workflow, status, error from run_log where status >= 500`), "a function of ours broke").toEqual([]);
  expect(db(`select name, last_error from job_runs where last_error_at > now() - interval '10 minutes'`), "a part of the clock failed").toEqual([]);
  expect(seen.filter((s) => /\b[6-9][0-9]{9}\b|Flat \d/.test(JSON.stringify(s.message))).map((s) => s.message.title), "a number or an address stands on a locked phone").toEqual([]);
}
