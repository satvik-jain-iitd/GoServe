// SCREEN-002: the pressed state of a button, read from the running page (untouched build).
import { test } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const F = "/home/claude/work/review/s002/facts.json";
test("pressed button", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181" }); const page = await context.newPage();
  await signinSetup(context, page, { size: { width: 412, height: 915 } }); await page.goto("/customer/"); const b = page.getByRole("button", { name: "Continue with email" }); await b.waitFor();
  const box = (await b.boundingBox())!; const read = () => b.evaluate((e) => { const cs = getComputedStyle(e); return { transform: cs.transform, transition: cs.transition, w: Math.round(e.getBoundingClientRect().width * 10) / 10 }; });
  const rest = await read(); await page.mouse.move(box.x + 50, box.y + 28); await page.mouse.down(); await page.waitForTimeout(60); const mid = await read(); await page.waitForTimeout(200); const down = await read();
  await page.mouse.move(5, 5); await page.mouse.up(); await page.waitForTimeout(250); const after = await read();
  const facts = JSON.parse(fs.readFileSync(F, "utf8")); facts.press = { rest, at60ms: mid, held: down, released: after }; fs.writeFileSync(F, JSON.stringify(facts, null, 1)); console.log(JSON.stringify(facts.press)); await context.close();
});
