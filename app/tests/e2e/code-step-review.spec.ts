// Review of SCREEN-004 (owner, 10 Dec 2026): cards CR-0013, CR-0014, CR-0015 and CR-0016 of the change document.
// CR-0013: when the code step opens the cursor waits in box 1; a box with the cursor shows 2 px of --md-primary and no browser ring.
// CR-0014: the sixth digit (typed, pasted or filled from the SMS) checks the code at once; Verify stays for a second try; a failed check is never sent again by itself.
// CR-0015: "Change number" and "Resend code" keep their look and get a 48 px touch area centred on their words.
// CR-0016: while the code is checked, "Verify" keeps its word and green fill and shows the bar of CR-0007; the boxes and the row rest at 50%; a screen reader hears "Checking code".
import { test, expect, type Page } from "@playwright/test";
import { signinSetup, slip, toCode, typeCode } from "./signin-steps";

const night = (page: Page) => page.context().addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* storage off */ } });
const token = (page: Page, name: string) => page.evaluate((n) => { const p = document.createElement("i"); p.style.color = `var(${n})`; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }, name);
const held = (ms: number) => ({ verify: { status: 200, body: { ok: true, linked: true, phone: "919876543210" }, delayMs: ms } });
const values = (page: Page) => slip(page).locator(".otp-boxes input").evaluateAll((i) => i.map((x) => (x as HTMLInputElement).value).join(""));

for (const theme of ["day", "night"] as const) {
  test(`CR-0013 ${theme}: the code step opens with the cursor in box 1, shown by the app's 2 px edge and no ring`, async ({ page, context }) => {
    if (theme === "night") await night(page);
    await signinSetup(context, page);
    await toCode(page);
    const first = page.getByLabel("Digit 1");
    await expect(first).toBeFocused();
    const look = await first.evaluate((i) => { const s = getComputedStyle(i); return { color: s.borderTopColor, width: s.borderTopWidth, outline: s.outlineStyle, ac: (i as HTMLInputElement).autocomplete }; });
    expect(look).toEqual({ color: await token(page, "--md-primary"), width: "2px", outline: "none", ac: "one-time-code" });
    const second = await page.getByLabel("Digit 2").evaluate((i) => getComputedStyle(i).borderTopWidth);
    expect(second).toBe("1px");   // a box without the cursor keeps its edge at rest
    const sizes = await slip(page).locator(".otp-boxes input").evaluateAll((i) => i.map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)].join("x"); }));
    expect(new Set(sizes).size).toBe(1);   // the 2 px edge moves nothing: every box keeps one size
  });
}

test("CR-0014 the sixth typed digit checks the code once, with no tap", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, held(1500));
  await toCode(page);
  await typeCode(page, "48291");
  await page.waitForTimeout(300);
  expect(c.verifies).toEqual([]);   // five digits send nothing
  await page.getByLabel("Digit 6").pressSequentially("3");
  await expect.poll(() => c.verifies).toEqual([{ phone: "9876543210", code: "482913" }]);
  await expect(slip(page)).toHaveCount(0);
  expect(c.verifies.length).toBe(1);
});

test("CR-0014 the phone's SMS fill (six digits into box 1) checks the code once", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, held(800));
  await toCode(page);
  await page.getByLabel("Digit 1").fill("482913");
  expect(await values(page)).toBe("482913");
  await expect(slip(page)).toHaveCount(0);
  expect(c.verifies).toEqual([{ phone: "9876543210", code: "482913" }]);
});

test("CR-0014 a failed check is not sent again by itself; Verify sends the second try", async ({ page, context }) => {
  const { c } = await signinSetup(context, page, {}, { verify: { status: 502, body: { ok: false, error: "otp_unavailable" } } });
  await toCode(page);
  await typeCode(page, "482913");
  await expect(slip(page).getByRole("alert")).not.toHaveText("");
  await page.waitForTimeout(1500);
  expect(c.verifies.length).toBe(1);
  expect(await values(page)).toBe("482913");   // the code stays for the second try
  const verify = slip(page).getByRole("button", { name: "Verify" });
  await expect(verify).toBeEnabled();
  await verify.click();
  await expect.poll(() => c.verifies.length).toBe(2);
});

test("CR-0015 Change number and Resend code act on a tap 2 px outside their 44 px boxes; the look and the row stay", async ({ page, context }) => {
  await page.clock.install();
  const { c } = await signinSetup(context, page);
  await toCode(page);
  await page.clock.runFor(31_000);
  const resend = slip(page).getByRole("button", { name: "Resend code" });
  await expect(resend).toBeEnabled();
  const links = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".otp-boxes + .ui-code-row .ui-link")].map((e) => {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2;
    const hit = (y: number) => document.elementFromPoint(x, y) === e;
    return { words: (e.textContent || "").trim(), h: Math.round(r.height), above: hit(r.top - 1.5), below: hit(r.bottom + 1.5), past: hit(r.top - 3) || hit(r.bottom + 3) };
  }));
  expect(links).toEqual([
    { words: "Change number", h: 44, above: true, below: true, past: false },
    { words: "Resend code", h: 44, above: true, below: true, past: false },
  ]);
  const box = await page.getByLabel("Digit 1").boundingBox();
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("aria-label"), { x: box!.x + box!.width / 2, y: box!.y + box!.height - 1 })).toBe("Digit 1");   // a tap on a box is the box's
  const r = (await resend.boundingBox())!;
  await page.mouse.click(r.x + r.width / 2, r.y - 1.5);   // the new edge of the area
  await expect.poll(() => c.sends.length).toBe(2);
  const change = (await slip(page).getByRole("button", { name: "Change number" }).boundingBox())!;
  await page.mouse.click(change.x + change.width / 2, change.y + change.height + 1.5);
  await expect(slip(page).getByRole("heading", { name: "Where do we reach you?" })).toBeVisible();
});

test("CR-0016 while the code is checked: Verify keeps its word and fill, the bar shows, the boxes and the row rest at 50%", async ({ page, context }) => {
  await signinSetup(context, page, {}, { verify: { status: 422, body: { ok: false, error: "wrong_code", message: "That code is not right." }, delayMs: 2000 } });
  await toCode(page);
  const verify = slip(page).getByRole("button", { name: "Verify" });
  await typeCode(page, "12345");
  const box = await verify.boundingBox();
  await page.getByLabel("Digit 6").pressSequentially("6");
  await expect(verify).toHaveAttribute("aria-busy", "true", { timeout: 100 });
  await expect(verify).toHaveText("Verify");
  await expect(verify).toBeEnabled();
  expect(await verify.evaluate((b) => getComputedStyle(b).backgroundColor)).toBe(await token(page, "--md-primary"));
  expect(await verify.boundingBox()).toEqual(box);
  const bar = slip(page).locator(".ui-btn .ui-busy-bar");
  await expect(bar).toHaveCount(1);
  await expect.poll(async () => (await bar.boundingBox())?.width ?? 0).toBeGreaterThan(20);
  await expect.poll(() => page.locator(".otp-boxes").evaluate((e) => getComputedStyle(e).opacity)).toBe("0.5");
  await expect.poll(() => page.locator(".otp-boxes + .ui-code-row").evaluate((e) => getComputedStyle(e).opacity)).toBe("0.5");
  await expect(page.getByRole("status").filter({ hasText: "Checking code" })).toHaveCount(1);
  await expect(slip(page)).not.toContainText("Checking…");
  // a wrong code: the bar goes, the boxes empty and wake, the cursor goes back to box 1
  await expect(slip(page).getByRole("alert")).toHaveText("That code is not right.");
  await expect(bar).toHaveCount(0);
  await expect(verify).not.toHaveAttribute("aria-busy", /.*/);
  expect(await values(page)).toBe("");
  await expect(page.getByLabel("Digit 1")).toBeFocused();
  await expect.poll(() => page.locator(".otp-boxes").evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
  await expect(page.getByRole("status").filter({ hasText: "Checking code" })).toHaveCount(0);
});

test("CR-0016 reduce motion: the bar stands at 90% of Verify", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signinSetup(context, page, {}, held(2000));
  await toCode(page);
  await typeCode(page, "123456");
  const bar = slip(page).locator(".ui-btn .ui-busy-bar");
  await expect(bar).toHaveCount(1);
  const [b, inner] = [await bar.boundingBox(), await slip(page).getByRole("button", { name: "Verify" }).evaluate((e) => e.clientWidth)];   // 90% of the button inside its edge
  expect(Math.abs(b!.width - inner * 0.9)).toBeLessThan(1);
});

test("CR-0016 a new code being sent is not a check: Verify shows no bar and stays off until the code is back", async ({ page, context }) => {
  await page.clock.install();
  const { c } = await signinSetup(context, page, {}, { send: { status: 200, body: { ok: true, expires_in_s: 600 } } });
  await toCode(page);
  await page.clock.runFor(31_000);
  c.send = { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 1500 };
  await slip(page).getByRole("button", { name: "Resend code" }).click();
  const verify = slip(page).getByRole("button", { name: "Verify" });
  await expect(verify).toBeDisabled();
  expect(await verify.textContent()).toBe("Verify");   // read while the send runs: "Checking…" is gone from this step
  await expect(slip(page).locator(".ui-busy-bar")).toHaveCount(0);
  await expect.poll(() => c.sends.length).toBe(2);
});
