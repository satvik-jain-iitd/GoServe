// Story 1999 (epic 1986): one standard waiting screen, the owner's frame A ("A everywhere", 6 Dec 2026): the pin in the centre, a thin line going round it.
// Scope cut by the owner the same evening: whole-screen waits only; a part of a screen that loads stays as it is.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Waiting } from "../../src/ui";

const src = (f: string) => readFileSync(resolve(__dirname, "../../src", f), "utf8");
const css = src("ui/ui.css");

describe("the waiting screen (story 1999)", () => {
  it("Given a whole screen waits, when it shows, then only the pin and its ring show, named for screen readers", () => {
    const html = renderToStaticMarkup(createElement(Waiting));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading"');
    expect(html.match(/<svg/g)).toHaveLength(2);   // the ring and the pin, nothing else
    expect(html).toMatch(/width="132"/);
    expect(html).toMatch(/width="44"/);
    expect(html).not.toMatch(/ui-skel/);
  });

  it("Given the board, when the ring turns, then one turn takes about 1 s, linear, and with reduce motion it does not turn", () => {
    expect(css).toMatch(/\.ui-wait-arc\s*\{[^}]*animation:\s*ui-turn 1s linear infinite/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{[^}]*\.ui-wait-arc\s*\{[^}]*animation:\s*ui-fade/);
    expect(css).toMatch(/\.ui-wait\s*\{[^}]*background:\s*var\(--gs-cream\)/);
  });

  // Whole screen: the screen has nothing else to show yet. Part: one box on a screen that already shows the rest.
  const WHOLE = ["App.tsx", "screens/OrdersScreen.tsx", "screens/KitchenGate.tsx", "screens/KitchenScreen.tsx",
    "screens/RiderGate.tsx", "screens/AdminNumbers.tsx"];
  it("Given a whole screen waits, when the app renders it, then no full-screen skeleton is used there", () => {
    for (const f of WHOLE) {
      expect(src(f), f).toMatch(/<Waiting( of="[a-z]+")? \/>/);
      expect(src(f), f).not.toMatch(/<div className="ui-pad"><Skeleton/);
    }
    expect(src("screens/MenuScreen.tsx")).toMatch(/<Shapes \/>/);   // CR-0084: the menu's own wait is grey shapes in the places of the photo, the names and the pictures
    expect(src("screens/RiderScreen.tsx")).not.toMatch(/return <div className="ui-pad"><Skeleton/);
  });

  it("Given a part of a screen loads, when the rest is shown, then that part keeps its skeleton (owner's cut, 6 Dec)", () => {
    expect(src("screens/RiderScreen.tsx")).toMatch(/<Skeleton \/>/);       // the past days, under the open day
    expect(src("screens/AdminSim.tsx")).toMatch(/<Skeleton lines=\{1\} \/>/);   // one count line on the sim screen
  });
});
