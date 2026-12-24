// Epic #2002 on the iPhone engine: the stars card saves on a tap (#1680), and Help us improve opens over You with its box (#2004).
import { test, expect } from "@playwright/test";
import { order, setup } from "./helpers";

test("WebKit: a tap on a star saves it and nothing says it failed (story 1680)", async ({ page, context }) => {
  const net = await setup(context, page, [{ ...order("delivered", "2020-01-01T11:00:00Z"), paid_by: "cash" }]);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "History" }).click();
  await page.getByRole("button", { name: /Butter Chicken/ }).click();
  const card = page.getByRole("region", { name: "How was it?" });
  await card.getByRole("group", { name: "Food" }).getByRole("button", { name: "4 of 5" }).click();
  await expect(card.getByRole("status")).toHaveText("");
  expect(net.calls.rpc.filter((c) => c.name === "rate_my_order_v1")).toHaveLength(1);
});

test("WebKit: Help us improve opens over You, the box takes words, Send thanks you (story 2004)", async ({ page, context }) => {
  const net = await setup(context, page);
  await page.goto("/customer/");
  await page.getByRole("button", { name: /^You: / }).click();
  await page.getByRole("button", { name: /^Help us improve/ }).click();
  const sheet = page.getByRole("dialog", { name: "Help us improve" });
  await sheet.getByLabel("How can we improve?").fill("Faster refunds");
  await sheet.getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("feedback-sent")).toContainText("Sent. Thank you.");
  expect(net.calls.feedback).toHaveLength(1);
});
