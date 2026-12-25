// Shared by the kitchen, rider and tracker specs (stories #49 and #50). Supabase REST, the live socket and the n8n webhook are answered by the test.
// The live socket speaks the Phoenix protocol version 2 (arrays), as supabase-js 2.x does.
import { askQuote, DEFAULT_RULES, nothingToPay, quote as quoteOf, type Ask as Asked } from "../../../supabase/functions/quote/quote.ts";
import AxeBuilder from "@axe-core/playwright";
import { type BrowserContext, type Page } from "@playwright/test";

export const SESSION = "7e57ab1e-0000-4000-8000-0000000000a1";
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range" };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const JWT = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: SESSION, role: "authenticated", is_anonymous: true, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
export const ID = "0f0f0f0f-1111-4222-8333-444444444444";
export const order = (status: string, updated = "2020-01-01T10:00:00Z", created = "2020-01-01T10:00:00Z") => ({
  id: ID, session_id: SESSION, kitchen_id: "k-1", client_order_key: "k1", status, address: "Flat 4, Green Park",
  items: [{ menu_item_id: "d1", name: "Butter Chicken", qty: 2, price_paise: 32000 }], total_paise: 64000, created_at: created, updated_at: updated, ...(status === "delivered" ? { paid_by: "cash" } : {}),   // the server writes down how it was paid the moment it is given
});

export const decisionOf = (over: object = {}) => ({
  use_case: "D1", rule_pick: "r2", chosen_pick: "r2", chosen_by: "rule", jev_status: "ok", jev: { pick: "r2", confidence: 0.81, agrees: true, ms: 310 }, ...over,
});

type Calls = { place: { headers: Record<string, string>; body: any }[]; riderWrites: { method: string; body: any }[]; customerWrites: { method: string; body: any }[]; menuReads: string[]; menuWrites: { method: string; url: string; body: any }[]; uploads: string[]; uploadMeta: { headers: Record<string, string>; body: Buffer | null }[]; kitchenWrites: { method: string; url: string; body: any }[]; signups: number; status: any[]; decide: any[]; health: any[]; feedback: any[]; confirm: any[]; rpc: { name: string; body: any }[]; orderReads: string[]; staffReads: string[]; riderReads: string[]; sim: { headers: Record<string, string>; body: any }[]; geocode: string[]; places: string[]; serve: string[]; recentWrites: { method: string; body: any; url: string }[]; addressWrites: { method: string; body: any }[]; engine: { headers: Record<string, string>; body: any }[] };
// `pin` is the pin code this device already knows (story B2); pass null for a first visit. The test kitchen k-1 serves 110016.
// The shared kitchen has no hours, so the switch alone decides and a run at any hour meets an open kitchen (story 2013: 00:00 to 23:59 closed it for the last minute of the India day; story #321: hours are obeyed). Specs that test the hours set their own clock and hours.
// Story 829: the customer app shows a login wall to a signed-out customer, so a customer on the menu is signed in. `guest: true` is the signed-out one (the wall specs).
type PlacesAnswer = { status: number; body: object; delayMs?: number };
export const PLACE_WORDS = "Flat 4, Green Park";
export const placeAt = (pin: string, address = PLACE_WORDS) => ({ address, pin, lat: 28.59, lng: 77.26, house: "", landmark: "", confirmed: true, id: null });   // story 1532: the stored place (app/src/lib/place.ts)
// Story 2013: the shared kitchen has no hours. A case that shows the hours ("Open till 11:59 pm", "Till 23:59") sets them itself,
// with the page clock inside them: 12:00 India on a past day, so the test session is still valid.
export const NOON_INDIA = new Date("2026-10-24T06:30:00Z");
export async function shownHours(page: Page, kitchen: object) {
  await page.clock.install({ time: NOON_INDIA });
  Object.assign(kitchen, { opens_at: "00:00:00", closes_at: "23:59:00" });
}
export async function setup(context: BrowserContext, page: Page, initial: object[] = [], { pin = "110016" as string | null, guest = false, quote = true, intro = false, alerts = false } = {}) {
  // Design review card CR-0003: the welcome's intro plays on the first open of a phone and holds the buttons back for about 5 s. A spec gets a phone that
  // has seen it, unless it asks for the intro (intro: true).
  // CR-0080: the opening plays on every open. A spec that is not about it does what a person in a hurry does: one tap, which goes straight on.
  if (!intro) await context.addInitScript(() => {
    try { window.localStorage.setItem("gs_intro_seen", "1"); } catch { /* blocked */ }
    const tap = () => { const o = document.querySelector(".ui-open:not([data-tapped])"); if (o) { o.setAttribute("data-tapped", ""); o.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); o.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); } };
    new MutationObserver(tap).observe(document, { childList: true, subtree: true });
  });
  // CR-0107: a phone with no answer about alerts is asked before anything else. A spec that is not about it gets a phone that has answered (alerts: true asks).
  if (!alerts) await context.addInitScript(() => { try { window.localStorage.setItem("gs_alerts_asked", "1"); } catch { /* blocked */ } });
  // Story 1532: the phone holds one place, with its point, confirmed on the map (what a picked address leaves). Only when nothing is there, so a reload keeps what the app wrote.
  if (pin) await context.addInitScript((p) => { try { if (!window.localStorage.getItem("gs-pin")) { window.localStorage.setItem("gs-pin", p.pin); window.localStorage.setItem("gs-place", JSON.stringify(p)); } } catch { /* blocked */ } }, placeAt(pin));
  const calls: Calls = { place: [], riderWrites: [], customerWrites: [], menuReads: [], menuWrites: [], uploads: [], uploadMeta: [], kitchenWrites: [], signups: 0, status: [], decide: [], health: [], feedback: [], confirm: [], rpc: [], orderReads: [], staffReads: [], riderReads: [], sim: [], geocode: [], places: [], serve: [], addressWrites: [], recentWrites: [], engine: [] };
  const none = { needs: [], orders: [], done: 0, kitchens_open: 1 }, zero = { cash_paise: 0, orders: 0, delivered: 0, live: 0, cancelled: 0, on_time: 0, timed: 0, door_min: null, food: null, riders: null, people: 0, before: 0, kitchens: [] };
  const answers: Record<string, unknown> = { admin_orders_v1: none, admin_order_v1: null, admin_numbers_v1: (b: { p_day: string }) => ({ day: b.p_day, ...zero }), admin_working_v1: { stopped_at: null, wrong: [], reach_s: 2, kitchens: [] }, admin_rider_v1: { today: 0, week: 0, said: null }, app_photos_get_v1: [] };   // the admin app of stage 7 on a quiet day
  const state = { answers, ready: { ok: true, sms: false, code: true, online: false } as object | null, riderSaid: { orders: 0, rider: null, loved: [], better: [], words: [] } as object, placeYes: true, refuseReply: { ok: true } as object, kitchenDown: false, declineReply: { ok: true } as object, cashReply: { ok: true } as object, dayPhoto: null as null | object, kitchenSaid: { orders: 0, food: null, better: [], loved: [], words: [] } as object, said: [] as object[], sayDown: false, complaint: null as null | number, choices: { learn: true, stars: true }, consents: [] as object[], ratings: {} as object, payWays: null as null | object, gift: 0, clockAt: null as null | number, oldDishes: [] as object[], oldDishesDown: false, kitchensDown: false, kitchensDelay: 0, areaRequest: { ok: true, offer_paise: 10000 } as { ok?: boolean; message?: string; offer_paise?: number }, events: [] as { order_id: string; event: string }[], arrivingAt: null as string | null, changeReply: { ok: true } as object, incentive: { on: false, amount_paise: 1000, log: [] } as { on: boolean; amount_paise: number; log: object[] }, incentiveFail: false, incentiveSets: [] as { p_on: boolean; p_amount_paise: number }[], eventsDown: false, pastDays: 7, pastDaysFail: false, supportPhone: null as null | string, pastDaysSets: [] as number[], phoneUser: false, clearAllowedDelayMs: 0, simDelayMs: 0, otpLogin: false as boolean | null | "down", emailLogin: false as boolean | null | "down", googleLogin: false as null | boolean, kitchenPage: null as object | null, welcomePhotos: [] as object[], otpReady: true as boolean | null, handover: { kitchen: false, customer: false }, pickupOn: false as boolean | "down", dropOn: false as boolean | "down", swapPct: 10, phoneSaved: { ok: true, id: 1 } as object, swapDelayMs: 0, feePaise: 2000, feeSets: [] as number[], feeFail: false, tracking: null as null | { rider_lat?: number | null; rider_lng?: number | null; updated_at: string; eta_lo_min?: number | null; eta_hi_min?: number | null; eta_late?: boolean; rider_at?: string | null; drop_lat?: number | null; drop_lng?: number | null }, pinPoint: { pin: "110016", lat: 28.59, lng: 77.26 } as null | { pin: string; lat: number; lng: number }, openAlert: { ok: true } as object, deleteReply: { ok: true } as object, feedbackReply: null as object | null, rpcError: null as null | { name: string; message: string; details?: string }, invites: [] as any[], inviteOnAdd: false, claimGrant: null as null | "kitchen" | "rider" | "admin" | "password", userEmail: null as null | string, avatar: null as null | string, geocode: null as null | { status: number; body: object }, places: null as null | PlacesAnswer | ((url: string) => PlacesAnswer), serve: null as null | { status: number; body: object }, addresses: [] as any[], recents: [] as any[], addressNear: 100, nearPin: "110016" as string | null, clearSlices: 1, clearCalls: 0, clearReply: null as null | object, removeReply: { ok: true } as object, doorMethods: ["cash", "upi_door"] as string[], doorFail: false, early: { on: false, amount_paise: 10000 } as { on: boolean; amount_paise: number }, earlyFail: false, earlySets: [] as { p_on: boolean; p_amount_paise: number }[], payAdmin: ["cash", "upi_door"] as string[], payFail: false, qrObject: null as string | null, qrFail: "" as string, qrSets: [] as string[], doorCalls: 0, doorDelayMs: 0, turnOnReply: { ok: true, changed: true } as object, turnOnStatus: 200, turnOnDelayMs: 0, offLog: [] as object[], confirmCfg: { confirm_after_ready_min: 3, confirm_after_place_min: 8 }, confirmDone: false, confirmAt: null as null | string, feedbackDown: false, rating: { food: null, rider: null, has_rider: true } as object, ratingDown: false, rateDown: false, orders: initial, reply: null as null | { status: number; body: unknown }, menuUp: true, kitchen: null as null | string, staffOther: null as null | string, otherRider: false, rider: { user_id: SESSION, name: "Rider", online: true, lat: null, lng: null } as null | { online: boolean; [k: string]: unknown }, customer: null as null | object, numbers: [] as object[], admin: false, people: [] as object[], kitchens: [{ id: "k-1", name: "Hauz Khas Kitchen", address: null, phone: null, pin_codes: ["110016"], open: true, active: true, opens_at: null, closes_at: null }] as object[], menu: [{ id: "d1", name: "Butter Chicken", price_paise: 32000, image_url: null, image_credit: null }] as object[], riderCard: null as null | { name: string; phone: string }, anonymous: guest, riders: null as null | object[], ridersFail: false, decisions: [] as object[], runs: [] as object[], runCount: 0, sim: { enabled: false, kitchens: 10, riders: 40, riders_online: 29, dishes: 137, kitchens_real: 6, riders_real: 2, clear_allowed: true, knobs: { reject_pct: 5, sold_out_pct: 3, delay_pct: 10, rider_drop_pct: 2 } as Record<string, number | boolean | undefined> }, engine: { engine: "rules", version: 1, by: "system", changed_at: "2026-10-25T04:00:00Z" }, engineReply: null as null | { status: number; body: unknown }, menuByKitchen: {} as Record<string, object[]> };
  const json = (route: any, status: number, body: unknown) => route.fulfill({ status, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(body) });
  // Epic #1953: the otp function keeps the gateway's JWT check (verify_jwt on), so a call with no "Bearer <token>" gets 401 before the function runs.
  // A page route runs before every spec's own context route, so each otp mock in the suite gets this check from here (dev answered 401 to /otp/ready, 6 Dec 2026).
  await page.route("https://test.supabase.co/functions/v1/otp/*", (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS" || /^Bearer \S+$/.test(req.headers()["authorization"] ?? "")) return route.fallback();
    return json(route, 401, { code: "UNAUTHORIZED_NO_AUTH_HEADER", message: "Missing authorization header" });
  });
  await context.route("https://test.supabase.co/**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (req.url().includes("/functions/v1/staff/ready")) return state.ready ? json(route, 200, state.ready) : json(route, 502, { ok: false });   // CR-0153
    if (req.url().includes("/functions/v1/otp/ready")) return state.otpReady === null ? json(route, 502, { ok: false }) : json(route, 200, { ok: true, ready: state.otpReady });   // story #1959
    if (req.url().includes("/auth/v1/signup") || req.url().includes("grant_type=refresh_token")) {   // a refresh gives the same user as the server knows him now
      if (req.url().includes("/signup")) calls.signups++;
      return json(route, 200, { access_token: JWT, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r",
        user: { id: SESSION, aud: "authenticated", role: "authenticated", is_anonymous: state.anonymous, app_metadata: {}, email: state.userEmail ?? undefined, user_metadata: state.anonymous || state.phoneUser ? {} : { full_name: "Amit Kumar" }, created_at: new Date().toISOString() } });
    }
    if (req.url().includes("/rest/v1/rpc/")) {
      const name = req.url().split("/rest/v1/rpc/")[1].split("?")[0];
      calls.rpc.push({ name, body: JSON.parse(req.postData() ?? "{}") });
      if (name in state.answers) { const a = state.answers[name]; return a === "down" ? json(route, 500, { message: "down" }) : json(route, 200, typeof a === "function" ? (a as (b: unknown) => unknown)(JSON.parse(req.postData() ?? "{}")) : a); }   // stage 7: what the server says to one function, as a value or worked out from the call
      if (state.rpcError && state.rpcError.name === name) return json(route, 400, { message: state.rpcError.message, details: state.rpcError.details });   // #466: one database function refuses with this code
      if (name === "feedback_save_v2" || name === "feedback_save_v3") {   // story 1751 (v3: story 2004): the report is saved by the database function; when feedbackDown is set the phone cannot reach the server
        if (state.feedbackDown) return route.abort("internetdisconnected");
        calls.feedback.push({ headers: req.headers(), body: JSON.parse(req.postData() ?? "{}") });
        return json(route, 200, state.feedbackReply ?? { ok: true, id: "f1" });
      }
      if (name === "decide_rider_rules_v2") {   // story #1068: the database decides; the answer is 200 with ok true or a refusal
        const b = JSON.parse(req.postData() ?? "{}");
        calls.decide.push({ action: "decide", session_id: b.p_session, order_id: b.p_order, riders: b.p_riders });
        const r = state.reply ?? { status: 200, body: { ok: true, decision: decisionOf() } };
        if (r.status === 200) state.decisions = [{ id: 1, order_id: b.p_order, session_id: SESSION, created_at: new Date().toISOString(), decision: decisionOf() }];
        return json(route, 200, r.body);
      }
      if (name === "swap_discount_get_v2") {
        const pct = state.swapPct;   // the server reads the row when the call arrives, so a slow answer can carry the value from before a Save
        if (state.swapDelayMs) await new Promise((r) => setTimeout(r, state.swapDelayMs));   // a slow load
        return json(route, 200, { pct, updated_by: "owner@goserve.test", updated_at: "2026-10-29T14:10:00Z" });   // #619 layer d, board A9
      }
      if (name === "app_status_v1") {   // 24 Dec 2026: the ways to sign in, one answer; "down" on any of them: the server did not answer
        if ([state.otpLogin, state.emailLogin, state.googleLogin].includes("down" as never)) return json(route, 500, { message: "down" });
        return json(route, 200, { ok: true, at: 0, level: 1, login: { otp: state.otpLogin === true, email: state.emailLogin === true, google: state.googleLogin === true }, pay_online: false, paused: false, too_old: false });
      }
      if (name === "device_save_v1") return json(route, 200, state.phoneSaved);   // CR-0175: this phone, for this app
      if (name === "device_forget_v1") return json(route, 200, { ok: true, left: 0 });
      if (name === "support_phone_get_v2") return json(route, 200, { phone: "9000000000", updated_by: "owner@goserve.test", updated_at: "2026-11-19T03:40:00Z" });   // #1659 layer 2
      if (name === "support_phone") return json(route, 200, state.supportPhone);   // story 1718: the rider reads the number; null when none is set
      if (name === "support_phone_set_v2") return json(route, 200, { ok: true });
      if (name === "otp_login_get_v2") return json(route, 200, { on: state.otpLogin === true, updated_by: "owner@goserve.test", updated_at: "2026-11-03T10:00:00Z" });   // story 829: the phone code switch
      if (name === "otp_login_set_v2") { state.otpLogin = JSON.parse(req.postData() ?? "{}").p_on === true; return json(route, 200, { ok: true }); }
      if (name === "kitchen_state_set_v1") {   // CR-0111: Open, Busy or Closed
        if (state.kitchenDown) return json(route, 500, { message: "down" });
        const b = JSON.parse(req.postData() ?? "{}"), k = (state.kitchens as any[]).find((x) => x.id === b.p_kitchen);
        Object.assign(k ?? {}, { open: b.p_state !== "closed", busy_until: b.p_state === "busy" ? new Date((state.clockAt ?? Date.now()) + 3_600_000).toISOString() : null });
        return json(route, 200, { ok: true, open: k?.open, busy_until: k?.busy_until });
      }
      if (name === "kitchen_decline_v1") return state.kitchenDown ? json(route, 500, { message: "down" }) : json(route, 200, state.declineReply);   // CR-0108
      if (name === "rider_said_v1") return json(route, 200, state.riderSaid);   // CR-0123
      if (name === "rider_place_yes_v1") return json(route, 200, state.placeYes);   // CR-0185
      if (name === "rider_refused_v2") return state.kitchenDown ? json(route, 500, { message: "down" }) : json(route, 200, state.refuseReply);   // CR-0120
      if (name === "kitchen_said_v1") return json(route, 200, state.kitchenSaid);   // CR-0114
      if (name === "kitchen_photo_today_v1") return json(route, 200, state.dayPhoto);   // CR-0111
      if (name === "kitchen_photo_add_v1") return state.kitchenDown ? json(route, 500, { message: "down" }) : json(route, 200, { ok: true });
      if (name === "kitchen_handover_v2") return json(route, 200, state.cashReply);   // CR-0112
      if (name === "kitchen_page_v1") return json(route, 200, state.kitchenPage);   // CR-0053, 0074, 0187: the photos, the most ordered dish and who cooks
      if (name === "welcome_photos_v1") return json(route, 200, state.welcomePhotos);   // CR-0051
      if (name === "google_login_get_v2") return json(route, 200, { on: state.googleLogin === true, updated_by: "owner@goserve.test", updated_at: "2026-12-25T10:00:00Z" });   // CR-0052: the Google switch
      if (name === "google_login_set_v2") { state.googleLogin = JSON.parse(req.postData() ?? "{}").p_on === true; return json(route, 200, { ok: true }); }
      if (name === "email_login_get_v2") return json(route, 200, { on: state.emailLogin === true, updated_by: "owner@goserve.test", updated_at: "2026-12-06T10:00:00Z" });   // story #1961: the email switch
      if (name === "email_login_set_v2") { state.emailLogin = JSON.parse(req.postData() ?? "{}").p_on === true; return json(route, 200, { ok: true }); }
      if (name === "pickup_code_on") return state.pickupOn === "down" ? json(route, 500, { message: "down" }) : json(route, 200, state.pickupOn);   // story 1666: the kitchen handoff code switch, as the apps read it
      if (name === "drop_code_on") return state.dropOn === "down" ? json(route, 500, { message: "down" }) : json(route, 200, state.dropOn);   // story 1669: the customer handoff code switch
      if (name === "handover_switch_get_v1") return json(route, 200, { kitchen: { on: state.handover.kitchen, updated_by: "owner@goserve.test", updated_at: "2026-11-24T04:00:00Z" }, customer: { on: state.handover.customer, updated_by: "owner@goserve.test", updated_at: "2026-11-24T04:00:00Z" } });   // story 1672: the two hand-over code switches
      if (name === "handover_switch_set_v1") { const b = JSON.parse(req.postData() ?? "{}"); if (b.p_which === "kitchen" || b.p_which === "customer") state.handover[b.p_which as "kitchen" | "customer"] = b.p_on === true; return json(route, 200, { ok: true }); }
      if (name === "delivery_fee_get_v1") return state.feeFail ? json(route, 500, { code: "XX000", message: "boom" }) : json(route, 200, { amount_paise: state.feePaise, updated_by: "owner@goserve.test", updated_at: "2026-11-21T06:20:00Z" });   // story 1756
      if (name === "delivery_fee_set_v1") {
        if (state.feeFail) return json(route, 500, { code: "XX000", message: "boom" });
        const p = JSON.parse(req.postData() ?? "{}").p_amount_paise;
        state.feeSets.push(p);
        if (!Number.isInteger(p) || p < 0 || p > 20000 || p % 100 !== 0) return json(route, 200, { ok: false, error: "invalid_amount", message: "Type 0 to 200 rupees." });
        const changed = p !== state.feePaise;
        state.feePaise = p;
        return json(route, 200, { ok: true, changed });
      }
      if (name === "swap_discount_set_v2") {
        const p = JSON.parse(req.postData() ?? "{}").p_pct;
        if (!Number.isInteger(p) || p < 0 || p > 50) return json(route, 200, { ok: false, error: "invalid_percent", message: "Pick a whole number from 0 to 50." });
        state.swapPct = p;
        return json(route, 200, { ok: true });
      }
      if (name === "rider_past_days") return state.pastDaysFail ? json(route, 500, { code: "XX000", message: "boom" }) : json(route, 200, { days: state.pastDays });   // story 1442: the admin's number, read by the rider
      if (name === "rider_past_days_get_v2") return json(route, 200, { days: state.pastDays, updated_by: "owner@goserve.test", updated_at: "2026-11-14T00:30:00Z" });
      if (name === "rider_past_days_set_v2") { const b = route.request().postDataJSON(); state.pastDaysSets.push(b.p_days); state.pastDays = b.p_days; return json(route, 200, { ok: true }); }
      if (name === "rider_incentive_rates") return json(route, 200, state.incentive);   // stories 1443 and 1438: the switch now and its recent changes
      if (name === "rider_incentive_get_v2") return json(route, 200, { on: state.incentive.on, amount_paise: state.incentive.amount_paise, updated_by: "owner@goserve.test", updated_at: "2026-11-13T09:30:00Z" });
      if (name === "rider_incentive_set_v2") {
        if (state.incentiveFail) return json(route, 500, { code: "XX000", message: "boom" });
        const b = JSON.parse(req.postData() ?? "{}");
        state.incentiveSets.push(b); state.incentive = { ...state.incentive, on: b.p_on, amount_paise: b.p_amount_paise };
        return json(route, 200, { ok: true, changed: true });
      }
      if (name === "rider_change_paid") return json(route, 200, state.changeReply);   // story 1448: the rider puts a wrong cash or UPI tap right
      if (name === "rider_arriving_at") return json(route, 200, state.arrivingAt ?? null);   // story 1182: when Arriving was sent for the rider's order (null: not yet)
      if (name === "delete_my_account") return json(route, 200, state.deleteReply);   // #771: the You screen deletes the account
      if (name === "kitchen_remove_v2") { const r = state.removeReply as { ok?: boolean }; if (r.ok) state.kitchens = (state.kitchens as any[]).map((k) => k.id === JSON.parse(req.postData() ?? "{}").p_kitchen ? { ...k, active: false, open: false } : k); return json(route, 200, r); }   // #900: a removed kitchen is switched off, not deleted
      if (name === "early_friend_get_v2") return json(route, 200, { ...state.early, updated_by: "owner@goserve.test", updated_at: "2026-11-10T10:00:00Z" });   // story #1329, board A11
      if (name === "early_friend_set_v2") {
        if (state.earlyFail) return json(route, 500, { code: "XX000", message: "boom" });
        const b = JSON.parse(req.postData() ?? "{}");
        if (!Number.isInteger(b.p_amount_paise) || b.p_amount_paise < 1000 || b.p_amount_paise > 50000) return json(route, 200, { ok: false, error: "invalid_amount", message: "Pick an amount from Rs 10 to Rs 500." });
        state.earlySets.push(b); state.early = { on: b.p_on, amount_paise: b.p_amount_paise };
        return json(route, 200, { ok: true, changed: true });
      }
      if (name === "payment_methods_get_v2") return state.payFail ? json(route, 500, { code: "XX000", message: "boom" }) : json(route, 200, { methods: state.payAdmin, updated_by: "owner@goserve.test", updated_at: "2026-11-10T09:30:00Z" });   // story #1263, board A10
      if (name === "payment_methods_set_v2") {
        if (state.payFail) return json(route, 500, { code: "XX000", message: "boom" });
        const b = JSON.parse(req.postData() ?? "{}");
        const next = b.p_on ? [...new Set([...state.payAdmin, b.p_method])] : state.payAdmin.filter((m) => m !== b.p_method);
        if (next.length === 0) return json(route, 200, { ok: false, error: "last_method", message: "One way to pay must stay on." });
        if (!next.includes("cash") && !state.qrObject) return json(route, 200, { ok: false, error: "qr_missing", message: "Upload the UPI QR first." });
        state.payAdmin = next; state.doorMethods = next;
        return json(route, 200, { ok: true, changed: true, methods: next });
      }
      if (name === "upi_qr_get_v2") return json(route, 200, { object: state.qrObject, updated_by: "owner@goserve.test", updated_at: "2026-11-10T09:40:00Z" });
      if (name === "upi_qr_set_v2") {
        if (state.qrFail === "set") return json(route, 500, { code: "XX000", message: "boom" });
        const o = JSON.parse(req.postData() ?? "{}").p_object; state.qrSets.push(o); state.qrObject = o;
        return json(route, 200, { ok: true, object: o });
      }
      if (name === "upi_qr_object") return state.qrFail === "read" ? json(route, 500, { code: "XX000", message: "boom" }) : json(route, 200, state.qrObject);
      if (name === "pay_ways_v1") {   // CR-0076: every way to pay in one answer; a spec that sets only doorMethods gets the two ways at the door
        state.doorCalls++; if (state.doorDelayMs) await new Promise((r) => setTimeout(r, state.doorDelayMs));
        return state.doorFail ? json(route, 500, { code: "XX000", message: "boom" }) : json(route, 200, state.payWays ?? { ok: true, door: state.doorMethods, online: [] });
      }
      if (name === "payment_methods_on") { state.doorCalls++; if (state.doorDelayMs) await new Promise((r) => setTimeout(r, state.doorDelayMs)); } if (name === "payment_methods_on") return state.doorFail ? json(route, 500, { code: "XX000", message: "boom" }) : json(route, 200, state.doorMethods);   // story #1261: the ways to pay at the door that are on
      if (name === "kitchen_turn_on") {   // story #1280 (board A13): the admin turns an off kitchen back on; it stays closed for orders
        if (state.turnOnDelayMs) await new Promise((r) => setTimeout(r, state.turnOnDelayMs));
        if (state.turnOnStatus !== 200) return json(route, state.turnOnStatus, { code: "XX000", message: "boom" });
        if ((state.turnOnReply as { ok?: boolean }).ok) state.kitchens = (state.kitchens as any[]).map((k) => k.id === JSON.parse(req.postData() ?? "{}").p_kitchen ? { ...k, active: true, open: false } : k);
        return json(route, 200, state.turnOnReply);
      }
      if (name === "area_request_add_v2") return json(route, 200, state.areaRequest);   // #1049 part 3, board NK-A
      if (name === "open_alert_add_v2") return json(route, 200, state.openAlert);   // #619 layer d, board L1
      if (name === "sim_clear_all") {   // #848: Clear everything is the admin's own database call, never the webhook
        if (state.clearReply) return json(route, 200, state.clearReply);
        // story 873: the function works in slices; the last one says done and carries the city's counts. clearSlices is how many calls the city needs (default 1: only the last).
        if (++state.clearCalls < state.clearSlices) return json(route, 200, { ok: true, done: false, logs_detached: 0, orders: 20, kitchens: 0, riders: 0, dishes: 0 });
        const gone = { ok: true, done: true, logs_detached: 0, orders: state.clearSlices > 1 ? 1 : 41, kitchens: state.sim.kitchens + state.sim.kitchens_real, riders: state.sim.riders + state.sim.riders_real, dishes: state.sim.dishes };
        Object.assign(state.sim, { kitchens: 0, kitchens_real: 0, riders: 0, riders_real: 0, riders_online: 0, dishes: 0 });
        return json(route, 200, gone);
      }
      if (name === "sim_clear_allowed") { if (state.clearAllowedDelayMs) await new Promise((r) => setTimeout(r, state.clearAllowedDelayMs)); return json(route, 200, state.admin && state.sim.clear_allowed); }   // #941: the app asks the database itself, never the webhook
      if (name === "nearest_pin") return json(route, 200, state.nearPin);   // story 1529: the postal code of a point, from our own table
      if (name === "address_near_m") return json(route, 200, state.addressNear);   // story #976: the tunable radius
      if (name === "is_admin") return json(route, 200, state.admin);   // A2: the admin screen asks once
      if (name === "admin_people") return json(route, 200, state.people);
      if (name === "admin_add_person") {   // story 875: an email with no account becomes an invite
        const p = JSON.parse(req.postData() ?? "{}");
        if (state.inviteOnAdd) state.invites.push({ id: `i-${state.invites.length + 1}`, email: String(p.p_email).toLowerCase(), kind: p.p_kind, kitchen_id: p.p_kitchen, kitchen_name: (state.kitchens as any[]).find((k) => k.id === p.p_kitchen)?.name ?? null, created_at: "2026-11-04T10:00:00Z" });
        return json(route, 200, { invited: state.inviteOnAdd });
      }
      if (name === "admin_remove_person") {   // story 880: the person and the rider row go
        const p = JSON.parse(req.postData() ?? "{}");
        state.people = state.people.filter((x: any) => x.user_id !== p.p_user);
        if (state.riders) state.riders = state.riders.filter((x: any) => x.user_id !== p.p_user);
        return route.fulfill({ status: 204, headers: CORS, body: "" });
      }
      if (name === "admin_invites") return json(route, 200, state.invites);
      if (name === "admin_cancel_invite") { state.invites = state.invites.filter((i: any) => i.id !== JSON.parse(req.postData() ?? "{}").p_id); return route.fulfill({ status: 204, headers: CORS, body: "" }); }
      if (name === "claim_my_invites") {   // story 875: the gate's safety check; a granted invite makes the staff or rider row appear
        if (state.claimGrant === "kitchen") state.kitchen = "k-1";
        if (state.claimGrant === "admin") state.admin = true;   // story 968: an admin invite becomes the admins row
        if (state.claimGrant === "rider") state.rider = { user_id: SESSION, name: "Rider", online: false, lat: null, lng: null };
        if (state.claimGrant === "password") return json(route, 200, -1);   // epic 1953: an invite or the owner email waits, but the account has a password
        return json(route, 200, state.claimGrant ? 1 : 0);
      }
      if (name === "my_order_rating_v2" || name === "my_order_rating_v1") return state.ratingDown ? json(route, 500, { message: "down" }) : json(route, 200, state.rating);   // story #1680: the saved stars
      if (name === "rate_my_order_v1") return state.rateDown ? route.abort("internetdisconnected") : json(route, 200, { ok: true });   // story #1680: one star saved
      if (name === "order_say_v1") { state.said.push(JSON.parse(req.postData() ?? "{}").p); return state.sayDown ? route.abort("internetdisconnected") : json(route, 200, { ok: true, complaint: state.complaint }); }   // CR-0103: reasons, words, photo
      if (name === "my_choices_v1") return json(route, 200, state.choices);
      if (name === "consent_set_v1") { const b = JSON.parse(req.postData() ?? "{}") as { p_purpose: string; p_given: boolean }; state.consents.push(b); if (state.sayDown) return route.abort("internetdisconnected"); state.choices = { ...state.choices, [b.p_purpose === "P4" ? "learn" : "stars"]: b.p_given }; return json(route, 200, { ok: true }); }
      if (name === "my_ratings_v1") return json(route, 200, state.ratings);
      if (name === "order_rider") return json(route, 200, state.riderCard ? [state.riderCard] : []);   // D2: the rider card
      if (name === "day_numbers_v1") return json(route, 200, state.numbers);   // A4: the day's numbers (the old line below never saw it: this branch answers every function first)
      return json(route, 200, null);
    }
    if (req.url().includes("/rest/v1/riders")) {   // A5: the rider's own row (online, location)
      if (req.method() === "GET") {
        calls.riderReads.push(req.url());
        if (state.ridersFail) return json(route, 500, { message: "down" });   // H12b: an unreadable riders table
        const rows = state.riders ?? [...(state.otherRider ? [{ user_id: "other-rider", name: "Other", online: false }] : []), ...(state.rider ? [state.rider] : [])];   // H12b: an admin's list
        const who = new URL(req.url()).searchParams.get("user_id")?.replace("eq.", "");
        return json(route, 200, rows.filter((r: any) => !who || r.user_id === who));
      }
      const body = JSON.parse(req.postData() ?? "{}");
      calls.riderWrites.push({ method: req.method(), body });
      if (state.rider) Object.assign(state.rider, body);
      return route.fulfill({ status: 204, headers: CORS, body: "" });
    }
    if (req.url().includes("/rest/v1/day_numbers") || req.url().includes("/rpc/day_numbers_v1")) return json(route, 200, state.numbers);   // A4: the day's numbers
    if (req.url().includes("/rest/v1/recent_places")) {   // story 1530: the customer's recent searches (his own rows; a place he confirmed on the pin map)
      const id = new URL(req.url()).searchParams.get("id")?.replace("eq.", "");
      const body = req.postData() ? JSON.parse(req.postData()!) : null;
      if (req.method() !== "GET") calls.recentWrites.push({ method: req.method(), body, url: req.url() });
      if (req.method() === "GET") return json(route, 200, [...state.recents].sort((a, b) => b.used_at.localeCompare(a.used_at)));
      if (req.method() === "POST") {
        const row = { id: `r${state.recents.length + 1}`, used_at: new Date().toISOString(), ...body };
        state.recents.push(row);
        return json(route, 201, (req.headers().accept ?? "").includes("pgrst.object") ? row : [row]);
      }
      state.recents = state.recents.map((r) => (r.id === id ? { ...r, ...body } : r));
      if ((req.headers().accept ?? "").includes("pgrst.object")) return json(route, 200, state.recents.find((r) => r.id === id));   // story 1627: a .select().single() update gets its row back, as the server does
      return route.fulfill({ status: 204, headers: CORS, body: "" });
    }
    if (req.url().includes("/rest/v1/addresses")) {   // story #976: the customer's saved addresses (row level security shows only their own rows)
      const id = new URL(req.url()).searchParams.get("id")?.replace("eq.", "");
      calls.addressWrites.push({ method: req.method(), body: req.postData() ? JSON.parse(req.postData()!) : null });
      if (req.method() === "GET") return json(route, 200, [...state.addresses].map((a) => ("house" in a ? a : { ...a, house: String((a as { address?: string }).address ?? "").split(",")[0] || null })).sort((a, b) => b.last_used_at.localeCompare(a.last_used_at)));   // a row of a spec that says nothing of the house line has one, as every row saved since story 1421; house: null is an old one
      if (req.method() === "POST") {
        const row = { id: `a${state.addresses.length + 1}`, lat: null, lng: null, last_used_at: new Date().toISOString(), ...JSON.parse(req.postData() ?? "{}") };
        state.addresses.push(row);
        return json(route, 201, (req.headers().accept ?? "").includes("pgrst.object") ? row : [row]);
      }
      if (req.method() === "PATCH") { state.addresses = state.addresses.map((r) => (r.id === id ? { ...r, ...JSON.parse(req.postData() ?? "{}") } : r)); return route.fulfill({ status: 204, headers: CORS, body: "" }); }
      if (req.method() === "DELETE") { state.addresses = state.addresses.filter((r) => r.id !== id); return route.fulfill({ status: 204, headers: CORS, body: "" }); }
    }
    if (req.url().includes("/rest/v1/customers")) {   // B3: the customer's saved details
      if (req.method() === "GET") return json(route, 200, state.customer ? [state.customer] : []);
      calls.customerWrites.push({ method: req.method(), body: JSON.parse(req.postData() ?? "{}") });
      return route.fulfill({ status: 201, headers: CORS, body: "" });
    }
    if (req.url().includes("/auth/v1/logout")) return route.fulfill({ status: 204, headers: CORS, body: "" });
    if (req.url().includes("/auth/v1/user")) return json(route, 200, { id: SESSION, aud: "authenticated", role: "authenticated", is_anonymous: state.anonymous, app_metadata: {}, email: state.userEmail ?? undefined, user_metadata: state.anonymous || state.phoneUser ? {} : { full_name: "Amit Kumar", ...(state.avatar ? { avatar_url: state.avatar } : {}) }, created_at: new Date().toISOString() });   // H11: who is signed in
    if (req.url().includes("/rest/v1/kitchen_active_log")) return json(route, 200, state.offLog);   // story #1280: who turned a kitchen off, and when
    if (req.url().includes("/rest/v1/kitchens")) {   // A2: the admin's kitchen list and writes
      if (req.method() === "GET") { if (state.kitchensDown) return json(route, 500, { message: "down" }); if (state.kitchensDelay) await new Promise((r) => setTimeout(r, state.kitchensDelay as number)); return json(route, 200, state.kitchens); }   // story 1589: the kitchens read can be slow or fail
      calls.kitchenWrites.push({ method: req.method(), url: req.url(), body: JSON.parse(req.postData() ?? "{}") });
      return route.fulfill({ status: 201, headers: CORS, body: "" });
    }
    if (req.url().includes("/rest/v1/kitchen_staff")) {   // S-M5: the kitchen this user works for; H3: an admin also sees other people's rows, so the query must filter by user
      calls.staffReads.push(req.url());
      const rows = [...(state.staffOther ? [{ kitchen_id: state.staffOther, user_id: "someone-else" }] : []), ...(state.kitchen ? [{ kitchen_id: state.kitchen, user_id: SESSION }] : [])];
      const who = new URL(req.url()).searchParams.get("user_id")?.replace("eq.", "");
      return json(route, 200, rows.filter((r) => !who || r.user_id === who).map((r) => ({ kitchen_id: r.kitchen_id })));
    }
    if (req.url().includes("/rest/v1/decision_log")) return json(route, 200, state.decisions);
    if (req.url().includes("/rest/v1/run_log")) {
      const total = state.runCount || state.runs.length;
      if (req.method() === "HEAD") return route.fulfill({ status: 200, headers: { ...CORS, "content-range": `*/${total}` } });   // the count query
      const rows = req.url().includes("workflow=like") ? state.runs.filter((r: any) => String(r.workflow).endsWith(": decide")).slice(0, 1) : state.runs;   // the last-decide query
      const limit = Number(new URL(req.url()).searchParams.get("limit") ?? rows.length);   // like PostgREST: only the first rows come back
      return json(route, 200, rows.slice(0, limit));
    }
    if (req.url().includes("/rest/v1/order_events")) {   // like PostgREST: an event filter is honoured (story 1507 reads every event, story 922 only order.arriving)
      if (state.eventsDown) return json(route, 500, { message: "down" });
      const only = new URL(req.url()).searchParams.get("event")?.replace(/^eq\./, "");
      return json(route, 200, only ? (state.events as { event?: string }[]).filter((e) => e.event === only) : state.events);
    }   // #922: the rider's Arriving event, read by the customer's own session
    if (req.url().includes("/rest/v1/order_tracking")) return json(route, 200, state.tracking ? [{ order_id: ID, status: "out_for_delivery", rider_at: state.tracking.updated_at, drop_lat: 28.59, drop_lng: 77.26, ...state.tracking }] : []);   // #691: the rider's place. Story 1497: the row also carries the ping time and the order's drop point (a test that says nothing gets a ping at the row's time and a door at 28.59, 77.26)
    if (req.url().includes("/rest/v1/pin_points")) return json(route, 200, state.pinPoint ? [state.pinPoint] : []);
    if (req.url().includes("/rest/v1/orders")) {
      calls.orderReads.push(req.url());
      return json(route, 200, state.orders);
    }
    if (req.url().includes("/rest/v1/menu_items") && req.method() === "GET") calls.menuReads.push(req.url());
    if (req.url().includes("/rest/v1/menu_items") && req.method() !== "GET") {   // A3: the admin's dish writes
      calls.menuWrites.push({ method: req.method(), url: req.url(), body: JSON.parse(req.postData() ?? "{}") });
      return route.fulfill({ status: 201, headers: CORS, body: "" });
    }
    if (req.url().includes("/rest/v1/menu_items") && req.url().includes("id=in.")) return state.oldDishesDown ? json(route, 500, {}) : json(route, 200, state.oldDishes);   // story 1589: the veg mark of the dishes of an old order
    if (req.url().includes("/rest/v1/menu_items") && !state.menuUp) return json(route, 500, {});
    if (req.url().includes("/rest/v1/menu_items")) return json(route, 200, state.menu);
    return json(route, 404, {});
  });
  await context.route("https://test.supabase.co/storage/v1/object/**", async (route) => {   // A3: photo upload
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (state.qrFail === "upload" && req.url().includes("/upi-qr/")) return json(route, 500, { message: "boom" });
    if (req.method() === "GET" && req.url().includes("/object/public/upi-qr/")) return state.qrFail === "image" ? route.fulfill({ status: 404, headers: CORS, body: "not found" }) : route.fulfill({ status: 200, headers: { ...CORS, "content-type": "image/png" }, body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") });   // story #1263: the QR picture itself
    calls.uploads.push(req.url());
    calls.uploadMeta.push({ headers: req.headers(), body: req.postDataBuffer() });
    return json(route, 200, { Key: "menu/x" });
  });
  await context.route("https://sim.test/**", async (route) => {   // H7 (#190): GS MAIN 30 Simulator, answered by the test
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = JSON.parse(req.postData() ?? "{}");
    calls.sim.push({ headers: req.headers(), body });
    if (state.simDelayMs) await new Promise((r) => setTimeout(r, state.simDelayMs));
    if (state.reply) return json(route, state.reply.status, state.reply.body);
    const sim = state.sim;
    if (body.action === "seed") { sim.kitchens = 10; sim.riders = body.riders_per_kitchen * 10; sim.riders_online = Math.round(sim.riders * body.online_pct / 100); sim.dishes = 137; return json(route, 200, { ok: true, kitchens: sim.kitchens, kitchens_open: 10, riders: sim.riders, riders_online: sim.riders_online, dishes: sim.dishes }); }
    if (body.action === "seed_kitchens") { sim.kitchens = 10; sim.dishes = 120; return json(route, 200, { ok: true, kitchens: 10, kitchens_open: 10, riders: sim.riders, riders_online: sim.riders_online, dishes: 120 }); }   // #848: the two groups
    if (body.action === "seed_riders") { sim.riders = body.riders_per_kitchen * 10; sim.riders_online = Math.round(sim.riders * body.online_pct / 100); return json(route, 200, { ok: true, kitchens: sim.kitchens, kitchens_open: sim.kitchens, riders: sim.riders, riders_online: sim.riders_online, dishes: sim.dishes }); }
    if (body.action === "knobs") { sim.knobs = typeof body.demo === "boolean" ? { ...sim.knobs, demo: body.demo } : { reject_pct: body.reject_pct, sold_out_pct: body.sold_out_pct, delay_pct: body.delay_pct, rider_drop_pct: body.rider_drop_pct, demo: sim.knobs.demo }; return json(route, 200, { ok: true, knobs: sim.knobs }); }   // #454: demo mode is one more key on the same action
    if (body.action === "reset") { const gone = { ok: true, kitchens: sim.kitchens, riders: sim.riders, dishes: sim.dishes, orders: 0 }; sim.kitchens = 0; sim.riders = 0; sim.riders_online = 0; sim.dishes = 0; return json(route, 200, gone); }
    if (body.action === "enable" || body.action === "disable") { sim.enabled = body.action === "enable"; return json(route, 200, { ok: true, enabled: sim.enabled }); }
    if (body.action === "tick") return json(route, 200, { ok: true, riders_moved: 14, kitchens_flipped: 1, dishes_flipped: 2, riders_flipped: 1, orders: { accepted: 2, cancelled: 1, delivered: 1, dropped: 0 } });
    return json(route, 200, { ok: true, enabled: sim.enabled, kitchens: sim.kitchens, riders: sim.riders, riders_online: sim.riders_online, dishes: sim.dishes, kitchens_real: sim.kitchens_real, riders_real: sim.riders_real, clear_allowed: sim.clear_allowed, knobs: sim.knobs });
  });
  await context.route("https://engine.test/**", async (route) => {   // #263: GS MAIN 32 Decision engine, answered by the test
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = JSON.parse(req.postData() ?? "{}");
    calls.engine.push({ headers: req.headers(), body });
    if (state.engineReply) return json(route, state.engineReply.status, state.engineReply.body);
    if (body.action === "set") state.engine = { engine: body.engine, version: state.engine.version + 1, by: "owner@goserve.test", changed_at: new Date().toISOString() };
    return json(route, 200, { ok: true, ...state.engine });
  });
  // Story #998: the address lookup through our geocode function. Off (503) unless a test gives it an answer.
  await context.route("https://test.supabase.co/functions/v1/geocode**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    calls.geocode.push(req.url());
    const a = state.geocode ?? { status: 503, body: { ok: false, error: "provider_off" } };
    return json(route, a.status, a.body);
  });
  // Story #1036: the Deliver to search, our own place-search function. An empty list unless a test gives it an answer.
  await context.route("https://test.supabase.co/functions/v1/place-search**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    calls.places.push(req.url());
    const a = (typeof state.places === "function" ? state.places(req.url()) : state.places) ?? { status: 200, body: { ok: true, results: [] } };
    if (a.delayMs) await new Promise((ok) => setTimeout(ok, a.delayMs));   // story 1519: a slow answer, for "an older answer never replaces a newer one"
    return json(route, a.status, a.body);
  });
  // Story #1037: a spec that does not answer OpenStreetMap's reverse lookup never reaches the real server (it answers 500; a spec's own route is registered later and wins).
  await context.route("https://nominatim.openstreetmap.org/**", (route) => route.fulfill({ status: 500, headers: { ...CORS, "content-type": "application/json" }, body: "{}" }));
  // Story #1037: can a kitchen reach the pin. Served, the kitchen 1.2 km away, unless a test gives another answer.
  await context.route("https://test.supabase.co/functions/v1/serviceability**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    calls.serve.push(req.url());
    const a = state.serve ?? { status: 200, body: { ok: true, serviceable: true, request_here: false, kitchens: [{ kitchen_id: "k-1", name: "Hauz Khas Kitchen", distance_m: 1230, eta_min: 30, open: true }] } };
    return json(route, a.status, a.body);
  });
  // Story 1766 (layer B1, test-infra only): by default, an answer for POST /quote, made from the cart: the menu's own prices, no fee, no offers, so the total is the menu total.
  // On by default: a healthy server answers, so the Bill a spec sees is the Bill a customer sees. A spec that tests the failure passes { quote: false }; a spec that mocks the quote itself registers its route later and wins.
  if (quote) await context.route("https://test.supabase.co/functions/v1/quote", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = JSON.parse(req.postData() ?? "{}");
    // The server's own bill maths, on the test's menu: a sold-out dish, a swap and every total are what the real server says. A spec that serves another kitchen's menu fills menuByKitchen.
    const menu = ((state.menuByKitchen[body.kitchen_id] ?? state.menu) as { id: string; name: string; price_paise: number; available?: boolean; veg?: boolean | null }[]).map((d) => ({ ...d, available: d.available !== false, veg: d.veg ?? null }));
    const all = { options: {}, dishes: Object.fromEntries(menu.map((d) => [d.id, d])) }, open = { ...all, dishes: Object.fromEntries(menu.map((d) => [d.id, { ...d, available: true }])) };
    const input = { lines: ((body.lines ?? []) as Asked[]).filter((l) => all.dishes[l.menu_item_id]), first_order: false, menu, swap_pct: 10 }, fine = () => ({ ok: true as const });
    const gifted = <Q extends { ok: boolean }>(q: Q): Q => { const b = q as unknown as { ok: boolean; to_pay_paise: number; item_total_paise: number }; const g = b.ok ? Math.min(state.gift, b.item_total_paise) : 0; return (g > 0 ? { ...q, early_friend_paise: g, to_pay_paise: Math.max(0, b.to_pay_paise - g) } : q); };
    const price = async (lines: Asked[], forSale: boolean) => gifted(quoteOf({ ...input, lines }, forSale ? open : all, DEFAULT_RULES, null, fine));
    const out = body.ask ? await askQuote(input, all, fine, price, nothingToPay(DEFAULT_RULES)) : await price(input.lines, false);
    return out.ok ? json(route, 200, { ...out, kitchen_id: body.kitchen_id, offers: [] }) : json(route, 422, out);
  });
  // Story #940: the customer places with POST /orders and every step after goes to POST /order-actions, both with the signed-in user's token.
  await context.route("https://test.supabase.co/functions/v1/orders", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = JSON.parse(req.postData() ?? "{}");
    calls.place.push({ headers: req.headers(), body });
    const r = state.reply ?? { status: 201, body: { ok: true, created: true, order: { ...order("placed", new Date(Date.now() + 1000).toISOString()), items: [{ menu_item_id: "d1", name: "Butter Chicken", qty: 1, price_paise: 32000 }], total_paise: 32000 }, ...state.confirmCfg } };
    return json(route, r.status, r.body);
  });
  await context.route("https://test.supabase.co/functions/v1/order-actions", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = JSON.parse(req.postData() ?? "{}");
    const later = new Date((state.clockAt ?? Date.now()) + 1000).toISOString();   // story 2039: a spec on a fixed page clock gives its time here
    if (body.action === "confirm") {   // story S-C: the customer's Yes
      calls.confirm.push({ headers: req.headers(), body });
      if (state.confirmDone) return json(route, 409, { ok: false, error: "already_done", message: "This step was already done." });
      return json(route, 200, { ok: true, order: { ...order("delivered", state.confirmAt ?? later), paid_by: "cash" } });
    }
    calls.status.push({ headers: req.headers(), body });
    const to: Record<string, string> = { accept: "accepted", prepare: "preparing", ready: "ready", pickup: "out_for_delivery", arriving: "out_for_delivery", deliver: "delivered", cancel: "cancelled" };
    const r = state.reply ?? { status: 200, body: { ok: true, order: { ...order(to[body.action] ?? "placed", later), ...(body.action === "deliver" ? { paid_by: body.method ?? null } : {}) } } };
    return json(route, r.status, r.body);
  });
  await context.route("https://orders.test/**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = JSON.parse(req.postData() ?? "{}");
    if (body.action === "health") {
      calls.health.push({ headers: req.headers(), body });
      const r = state.reply ?? { status: 200, body: { ok: true, jev: { ok: true, status: "ok", ms: 310 } } };
      return json(route, r.status, r.body);
    }
    if (body.action === "feedback") {   // story S-B: a report; when feedbackDown is set the phone cannot reach the server
      if (state.feedbackDown) return route.abort("internetdisconnected");
      calls.feedback.push({ headers: req.headers(), body });
      const r = state.reply ?? { status: 201, body: { ok: true, id: "f1" } };
      return json(route, r.status, r.body);
    }
    return json(route, 404, { ok: false, error: "no_such_action" });   // story #940: place, status, event and confirm no longer exist on the webhook
  });
  // Events pushed before the screen has joined the channel (or just after) wait, like a real event that is sent after the subscription.
  // Story #619: more than one channel can be open (orders, and the kitchen's menu). Each join keeps its own list of what the screen asked to hear.
  const SETTLE_MS = 1500;   // the client needs a moment to bind the join answer; an event sent sooner is dropped
  const sockets: { topic: string; bindings: { event: string; table?: string }[]; send: (m: unknown) => void; joinedAt: number }[] = [];
  const waiting: [string, object, string][] = [];
  const deliver = (type: string, record: object, table: string) => {
    const hits = sockets.filter((c) => Date.now() >= c.joinedAt + SETTLE_MS && c.bindings.some((b) => (b.table ?? "orders") === table));
    for (const c of hits) {
      const idx = c.bindings.findIndex((b) => (b.table ?? "orders") === table && (type === "DELETE" ? b.event === "DELETE" : b.event !== "DELETE"));
      if (idx < 0) continue;
      c.send([null, null, c.topic, "postgres_changes", { ids: [idx + 1],
        data: { schema: "public", table, commit_timestamp: new Date().toISOString(), type, record: type === "DELETE" ? {} : record, old_record: type === "DELETE" ? record : {}, columns: [], errors: null } }]);
    }
    return hits.length > 0;
  };
  const flush = () => { for (const w of waiting.splice(0)) if (!deliver(w[0], w[1], w[2])) waiting.push(w); };
  const push = (type: "INSERT" | "UPDATE" | "DELETE", record: object, table: "orders" | "kitchens" | "menu_items" | "order_tracking" | "order_events" = "orders") => {
    if (!deliver(type, record, table)) { waiting.push([type, record, table]); setTimeout(flush, SETTLE_MS + 50); }
  };
  await page.routeWebSocket(/realtime\/v1\/websocket/, (ws) => {
    // One socket carries every channel (supabase-js multiplexes), so each join is kept by its topic.
    const send = (m: unknown) => ws.send(JSON.stringify(m));
    ws.onMessage((raw) => {
      const [join_ref, ref, t, event, payload] = JSON.parse(String(raw));
      if (event === "phx_join") {
        const bindings: { event: string; table?: string }[] = payload?.config?.postgres_changes ?? [];
        const at = sockets.findIndex((c) => c.topic === t);
        const me = { topic: t, bindings, send, joinedAt: Date.now() };
        if (at >= 0) sockets[at] = me; else sockets.push(me);
        ws.send(JSON.stringify([join_ref, ref, t, "phx_reply", { status: "ok", response: { postgres_changes: bindings.map((b, i) => ({ id: i + 1, ...b })) } }]));
        setTimeout(flush, SETTLE_MS + 50);   // a timer may fire a millisecond early: the margin keeps the event from waiting for ever
      } else if (event === "heartbeat") {
        ws.send(JSON.stringify([null, ref, "phoenix", "phx_reply", { status: "ok", response: {} }]));
      }
    });
  });
  return { calls, state, push };
}

/** An axe scan after every CSS animation has finished (the stamp fades in from 0.6, which read as low contrast mid-animation). Returns the serious and critical violations as strings. */
export async function scan(page: Page, tags?: string[]): Promise<string[]> {
  // Finite animations only (the ui-pulse skeleton never finishes), and never more than a second: a scan must not hang on a slow CI.
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))), new Promise((r) => setTimeout(r, 1000))]));
  const b = new AxeBuilder({ page });
  const r = await (tags ? b.withTags(tags) : b).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
}

// Story #668, #1133: the first question is "Where does the food go?". The form to type it by hand is gone from the journey (the map and its search are the way), so a test that only needs a place
// puts it where the app keeps it (story 1532: the stored place, with its point) and starts the page again: the same state a picked place leaves.
export async function typePlace(page: import("@playwright/test").Page, pin: string, address = PLACE_WORDS) {
  await page.evaluate((p) => { localStorage.setItem("gs-pin", p.pin); localStorage.setItem("gs-place", JSON.stringify(p)); localStorage.setItem("gs_alerts_asked", "1"); }, placeAt(pin, address));
  await page.reload();
}

// Stories 1529 and 1526: the phone's location as the browser tells it. perm is what permissions.query answers (null: this browser has no permissions.query, an older iPhone).
// pos is a point, an error code (1 blocked, 2 the phone's location is off, 3 too slow) or "never" (no answer). setLoc changes it while the page is open; asked counts the asks.
// Story 1548: a point may carry how rough it is (accuracy, in metres) and how fast the phone moves (speed, in metres a second).
export type Loc = { perm: "granted" | "denied" | "prompt" | null; pos: { latitude: number; longitude: number; accuracy?: number; speed?: number | null } | 1 | 2 | 3 | "never" };
type LocWindow = { __loc: Loc; __asked: number };
export const phoneLoc = (page: Page, loc: Loc) => page.addInitScript((l) => {
  const w = window as unknown as LocWindow;
  w.__loc = l; w.__asked = 0;
  Object.defineProperty(navigator, "permissions", { value: l.perm === null ? undefined : { query: async () => ({ state: w.__loc.perm }) }, configurable: true });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: (ok: (x: unknown) => void, bad: (x: unknown) => void) => {
    w.__asked++;
    const p = w.__loc.pos;
    if (typeof p === "number") bad({ code: p }); else if (p !== "never") ok({ coords: p });
  } } });
}, loc);
export const setLoc = (page: Page, loc: Loc) => page.evaluate((l) => { (window as unknown as LocWindow).__loc = l; }, loc);
export const asked = (page: Page) => page.evaluate(() => (window as unknown as LocWindow).__asked);
export const comeBack = (page: Page) => page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });   // the customer comes back to the app

// Story 1529: the place follows the phone on open. A spec that is about something else puts the phone at a place with location allowed: at a saved address that address is the
// place and no sheet asks. toDeliverTo opens Deliver to from the menu whatever the place is called (a saved address, "Where you are now").
export async function phoneAt(context: BrowserContext, at: { lat: number; lng: number }) { await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: at.lat, longitude: at.lng }); }
export const toDeliverTo = (page: Page) => page.getByTitle("Change the delivery address").click();
// Story 1548: far from every saved address the app asks "Where should we deliver?" and waits. A spec that is about something else, with the phone far from the place,
// starts as a customer who answered "Use another address" at this spot today: the phone remembers it, so the box does not come up.
export const answeredAt = (context: BrowserContext, at: { latitude: number; longitude: number }) => context.addInitScript((p) => {
  const d = new Date();
  try { window.localStorage.setItem("gs-asked-spots", JSON.stringify([{ lat: p.latitude, lng: p.longitude, day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, at: d.getTime(), moving: false }])); } catch { /* blocked */ }
}, at);
export const whereBox = (page: Page) => page.getByRole("dialog", { name: "Where should we deliver?" });

// Story 1594: alerts are on for this phone. The browser's push subscription is a stand-in that counts unsubscribe calls in sessionStorage (it survives the sign-out reload, localStorage does not); failUnsubscribe makes it throw.
export async function stubPushOn(context: BrowserContext, { failUnsubscribe = false } = {}) {
  await context.addInitScript((fail) => {
    if (typeof Notification === "undefined") (window as unknown as { Notification: unknown }).Notification = function () {};   // Playwright WebKit has none
    Object.defineProperty(Notification, "permission", { get: () => "granted", configurable: true });
    const sub = { endpoint: "https://push.example/abc", unsubscribe: async () => { sessionStorage.setItem("unsub", String(Number(sessionStorage.getItem("unsub") ?? 0) + 1)); if (fail) throw new Error("push service down"); return true; }, toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "PKEY", auth: "AKEY" } }) };
    const fake = { pushManager: { getSubscription: async () => sub, subscribe: async () => sub } };
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(fake), configurable: true });
    else Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(fake), register: async () => fake, addEventListener: () => {} }, configurable: true });   // WebKit here blocks service workers, so there is none to patch
    (window as unknown as { PushManager: unknown }).PushManager = function () {};
  }, failUnsubscribe);
}

// Story #1832: the admin's settings sit behind Settings, one row each. Opens that row's own screen.
export async function openSetting(page: Page, row: string) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(`^${row}`) }).click();
}
