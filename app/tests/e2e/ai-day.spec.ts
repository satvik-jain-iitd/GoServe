// Stage 9: the taps on what the apps learn. The pictures are held by locked/admin.spec.ts and locked/kitchen.spec.ts; the server's side by scripts/test_ai_web.py; the four apps together by tests/city/ai-day.spec.ts.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { admin, KITCHENS, on, type Net } from "./adminCity";

const sent = (net: Net, name: string) => net.calls.rpc.filter((r) => r.name === name).map((r) => r.body);
const tab = (page: Page, n: string) => page.locator(".ui-tabs").getByRole("button", { name: n }).click();
const SALES = { now: on(27, 9, 25), hours: { opens: "08:00:00", closes: "23:00:00" }, costs: [{ dishId: "d0", costPaise: 7800, fromDay: "2026-09-01", savedAt: "2026-09-01T10:00:00Z" }, { dishId: "d2", costPaise: 4000, fromDay: "2026-09-01", savedAt: "2026-09-01T10:00:00Z" }], likes: { d0: { yes: 9, of: 10 } }, said: [], prices: [], off: [], cards: [],
  lines: ["d0", "d2"].flatMap((dish) => Array.from({ length: 28 }, (_, i) => ({ dish, price: dish === "d0" ? 12500 : 11000, at: new Date(2026, 9, 26 - i, 13).toISOString(), n: dish === "d0" ? 14 : 9 }))), ratings: Array.from({ length: 20 }, (_, i) => ({ orderId: `o${i}`, kitchenId: "k-1", ratedAt: on(26), foodScore: 5, comment: null, dishIds: ["d0"] })) };
const dish = async (context: BrowserContext, page: Page, change?: (n: Net) => void) => {
  const net = await admin(context, page, { change: (n) => { Object.assign(n.state.answers, { admin_menu_ai_v1: SALES, dish_ai_save_v1: { ok: true } }); change?.(n); } });
  await tab(page, "City"); await page.getByRole("button", { name: /^Hauz Khas Kitchen/ }).click(); await page.getByRole("button", { name: /^Menu/ }).click(); await page.getByRole("button", { name: /^Veg thali/ }).click(); await expect(page.getByText("Try ₹135")).toBeVisible();
  return net;
};

test("Use it fills the price only: nothing changes before Save, Undo takes it back, and Save sends the price and the cost", async ({ context, page }) => {
  const net = await dish(context, page), price = page.getByLabel("Price"), cost = page.getByLabel("It costs us");
  await page.getByRole("button", { name: "Use it" }).click(); await expect(price).toHaveValue("₹135"); await expect(page.getByText("₹57")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click(); await expect(price).toHaveValue("₹125"); await expect(page.getByRole("button", { name: "Save" })).toBeDisabled(); expect(net.calls.menuWrites).toEqual([]);
  await page.getByRole("button", { name: "Use it" }).click(); await cost.fill("80"); await page.getByRole("button", { name: "Save" }).click(); await expect(page.getByRole("heading", { name: "Menu", level: 1 })).toBeVisible();
  expect(net.calls.menuWrites).toMatchObject([{ body: { price_paise: 13500 } }]); expect(sent(net, "dish_ai_save_v1")).toEqual([{ p_dish: "d0", p_cost_paise: 8000, p_card: null }]);
});
test("How it is cooked: four numbers or none, and what stands in the dish's own form is not lost", async ({ context, page }) => {
  const net = await dish(context, page);
  await page.getByLabel("Short line").fill("Dal and rice"); await page.getByRole("button", { name: "How it is cooked" }).click(); await page.getByLabel("Plates in a full pot").fill("12"); await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toHaveText("Fill in all four."); expect(sent(net, "dish_ai_save_v1")).toEqual([]);
  await page.getByLabel("Smallest pot").fill("13"); await page.getByLabel("Cooks in").fill("45"); await page.getByLabel("Stays good for").fill("90"); await page.getByRole("button", { name: "Save" }).click(); await expect(page.getByRole("alert")).toHaveText("The smallest pot cannot be larger than the full one.");
  await page.getByLabel("Smallest pot").fill("4"); await page.getByRole("button", { name: "Save" }).click(); await expect(page.getByLabel("Short line")).toHaveValue("Dal and rice");
  expect(sent(net, "dish_ai_save_v1")).toEqual([{ p_dish: "d0", p_cost_paise: null, p_card: { mode: "batch", full_pot: 12, small_pot: 4, cook_min: 45, hold_min: 90 } }]);
  await page.getByRole("button", { name: "How it is cooked" }).click(); await expect(page.getByLabel("Smallest pot")).toHaveValue("4"); await page.getByRole("button", { name: "For each order" }).click(); await expect(page.getByLabel("Smallest pot")).toHaveCount(0);
});
test("the pin that looks wrong: his answer is sent once and the row goes; a failed save keeps the page and says so", async ({ context, page }) => {
  const stop = (i: number) => ({ order: `p${i}`, who: "w", name: "Dev", kitchen: "Green Park", pin: { lat: 28.62, lng: 77.36 }, arriving: null, delivered: on(26 - i, 20), fixes: [{ at: on(26 - i, 20), lat: 28.6208, lng: 77.36085 }] });
  const net = await admin(context, page, { change: (n) => Object.assign(n.state.answers, { admin_pins_v1: [stop(0), stop(1), stop(2)], door_spot_set_v1: "down" }) });
  await page.getByRole("button", { name: /^The pin looks wrong/ }).click(); await page.getByRole("button", { name: "Use this spot" }).click(); await expect(page.getByRole("alert")).toHaveText("Could not save. Try again.");
  net.state.answers.door_spot_set_v1 = { ok: true }; await page.getByRole("button", { name: "Use this spot" }).click(); await expect(page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible(); await expect(page.getByText("The pin looks wrong")).toHaveCount(0);
  expect(sent(net, "door_spot_set_v1").at(-1)).toEqual({ p_order: "p0", p_used: true, p_lat: 28.6208, p_lng: 77.36085 });
});
test("a model decides only after it earned a yes and he gave it; one tap gives it back", async ({ context, page }) => {
  const line = (i: number) => ({ id: `l${i}`, kind: "promise", kitchenId: "k-1", at: new Date(2026, 9, 11 + (i % 16), 13, i % 60).toISOString(), chose: { promisedMin: 45 }, shadow: { adviser: "promise_p80", version: "1", ms: 4, chose: { status: "ok", promisedMin: 30 } }, outcome: { tookMin: 31 } });
  const seats = (n: number, o: object[] = []) => ({ seats: o, watching: ["promise"], lines: Array.from({ length: n }, (_, i) => line(i)) });
  const net = await admin(context, page, { change: (n) => { Object.assign(n.state.answers, { admin_seats_v1: seats(50), set_decision_seat_v1: { ok: true } }); n.state.kitchens = KITCHENS.map((k, i) => ({ ...k, active: i === 0 })); } });
  await tab(page, "Settings"); await page.getByRole("button", { name: /^Who decides/ }).click(); await page.getByRole("button", { name: /^The minutes we promise/ }).click();
  await expect(page.getByText("It has not earned your yes yet.")).toBeVisible(); await expect(page.getByRole("button", { name: "Let it decide" })).toBeDisabled();
  net.state.answers.admin_seats_v1 = seats(212); await page.getByRole("button", { name: "Keep the rule" }).click(); await page.getByRole("button", { name: /^The minutes we promise/ }).click(); await page.getByRole("button", { name: "Let it decide" }).click();
  expect(sent(net, "set_decision_seat_v1")).toEqual([]);
  net.state.answers.admin_seats_v1 = seats(212, [{ key: "seat:promise:k-1", version: 1, created_at: on(27, 9), value: { mode: "decide", adviser: "promise_p80@1", by: "o", at: on(27, 9), yes: { by: "o", at: on(27, 9), note: "y" } } }]);
  await page.getByRole("dialog").getByRole("button", { name: "Let it decide" }).click(); await expect(page.getByText("The model decides")).toBeVisible();
  expect(sent(net, "set_decision_seat_v1")).toMatchObject([{ p_kitchen: "k-1", p_kind: "promise", p_mode: "decide", p_adviser: "promise_p80@1" }]);
  net.state.answers.admin_seats_v1 = seats(212); await page.getByRole("button", { name: "Give it back to the rule" }).click(); await expect(page.getByText("The model beside it")).toBeVisible(); expect(sent(net, "set_decision_seat_v1").at(-1)).toMatchObject({ p_mode: "off" });
});
test("riders by the hour: enough riders shows nothing in the city; Call rings the one who is offline", async ({ context, page }) => {
  const hour = Object.fromEntries(["2026-10-20", "2026-10-13", "2026-10-06", "2026-09-29"].map((d) => [`${d}T20`, 5]));
  await admin(context, page, { change: (n) => { n.state.answers.admin_riders_ai_v1 = { day: "2026-10-27", orders: { "k-1": hour }, special: [], trip_min: null }; } });
  await tab(page, "City"); await page.getByRole("button", { name: /^8 to 9 pm needs 3 riders/ }).click(); await expect(page.getByText("1 is online. Call 2 more before 8 pm.")).toBeVisible(); await expect(page.getByRole("link", { name: "Call Sunil" })).toHaveAttribute("href", "tel:9876500001");
});
