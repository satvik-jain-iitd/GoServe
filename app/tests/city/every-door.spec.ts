// Every function of ours asked once through the real door, with the real database behind it. A wrong name or argument between the two used to turn no test red (QA, 24 Dec 2026): the functions' own tests replace the database by hand-made answers.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ask, clean, db, DOOR, edge, fair, fn, guest, KEYS, KITCHEN, placeByCall, staff, statusOf, type Person } from "./world";

type Answer = { status: number; body: any };
const asked = new Set<string>();
/** One question to one address. The address as the contract writes it is noted, so none can be forgotten. */
async function door(who: Person | null, method: string, path: string, body?: object, as = `/${path.split("?")[0]}`): Promise<Answer> {
  asked.add(as);
  const token = who ? (who.session as { access_token: string }).access_token : KEYS.anon;
  const r = await fetch(`${DOOR}/functions/v1/${path}`, { method, headers: { apikey: KEYS.anon, authorization: `Bearer ${token}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const ok = (a: Answer, what: string) => expect([200, 201], `${what}: ${a.status} ${JSON.stringify(a.body)}`).toContain(a.status);

test("every address in the contract answers a person with a real answer", async () => {
  clean(); await edge.set({ reset: true }); db("update settings set value = '[\"card\", \"upi\"]' where name = 'pay_online_ways'");
  const me = await guest("Asha"), cook = await staff("Sunita", "kitchen"), rider = await staff("Rahul", "rider"), owner = await staff("Satvik", "admin");
  const dish = db<{ id: string }>(`select id from menu_items where kitchen_id = '${KITCHEN}' and name = 'Dal Makhani'`)[0].id;

  // Looking around, not signed in.
  ok(await door(null, "GET", `menu?kitchen=${KITCHEN}`), "the menu");
  const near = await door(me, "GET", "serviceability?lat=28.5494&lng=77.2001&pin=110016"); ok(near, "do you come here"); expect(near.body.serviceable).toBe(true);
  const place = await door(me, "GET", "geocode?lat=28.5494&lng=77.2001"); ok(place, "where am I"); expect(JSON.stringify(place.body)).toContain("110016");
  ok(await door(me, "GET", "place-search?q=green+park"), "search a place");
  ok(await door(null, "GET", "help"), "help");
  ok(await door(me, "GET", "coupons"), "coupons");
  asked.add("/health"); expect([200, 503]).toContain((await door(null, "GET", "health")).status);

  // Signing in with a code, as a new guest does.
  const anon = await (await fetch(`${DOOR}/auth/v1/signup`, { method: "POST", headers: { apikey: KEYS.anon, "content-type": "application/json" }, body: "{}" })).json() as { access_token: string; user: { id: string } };
  const newcomer: Person = { id: anon.user.id, email: "", session: anon };
  ok(await door(newcomer, "POST", "otp/send", { phone: "9876500011" }), "send a code");
  const wrong = await door(newcomer, "POST", "otp/verify", { phone: "9876500011", code: "000000" }); expect([wrong.status, wrong.body.error]).toEqual([expect.any(Number), "wrong_code"]);
  ok(await door(newcomer, "POST", "otp/verify", { phone: "9876500011", code: "123456" }), "the right code");
  expect([200, 400, 401, 403, 409, 422]).toContain((await door(newcomer, "POST", "otp/claim", {})).status);

  // The person.
  ok(await door(me, "PATCH", "me", { name: "Asha Verma" }), "my name");
  const mine = await door(me, "GET", "me"); ok(mine, "who am I"); expect(JSON.stringify(mine.body)).toContain("Asha Verma");

  // An order in cash through every step, and its stars.
  ok(await door(me, "POST", "quote", { kitchen_id: KITCHEN, lines: [{ menu_item_id: dish, qty: 1, option_ids: [] }], address: { pin_code: "110016" }, no_coupon: true }), "the bill");
  const o = await placeByCall(me, "Dal Makhani"); ok(o, "order"); asked.add("/orders"); const id = o.body.order.id as string;
  db(`update riders set online = true, lat = 28.5494, lng = 77.2001, located_at = now()`);
  for (const action of ["accept", "prepare", "ready"]) ok(await door(cook, "POST", "order-actions", { order_id: id, action }), action);
  expect(await ask(rider, "rider_ok_v1", { p_order: id })).toMatchObject({ ok: true });
  for (const [action, more] of [["pickup", {}], ["arriving", {}], ["deliver", { method: "cash" }]] as const) ok(await door(rider, "POST", "order-actions", { order_id: id, action, ...more }), action);
  expect(statusOf(id)).toBe("delivered");
  ok(await door(me, "POST", `orders/${id}/rating`, { food_score: 5, rider_score: 4, comment: "Good" }, "/orders/{id}/rating"), "stars");
  expect(db("select food_score, rider_score from order_ratings")).toEqual([{ food_score: 5, rider_score: 4 }]);
  expect((await door(me, "POST", `orders/${id}/rating`, { food_score: 1 }, "/orders/{id}/rating")).body.error).toBe("already_rated");

  // An order online: begun, asked about, changed to cash. (The rest of the money stands in money-online.spec.ts.)
  const p = await placeByCall(me, "Aloo Paratha", { method: "online" }); ok(p, "order online"); const pid = p.body.order.id as string;
  ok(await door(me, "POST", "payments/create", { order_id: pid }), "pay");
  ok(await door(me, "POST", "payments/check", { order_id: pid }), "is it paid");
  ok(await door(me, "POST", "payments/switch-to-cash", { order_id: pid }), "cash after all");
  expect((await door(null, "POST", "payments/webhook", { event: "payment.captured" })).status).toBe(400);
  expect((await door(null, "POST", "payments/tend", {})).status).toBe(401);
  ok(await door(me, "POST", "order-actions", { order_id: pid, action: "cancel", reason: "Changed my mind" }), "cancel");

  // The team: the owner brings a cook in and takes him out again.
  const newCook = await guest("Meena");
  ok(await door(cook, "GET", "staff/mine"), "where do I work");
  ok(await door(owner, "GET", "staff/ready"), "which services are set up"); expect((await door(null, "GET", "staff/ready")).status).toBe(401);
  expect((await door(owner, "POST", "staff", { kitchen_id: KITCHEN, user_id: newCook.id, role: "staff" })).body.error).toBe("staff_needs_google");   // a password is not enough for the team
  db(`update auth.users set encrypted_password = null, raw_app_meta_data = '{"provider": "google", "providers": ["google"]}' where id = '${newCook.id}'; delete from auth.identities where user_id = '${newCook.id}'; insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at) values ('g-${newCook.id}', '${newCook.id}', '{"sub": "g", "email": "${newCook.email}", "email_verified": true}', 'google', now(), now())`);
  expect((await door(cook, "POST", "staff", { kitchen_id: KITCHEN, user_id: newCook.id, role: "staff" })).status).toBe(403);
  ok(await door(owner, "POST", "staff", { kitchen_id: KITCHEN, user_id: newCook.id, role: "staff" }), "a new cook");
  ok(await door(newCook, "GET", "staff/mine"), "she works here now");
  ok(await door(owner, "DELETE", "staff", { kitchen_id: KITCHEN, user_id: newCook.id }), "she left");

  // Alerts: only our own server may send.
  for (const path of ["push/notify", "push/send"]) expect([401, 403], path).toContain((await door(null, "POST", path, {})).status);
  for (const path of ["push/register", "push/web"]) expect((await door(me, "POST", path, {})).status, path).toBeLessThan(500);

  // The account is deleted: the person is gone from everything, the bill stays.
  ok(await door(me, "DELETE", "me"), "delete my account");
  expect(db(`select 1 as x from customers where user_id = '${me.id}' and (name is not null or phone is not null)`)).toEqual([]);

  const contract = [...readFileSync(new URL("../../../api/openapi.yaml", import.meta.url), "utf8").matchAll(/^  (\/[\w/{}-]+):$/gm)].map((m) => m[1]);
  expect(contract.filter((c) => !asked.has(c)), "an address of the contract that this test does not ask").toEqual([]);
  await fair();
});
