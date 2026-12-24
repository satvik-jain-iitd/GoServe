// CR-0109 (24 Dec 2026): the first open. "Use my current location" finds the phone and opens the menu of the kitchen near it; the exact spot on the map and the door are asked from the bill.
import { expect, type Page } from "@playwright/test";

export async function firstOpenToMenu(page: Page) {
  await page.getByRole("button", { name: "Use my current location" }).click();
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible({ timeout: 10_000 });
}
/** On the bill: "Confirm on the map" opens the map at his place. */
export async function toMapFromBill(page: Page) {
  if (await page.getByRole("button", { name: "Add Butter Chicken" }).count()) await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  if (await page.getByLabel("Phone").count()) await page.getByLabel("Phone").fill("9876543210");
  await page.getByRole("button", { name: "Confirm on the map" }).click();
  await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm & proceed" })).toBeEnabled({ timeout: 10_000 });
}
/** The map's place is right; the door is written down and the bill stands again. */
export async function saveDoor(page: Page, house = "B-12, ground floor") {
  await page.getByRole("button", { name: "Confirm & proceed" }).click();
  await page.getByLabel("House, street, colony, ward").fill(house);
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
}
