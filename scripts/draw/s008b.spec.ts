// SCREEN-008 probes on the BUILT app: a kitchens read that hangs, and Try again with no internet. Not part of the repo.
import { test, type Page, type Route } from "@playwright/test";
import { setup, phoneLoc } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s008"; const F = `${OUT}/facts.json`; const facts = JSON.parse(fs.readFileSync(F, "utf8")); const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const NOMI = { address: { road: "Lajpat Nagar II", city: "New Delhi", state: "Delhi", postcode: "110016", country: "India" } };
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
async function toSave(page: Page, context: import("@playwright/test").BrowserContext) {
  await setup(context, page, [], { pin: null });
  await context.route("https://nominatim.openstreetmap.org/reverse**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(NOMI) }));
  await phoneLoc(page, { perm: "granted", pos: { latitude: 28.5677, longitude: 77.2432 } });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Use my current location" }).click();
  const confirm = page.getByRole("button", { name: "Confirm & proceed" }); await confirm.waitFor(); await page.waitForTimeout(600); await confirm.click();
  await page.getByLabel("House, street, colony, ward").fill("B-12, ground floor");
}
const see = (page: Page) => page.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, " ").slice(0, 220), buttons: [...document.querySelectorAll("button")].map((x) => (x.textContent || "").trim() + (x.disabled ? " (off)" : "")).filter(Boolean).slice(0, 6), live: [...document.querySelectorAll('[role="status"],[role="alert"]')].map((e) => e.getAttribute("role") + ": " + (e.textContent || "").trim().slice(0, 80)).filter((s) => !/: $/.test(s)) }));
test("the kitchens read hangs for 20 s", async ({ page, context }) => {
  test.setTimeout(90000); await toSave(page, context);
  await page.route("https://test.supabase.co/rest/v1/kitchens**", async () => { await new Promise(() => undefined); });
  await page.getByRole("button", { name: "Save address" }).click(); await page.getByRole("heading", { name: "Finding your kitchen" }).waitFor();
  const r: Record<string, unknown> = {}; for (const s of [5, 12, 20]) { await page.waitForTimeout((s - (s === 5 ? 0 : s === 12 ? 5 : 12)) * 1000); r[`at${s}s`] = await see(page); }
  await page.screenshot({ path: `${OUT}/008c-hang-20s.png` }); facts.kitchenHang = r; save();
});
test("no internet: Try again while it is still down, then back up", async ({ page, context }) => {
  test.setTimeout(120000); await toSave(page, context); let fail = true; let reads = 0;
  await page.route("https://test.supabase.co/rest/v1/kitchens**", async (route: Route) => { reads++; if (fail) await route.abort("internetdisconnected"); else await route.fallback(); });
  const t0 = Date.now(); await page.getByRole("button", { name: "Save address" }).click(); await page.locator(".ui-loc-note").waitFor({ timeout: 30000 }); const firstMs = Date.now() - t0; const firstReads = reads;
  const t1 = Date.now(); await page.getByRole("button", { name: "Try again" }).click(); await page.waitForTimeout(500); const at05 = await see(page); await page.screenshot({ path: `${OUT}/008b-try-again-05.png` });
  await page.locator(".ui-loc-note").waitFor({ timeout: 40000 }).catch(() => undefined); const backMs = Date.now() - t1; const again = await see(page);
  fail = false; const t2 = Date.now(); await page.getByRole("button", { name: "Try again" }).click().catch(() => undefined); await page.getByRole("heading", { name: "Menu" }).waitFor({ timeout: 30000 }).catch(() => undefined);
  facts.noNetFlow = { firstMs, firstReads, at05, backMs, again, okMs: Date.now() - t2, end: await see(page) }; save();
});
