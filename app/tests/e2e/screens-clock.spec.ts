// Story #2014: an accepted picture must not depend on how fast the page loads. The tracker reads the clock once when it
// mounts; with the clock running, a slow mount drew "21 sec ago" where the picture says 20. Here every server answer is
// held 800 ms, as a slow machine would, and the step must still draw the board's words.
import { test, expect } from "@playwright/test";
import { atNine, NINE, STEPS } from "./screensSteps";

test("story 2014: the tracker-rider-row step draws a fresh place on a slow load, never an old one", async ({ page, context }) => {
  await page.clock.install({ time: NINE }); atNine.add(page);
  await page.setViewportSize({ width: 412, height: 915 });
  // a page route runs before the helpers' context routes, so the hold comes first
  await page.route("**/rest/v1/**", async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.fallback(); });
  await STEPS["tracker-rider-row"](context, page, "/customer/");
  await expect(page.getByText("See him on the map", { exact: true })).toBeVisible();
});

// The eta-* steps read the clock too, but round up to the minute (etaView: Math.ceil): a slow load moves them only after
// a whole minute. Each step checks its own words ("25 min", "Waiting on the rider", "Working out the time").
for (const step of ["eta-big", "eta-late", "eta-working"] as const) {
  test(`story 2014: the ${step} step draws its words on a slow load`, async ({ page, context }) => {
    await page.clock.install({ time: NINE }); atNine.add(page);
    await page.setViewportSize({ width: 412, height: 915 });
    await page.route("**/rest/v1/**", async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.fallback(); });
    await STEPS[step](context, page, "/customer/");
  });
}
