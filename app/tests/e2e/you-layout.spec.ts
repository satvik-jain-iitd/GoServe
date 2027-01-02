import { test } from "@playwright/test";
import { expect } from "@playwright/test";
import { setup } from "./helpers";
import { youLayout } from "./youLayout";

for (const theme of ["day", "night"] as const) test(`S1 ${theme}: the Google row sits under the details card; Edit opens Save and Cancel inside the card (Pixel 7)`, async ({ page, context }) => youLayout(page, context, theme));

// Story 2068: Google off means no Google button on You (the owner, 1 Jan 2027).
test("story 2068: with Google off, You offers no Google sign-in", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.phoneUser = true;
  // No other way ready either (the welcome would let Google stand in): You still offers none, the customer is already in.
  Object.assign(net.state, { googleLogin: false, emailLogin: false, otpLogin: false });
  await page.goto("/customer/");
  await page.getByRole("button", { name: "You" }).click();
  await expect(page.getByRole("region", { name: "Delivery details" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("google-signin")).toHaveCount(0);
});
