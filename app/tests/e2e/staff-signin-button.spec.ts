// Story 882, boards K-SignIn, R-SignIn and A-SignIn: the staff sign-in screens draw the big, filled, full-width Google button, as the customer welcome does.
import { test, expect } from "@playwright/test";
import { setup } from "./helpers";

for (const [app, path] of [["kitchen", "/kitchen/"], ["rider", "/rider/"], ["admin", "/admin/"]] as const) {
  test(`S${app === "kitchen" ? 1 : app === "rider" ? 2 : 3} the ${app} sign-in button is filled and as wide as its column`, async ({ page, context }) => {
    const net = await setup(context, page, [], { guest: true });
    net.state.rider = null;   // the rider app opens its sign-in only when this account has no rider row
    await page.goto(path);
    const button = page.getByTestId("google-signin");
    await expect(button).toBeVisible();
    const look = await button.evaluate((el) => {
      const b = el.getBoundingClientRect();
      const p = (el.parentElement as HTMLElement).getBoundingClientRect();
      return { fill: getComputedStyle(el).backgroundColor, width: b.width, column: p.width, height: b.height };
    });
    expect(look.fill, "filled, not transparent").not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(look.width, "as wide as its column").toBeGreaterThanOrEqual(look.column - 1);
    expect(look.height, "a big tap target").toBeGreaterThanOrEqual(56);
  });
}

// Epic #1953 (S14), owner, 6 Dec 2026: the mobile and email ways are for the customer app only. Staff sign in with Google, whatever the switches say.
for (const [app, path] of [["kitchen", "/kitchen/"], ["rider", "/rider/"], ["admin", "/admin/"]] as const) {
  test(`S14 the ${app} sign-in shows only Google, also with the mobile and email switches on`, async ({ page, context }) => {
    const net = await setup(context, page, [], { guest: true });
    net.state.rider = null;
    net.state.otpLogin = true; net.state.emailLogin = true; net.state.otpReady = true;
    await page.goto(path);
    await expect(page.getByTestId("google-signin")).toBeVisible();
    await expect(page.getByRole("button")).toHaveCount(1);
    await expect(page.getByText(/mobile|email|password|code/i)).toHaveCount(0);
  });
}
