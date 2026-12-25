// Regression: the early-friend offer (board A14-EarlyFriend, story #1329) and the placed slip lines that add up (story #1295). Rows also in docs/tests/test-cases.md.
import { test, expect } from "@playwright/test";
import { SESSION, order, setup, typePlace } from "../helpers";

test.use({ viewport: { width: 412, height: 915 } });

test("TC A14.3 Offer off: Tell me when you come here saves the request and the letter shows no rupee promise", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  net.state.areaRequest = { ok: true };   // what the server answers while the offer is off: no amount
  await page.goto("/customer/");
  await typePlace(page, "110099", "Sector 62, Noida, Uttar Pradesh 201301");
  await page.getByRole("button", { name: "Tell me when you come here" }).click();
  await expect(page.getByRole("heading", { name: "You found us early. Thank you." })).toBeVisible();
  await expect(page.getByRole("group", { name: "A letter from co-founder Satvik Jain" })).not.toContainText("₹");
});

test("TC A14.4 Placed slip: a first order with the gift shows the gift line and the lines add up to the total", async ({ page, context }) => {
  await setup(context, page, [{ ...order("placed"), items: [{ menu_item_id: "d1", name: "Butter Chicken", qty: 1, price_paise: 12500 }], total_paise: 2500, bill: { early_friend_paise: 10000, to_pay_paise: 2500 } }]);
  await page.goto("/customer/");
  const slip = page.locator(".ui-slip").first();
  await expect(slip.getByText("Early friend gift")).toBeVisible();
  await expect(slip.locator(".ui-slip-lines")).toContainText("125");
  await expect(slip.locator(".ui-slip-lines")).toContainText("−100");
  await expect(slip.locator(".ui-slip-total span")).toHaveText("₹25");   // 125 + Free − 100 = 25: the owner's phone of 10 Nov now adds up
});

test("TC A14.5 Offer off: the bill and the slip show no gift line and the total is the menu price", async ({ page, context }) => {
  await setup(context, page, [{ ...order("placed"), items: [{ menu_item_id: "d1", name: "Butter Chicken", qty: 1, price_paise: 32000 }], total_paise: 32000, bill: { early_friend_paise: 0, to_pay_paise: 32000 } }]);
  await page.goto("/customer/");
  const slip = page.locator(".ui-slip").first();
  await expect(slip.getByText("Early friend gift")).toHaveCount(0);
  await expect(slip.locator(".ui-slip-total span")).toHaveText("₹320");
});

// Story #1332: the staff slips list the gift too, so the rider's To collect at door adds up.
test("TC A14.7 Rider Pick up (board RP3, story 1441): a first order with the gift shows To collect at door as the billed amount", async ({ page, context }) => {
  const net = await setup(context, page, [{ ...order("ready"), total_paise: 54000, bill: { early_friend_paise: 10000, to_pay_paise: 54000 }, rider_id: SESSION, customer_name: "Rahul Verma", customer_phone: "9876543210" }]);
  net.state.kitchens = [{ id: "k", name: "Tau Ka Dhaba", address: "C-4, Lajpat Nagar II", phone: "9876500000", pin_codes: ["110016"], open: true, active: true, opens_at: "10:00:00", closes_at: "22:00:00" }];
  await page.goto("/rider/");
  const slip = page.locator(".ui-slip").first();
  await expect(slip).toContainText("2Butter Chicken");
  await expect(slip.locator(".ks-sum b")).toHaveText("₹540");   // 640 − 100
});

test("TC A14.8 Kitchen, New and Cooking: the dishes show, no gift, price or amount", async ({ page, context }) => {
  const net = await setup(context, page, ["placed", "accepted"].map((st, i) => ({ ...order(st), id: `0${"fa"[i]}0f0f0f-1111-4222-8333-444444444444`, total_paise: 54000, bill: { early_friend_paise: 10000, to_pay_paise: 54000 } })));
  net.state.kitchen = "k-1";
  await page.goto("/kitchen/");
  for (const tab of ["New", "Cooking"]) {
    await page.locator(".ui-tabs").getByRole("button", { name: tab }).click();
    const slip = page.getByRole("region", { name: /^Order 0/ });
    await expect(slip).toContainText("Butter Chicken");
    for (const t of ["Early friend gift", "Rider collects", "₹"]) await expect(page.locator("main").getByText(t)).toHaveCount(0);
  }
});
