// Story #668 (layer D of #655; boards A1, A2, A3): the first question is where the food goes, not a pin code. The customer's own address is shown; the kitchen stays back-end.
import { test, expect, type Page } from "@playwright/test";
import { setup, shownHours } from "./helpers";

const NOMINATIM = { display_name: "B-12, Lajpat Nagar II, New Delhi, 110016, India", address: { house_number: "B-12", road: "Lajpat Nagar II", suburb: "Lajpat Nagar", city: "New Delhi", state: "Delhi", postcode: "110016", country: "India" } };
const ask = (page: Page) => page.getByRole("heading", { name: "Where does the food go?" });

test("S1 the first question is where the food goes, with two ways to answer", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await page.goto("/customer/");
  await expect(ask(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Search for my address" })).toBeVisible();   // story 1133: the path without location; the typed form is gone
  await expect(page.getByLabel("Pin code")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Hauz Khas Kitchen");
});

test("S2 with location allowed Use my location opens the pin map at the phone; Confirm, details and Save open the menu with the address on the bill; the kitchen is never named", async ({ page, context }) => {
  const net = await setup(context, page, [], { pin: null });
  await shownHours(page, net.state.kitchens[0]);   // story 2013: the menu's "Open till" line is read here
  net.state.geocode = { status: 200, body: { ok: true, address: "B-12, Lajpat Nagar II, Lajpat Nagar, New Delhi, Delhi", pin: "110016", locality: "Lajpat Nagar", town: "New Delhi" } };
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 28.5677, longitude: 77.2432 });
  await context.route("https://tiles.test/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64") }));
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Use my current location" }).click();
  await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm & proceed" }).click();
  await expect(page.getByRole("dialog", { name: "Address details" })).toContainText("B-12");   // the words of the pin, looked up on Confirm (story 1500)
  await page.getByLabel("House, street, colony, ward").fill("B-12, near the park gate");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByRole("button", { name: "Add Butter Chicken" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Hauz Khas Kitchen");   // the kitchen is back-end information
  await expect(page.getByText(/Open till/)).toBeVisible();
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  await page.getByRole("button", { name: /View bill/ }).click();
  await expect(page.getByRole("group", { name: "Serving at" })).toContainText(/near the park gate/);   // story 1532: the words, not a text box
});

test("S4 location not given: a true line says why (bug 1526), and Search for my address opens the search", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Use my current location" }).click();   // not allowed in this context; the page cannot tell a block from the switch (story 1995)
  await expect(page.getByRole("group", { name: "Your address" }).getByRole("status")).toContainText("Location is off or not allowed");
  await page.getByRole("button", { name: "Search for my address" }).click();
  await expect(page.getByRole("searchbox", { name: "Search an area or address" })).toBeVisible();
});
