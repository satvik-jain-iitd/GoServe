// Story #1871, design rule 30 (owner, 30 Nov 2026): no km for the customer anywhere. A distance tells the customer nothing; only minutes do.
// Every customer screen of the render list (docs/screens.txt, path /customer/) is opened in its state and its text is read: no number followed by km or m.
// CR-0097 (24 Dec 2026): his own saved and searched places say how far they are, on their small tile alone.
// The rider's own screens may still show km (rule 30), so only /customer/ is swept.
import { test, expect } from "@playwright/test";
import { NINE, STEPS, screens } from "./screensSteps";

const DISTANCE = /\d\s?k?m\b/;

for (const s of screens.filter((x) => x.path.startsWith("/customer"))) {
  test(`${s.name}: the customer sees no distance`, async ({ page, context }) => {
    await page.clock.install({ time: NINE });
    await page.setViewportSize({ width: s.width, height: s.height });
    await STEPS[s.step](context, page, s.path);
    const text = await page.evaluate(() => { document.querySelectorAll(".ui-chip-box").forEach((e) => e.remove()); return document.body.innerText; });   // CR-0097: the one exception, the small tile on the customer's own places
    expect(text.match(DISTANCE)?.[0] ?? null, text).toBeNull();
  });
}
