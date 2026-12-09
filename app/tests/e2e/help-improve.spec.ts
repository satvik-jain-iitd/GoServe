// Story #2004 (epic #2002, owner 7 Dec 2026, frame fbv1 3): You has "Help us improve". One free box over the You screen, no list, no order tied,
// up to 500 letters, saved with feedback_save_v3 and one id per note. Kitchen, rider and admin keep their own sheet with its list.
import { test, expect, type Page } from "@playwright/test";
import { order, setup } from "./helpers";

const you = (page: Page) => page.getByRole("button", { name: /^You: / });
const sheet = (page: Page) => page.getByRole("dialog", { name: "Help us improve" });
const box = (page: Page) => sheet(page).getByLabel("How can we improve?");
const saves = (net: Awaited<ReturnType<typeof setup>>) => net.calls.rpc.filter((c) => c.name === "feedback_save_v3");

async function openSheet(context: Parameters<typeof setup>[0], page: Page, orders: object[] = []) {
  const net = await setup(context, page, orders);
  await page.goto("/customer/");
  if (orders.length) await page.getByRole("button", { name: "Back to menu" }).click();   // a live order opens its tracker first
  await you(page).click();
  await page.getByRole("button", { name: /^Help us improve/ }).click();
  await expect(sheet(page)).toBeVisible();
  return net;
}

test("AC-1 the row and the sheet read as in the frame: one box, its hint, no list, Close left and Send right", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await you(page).click();
  await expect(page.getByRole("button", { name: /^Help us improve/ })).toContainText("Tell us what to fix or add. We read every note.");
  await page.getByRole("button", { name: /^Help us improve/ }).click();
  await expect(box(page)).toHaveAttribute("placeholder", "Write anything. We read every note.");
  await expect(box(page)).toHaveAttribute("maxlength", "500");
  await expect(sheet(page).locator("select")).toHaveCount(0);
  const [close, send] = await Promise.all([sheet(page).getByRole("button", { name: "Close" }).boundingBox(), sheet(page).getByRole("button", { name: "Send" }).boundingBox()]);
  expect(close!.x).toBeLessThan(send!.x);
});

test("AC-2 the sheet opens over You; Close and the phone's Back leave You showing", async ({ page, context }) => {
  await openSheet(context, page);
  await sheet(page).getByRole("button", { name: "Close" }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Help us improve/ })).toBeVisible();
  await page.getByRole("button", { name: /^Help us improve/ }).click();
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Help us improve/ })).toBeVisible();
});

test("AC-3 a sent note has no order, also when an order is live; it carries one note id; the thank-you card shows over You", async ({ page, context }) => {
  const net = await openSheet(context, page, [order("preparing")]);
  await box(page).fill("Show the rider on a map");
  await sheet(page).getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("feedback-sent")).toContainText("Sent. Thank you.");
  const b = saves(net)[0].body;
  expect([b.p_role, b.p_order, b.p_doing, b.p_text]).toEqual(["customer", null, "other", "Show the rider on a map"]);
  expect(b.p_note).toMatch(/^[0-9a-f-]{36}$/);
  await expect(page.getByRole("button", { name: /^Help us improve/ })).toBeVisible();
});

test("AC-4 an empty Send shows the line and sends nothing; Send is never grey", async ({ page, context }) => {
  const net = await openSheet(context, page);
  await expect(sheet(page).getByRole("button", { name: "Send" })).toBeEnabled();
  await sheet(page).getByRole("button", { name: "Send" }).click();
  await expect(sheet(page).getByRole("alert")).toHaveText("Write a few words first.");
  expect(saves(net)).toHaveLength(0);
});

test("AC-5 a note kept on the phone goes once, with the same note id, when the phone is back online", async ({ page, context }) => {
  const net = await openSheet(context, page);
  net.state.feedbackDown = true;
  await box(page).fill("Dark mode please");
  await sheet(page).getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("feedback-sent")).toContainText("Saved on this phone.");
  net.state.feedbackDown = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => net.calls.feedback.length).toBe(1);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("gs-feedback-queue"))).toBeNull();
});

test("AC-6 Hindi words and emoji go as typed", async ({ page, context }) => {
  const net = await openSheet(context, page);
  const words = "खाना गरम था 🙏 thank you";
  await box(page).fill(words);
  await sheet(page).getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  expect(saves(net)[0].body.p_text).toBe(words);
});

// Design review CR-0010 (owner, 10 Dec 2026): every field's edge at rest is already the outline (brand) colour, so a tap shows as the edge growing from 1 to 2 px.
test("the typed box: its own border is the brand colour and grows to 2 px when tapped, and keeps its size", async ({ page, context }) => {
  await openSheet(context, page);
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);   // the sheet has slid in
  const before = await box(page).boundingBox();
  const idle = await box(page).evaluate((e) => getComputedStyle(e).borderTopWidth);
  await box(page).focus();
  const on = await box(page).evaluate((e) => getComputedStyle(e).borderColor);
  const brand = await page.evaluate(() => { const d = document.createElement("div"); d.style.color = "var(--gs-action)"; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
  expect(idle).toBe("1px");
  expect(await box(page).evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe("2px");
  expect(on).toBe(brand);
  expect(await box(page).boundingBox()).toEqual(before);
});
