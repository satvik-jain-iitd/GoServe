// Story (canvas audit, 29 Oct 2026, boards F1 and F3): the Feedback sheet is built from the design system (ui-sheet, ui-btn, ui-field), not the old
// sheet-back, btn and demobar classes. The words are unchanged. The sending itself is tested in feedback.spec.ts.
import { test, expect } from "@playwright/test";
import { scan, setup } from "./helpers";

test("S2 the words are the boards' words and the sheet has no serious contrast or role violation", async ({ page, context }) => {
  await setup(context, page);
  await page.goto("/customer/");
  await page.getByRole("button", { name: /^You: / }).click();
  await page.getByRole("button", { name: /^Help us improve/ }).click();
  const sheet = page.getByRole("dialog", { name: "Help us improve" });
  await expect(sheet.getByLabel("How can we improve?")).toBeVisible();   // story 2004: one box, no list
  await expect(sheet.getByLabel("What were you doing?")).toHaveCount(0);
  await expect(sheet.getByLabel("Add a screenshot (optional)")).toHaveCount(0);   // #1751: words only
  expect(await scan(page)).toEqual([]);
});

test("S3 story 2004 AC-7: the kitchen's sheet is still Feedback, with What happened and its list", async ({ page, context }) => {
  const net = await setup(context, page);
  net.state.kitchen = "k-1";
  await page.goto("/kitchen/");
  await page.evaluate(() => window.dispatchEvent(new Event("gs-feedback")));   // the kitchen's Send feedback row does the same
  const sheet = page.getByRole("dialog", { name: "Feedback" });
  await expect(sheet.getByLabel("What happened?")).toBeVisible();
  await expect(sheet.getByLabel("What were you doing?")).toBeVisible();
});
