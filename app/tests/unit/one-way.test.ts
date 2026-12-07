// Story #485: one way to do a thing, never two (owner, 27 Oct). A delivered order's slip has one button, "See the menu". Story #660 (owner's mark E.7, 28 Oct): a cancelled order, and only that, offers "Order again". Story #977 (owner, 8 Nov, board H1): a delivered slip in History offers "Order again" as well, and that is the one reorder path in the code (reorderCart).
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const files = walk(resolve(__dirname, "../../src")).filter((f) => /\.(ts|tsx)$/.test(f));

describe("one way to order", () => {
  it("no Order again text, no orderAgain code, no reorder button anywhere in the app source", () => {
    const ALLOWED = ["App.tsx", "OrdersScreen.tsx", "cart.ts", "area.ts"];   // story #977: the one function behind it (App.tsx: a comment about reading an order again; story 1676: the order page has no Order again; story 1738 puts the button on the History list); story #1162: area.ts holds the sentence "Order again from 6:00 pm." on a closed menu (owner's words, a line, not a button)
    for (const f of files.filter((f) => !ALLOWED.some((a) => f.endsWith(a)))) expect(readFileSync(f, "utf8"), f).not.toMatch(/order again|orderAgain|reorder/i);
    expect(readFileSync(resolve(__dirname, "../../src/screens/OrdersScreen.tsx"), "utf8")).toMatch(/Order again/);   // story 1738: the one place for the button is the History row
  });
  it("stories 1658, 1745: the placed screen's main button for a delivered or cancelled order reads Share feedback (story 2003: a link to the form); the slip has no Order again", () => {
    const placed = readFileSync(resolve(__dirname, "../../src/screens/PlacedScreen.tsx"), "utf8");
    expect(placed).toMatch(/>Share feedback<\/a>/);
    expect(placed).not.toMatch(/order again|See the menu/i);
  });
});
