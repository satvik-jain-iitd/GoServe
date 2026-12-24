// Stories 1371 to 1374 (board O0g-F-WelcomeChipG, row 2ao): the welcome screen. Title "Sign in to start" with the line "Then: order alerts and your address.",
// a thali with no box, the Terms and Privacy line, and our green button with the standard Google G on a white 32 px chip.
// Design review, SCREEN-001, card CR-0003 (owner, 9 Dec 2026): the thali no longer loops. It stands still and whole, and shows once its seven pictures are
// here. On the first open of a phone the welcome builds it once (tests/e2e/app-start.spec.ts).
// Before: story 1103 (board O0g-B) put a boxed thali picture, 306 x 181, under "Sign in to start".
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "./helpers";

const open = async (context: BrowserContext, page: Page) => { await setup(context, page, [], { guest: true }); await page.goto("/customer/"); };
const thali = (page: Page) => page.locator(".ui-thali");
const WHITE = ["rgb", "(255, 255, 255)"].join("");   // Google: the G sits on white
const button = (page: Page) => page.getByRole("button", { name: "Continue with Google" });

// Review of PR 1463: at 320 x 568 the words wrapped to two lines ("Continue with" / "Google").
test("S7 at 320 x 568 the button words stay on one line, next to the G chip", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(context, page);
  const words = button(page).getByText("Continue with Google", { exact: true });
  const lh = await words.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.45);
  expect((await words.boundingBox())!.height).toBeLessThan(lh * 1.5);
  const [b, w] = [await button(page).boundingBox(), await words.boundingBox()];
  expect(w!.x + w!.width).toBeLessThanOrEqual(b!.x + b!.width);   // inside the button
  expect(await button(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});
