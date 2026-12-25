// Story #485: one way to do a thing, never two (owner, 27 Oct). A delivered order's slip has one button, "See the menu". Story #660 (owner's mark E.7, 28 Oct): a cancelled order, and only that, offers "Order again". Story #977 (owner, 8 Nov, board H1): a delivered slip in History offers "Order again" as well, and that is the one reorder path in the code (reorderCart).
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const files = walk(resolve(__dirname, "../../src")).filter((f) => /\.(ts|tsx)$/.test(f));

// CR-0103 (24 Dec 2026): after the words of a finished order are sent, the bar offers Order again beside Call support; it is the same one function as the History row's.
describe("one way to order", () => {
  it("one function puts an old order on the bill: the History row and the end of an order use it, nothing else", () => {
    const ALLOWED = ["App.tsx", "OrdersScreen.tsx", "PlacedScreen.tsx", "cart.ts", "area.ts"];
    for (const f of files.filter((f) => !f.includes("/brain/") && !ALLOWED.some((a) => f.endsWith(a)))) expect(readFileSync(f, "utf8"), f).not.toMatch(/order again|orderAgain|reorder/i);
    const app = readFileSync(resolve(__dirname, "../../src/App.tsx"), "utf8");
    expect(app.match(/async function orderAgain/g)).toHaveLength(1);
  });
});
