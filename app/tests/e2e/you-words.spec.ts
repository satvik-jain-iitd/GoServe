// Story #661 (copy audit G.11, H.3, H.4, J.3): the words on You and in the Feedback sheet, and the contact address on the legal pages.
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";

const openSheet = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("gs-feedback")));

test("S1 the Help us improve row says what happens on tap (epic 2002; before: Send feedback, story 661)", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await page.getByRole("button", { name: "You" }).click();
  await expect(page.getByText("Tell us what to fix or add. We read every note.")).toBeVisible();
});

test("S2 the customer's sheet has no list, only the one box (epic 2002; before: four customer choices, story 661)", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await openSheet(page);
  await expect(page.getByLabel("How can we improve?")).toBeVisible();
  await expect(page.getByLabel("What were you doing?")).toHaveCount(0);
  await expect(page.getByText("Add a screenshot (optional)")).toHaveCount(0);   // #1751: words only
});

test("S3 the kitchen app keeps the full list with nothing picked", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.kitchen = "k-1";
  await page.goto("/kitchen/");
  await openSheet(page);
  const pick = page.getByLabel("What were you doing?");
  expect(await pick.locator("option").allTextContents()).toEqual(["", "Ordering", "Cooking", "Delivering", "Watching ops", "Installing", "Other"]);
  await expect(pick).toHaveValue("");
});

test("S4 a customer's note goes out as kind other, with no pick (epic 2002; before: the customer's pick, story 661)", async ({ page, context }) => {
  const net = await setup(context, page);
  await page.goto("/customer/");
  await openSheet(page);
  await page.getByLabel("How can we improve?").fill("The bill looks wrong");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("feedback-sent")).toBeVisible();
  expect(net.calls.feedback[0].body).toMatchObject({ p_doing: "other" });
});

test("S5 the privacy and terms pages carry the new contact address", async ({ page }) => {
  for (const path of ["/privacy/", "/terms/"]) {
    await page.goto(path);
    await expect(page.locator("body")).toContainText("support@justgoserve.com");   // CR-0155, CR-0156: one address for everything
    await expect(page.locator("body")).not.toContainText("avinturetech@gmail.com");
    await expect(page.locator("body")).not.toContainText("klickbae8yt@gmail.com");
  }
});
