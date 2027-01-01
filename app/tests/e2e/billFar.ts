// Story 1548, rule 11: the Bill and You say that the delivery place is far from the phone ("You are far from this address", in yellow above the row; how it looks: locked/bill.spec.ts).
// It shows past the far distance (2 km), from the phone's last known place: opening the Bill does not read the phone again. Rule 30: no km. Run by Chromium (bill-far.spec.ts) and by WebKit (bill-far.webkit.spec.ts).
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { asked, comeBack, phoneLoc, setLoc, setup, whereBox, type Loc } from "./helpers";

const HOME = { id: "h1", label: "Home", address: "Z-900, Sample Garden Colony, Sampletown", house: "Z-900", pin_code: "110016", lat: 28.5677, lng: 77.2432, last_used_at: "2026-11-05T10:00:00Z" };
const AT_HOME = { latitude: HOME.lat, longitude: HOME.lng };
const AWAY = { latitude: 28.6139, longitude: 77.209 };   // about 6 km from Home
const ONE_KM = { latitude: 28.5767, longitude: 77.2432 };   // about 1 km from Home
const row = (page: Page) => page.getByRole("group", { name: "Serving at" });
const line = (page: Page) => page.locator(".ui-tell").filter({ hasText: "You are far from this address" });
const label = (page: Page) => row(page).getByText("Serving at", { exact: true });   // the small label; the row's own name (aria-label) is "Serving at" too
const homePlace = { address: HOME.address, pin: HOME.pin_code, lat: HOME.lat, lng: HOME.lng, house: "", landmark: "", confirmed: true, id: HOME.id as string | null };

// This phone holds a place and a dish on the bill. step "bill": the app opens on the Bill, as after a reload there.
async function open(context: BrowserContext, page: Page, loc: Loc, { step = "bill", place = homePlace, rows = [HOME] as object[] } = {}) {
  const net = await setup(context, page, [], { pin: null });
  net.state.addresses = rows;
  await context.addInitScript(([p, s]) => {
    if (window.localStorage.getItem("gs-place")) return;
    window.localStorage.setItem("gs-place", JSON.stringify(p)); window.localStorage.setItem("gs-pin", (p as { pin: string }).pin);
    window.localStorage.setItem("gs-draft", JSON.stringify({ step: s, cart: { d1: 1 }, address: (p as { address: string }).address, name: "", phone: "9876543210" }));
  }, [place, step] as const);
  await phoneLoc(page, loc);
  await page.goto("/customer/");
  return net;
}
export function billFar() {
  test("The Bill knows I am far: my delivery place is far from my phone, I open the Bill, and the delivery row says it is far from my current location", async ({ page, context }) => {
    const net = await open(context, page, { perm: "granted", pos: AWAY }, { step: "menu" });
    await whereBox(page).getByRole("button", { name: "Use another address" }).click();   // far from Home: Home is my answer
    await page.getByRole("button", { name: "Serve at Home" }).click();
    const asks = await asked(page);
    await page.getByRole("button", { name: /View bill/ }).click();
    await expect(row(page)).toContainText(HOME.address);
    await expect(line(page)).toBeVisible();
    await expect(page.getByText(/current address/i)).toHaveCount(0);   // "current location" is the phone's place; these words are used nowhere
    expect(await asked(page)).toBe(asks);   // the Bill did not read the phone again
    expect(net.calls.geocode).toHaveLength(0);
    await expect(page.getByRole("button", { name: /Place order/ })).toBeEnabled();   // the line is a fact, not a stop
  });

  test("Within the far distance (about 1 km from my place): the Bill has no line", async ({ page, context }) => {
    await open(context, page, { perm: "granted", pos: ONE_KM });
    await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
    await expect.poll(() => asked(page)).toBe(1);
    await page.waitForTimeout(300);
    await expect(line(page)).toHaveCount(0);
  });

  test("The phone's place cannot be read: the Bill has no line, and it does not ask the phone", async ({ page, context }) => {
    await open(context, page, { perm: "prompt", pos: "never" });
    await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(line(page)).toHaveCount(0);
    await expect(label(page)).toBeVisible();
    expect(await asked(page)).toBe(0);
  });

  test("A place that is not a saved address, far from my phone: the Bill says how far it is too", async ({ page, context }) => {
    await open(context, page, { perm: "granted", pos: AWAY }, { place: { ...homePlace, address: "12B, Sample Garden Colony", id: null }, rows: [] });
    await expect(row(page)).toContainText("12B, Sample Garden Colony");
    await expect(line(page)).toBeVisible();
  });

  test("The You page: far from my place, the line above its Serving at row says it", async ({ page, context }) => {
    await open(context, page, { perm: "granted", pos: AT_HOME });
    await expect(page.getByRole("heading", { name: "Your bill" })).toBeVisible();
    await page.getByRole("button", { name: "Back to menu" }).click();
    await page.getByRole("button", { name: /^You: / }).click();
    await expect(row(page)).toContainText(HOME.address);
    await expect(label(page)).toBeVisible();
    await setLoc(page, { perm: "granted", pos: AWAY });
    await comeBack(page);
    await expect(line(page)).toBeVisible();
    await expect(label(page)).toBeVisible();
  });
}
