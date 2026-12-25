// Stage 10: the small pages that open without the app (CR-0151, CR-0152, CR-0155, CR-0156, CR-0189). What they say, where their links go, and what is still to fill.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FACTS, holes, type Facts } from "../../src/legal/facts";
import { contactBody, getBody, privacyBody, rootPage, smallPagesOf, termsBody } from "../../src/legal/pages";
import { QR_SOURCE } from "../../src/legal/qrSource";
import { DELIVERY, PRIVACY, REFUNDS, TERMS } from "../../src/legal/texts";

const FULL: Facts = { ...FACTS, live: "5 January 2027", cin: "U00000BR2026PTC000000", gstin: "10AAAAA0000A1Z5", fssai: "10000000000000", address: "12 Sample Road, Patna 800001", officer: { name: "A Sample", title: "Grievance Officer", phone: "9000000001", email: "officer@justgoserve.com" }, sms: "Sample SMS Pvt Ltd", phone: "9000000002", appStore: "https://apps.apple.com/in/app/goserve/id0000000000" };
const pages = smallPagesOf(".x{}", "@font-face{}");
const of = (path: string, all = pages) => all.find((p) => p.path === `${path}/index.html`)!.html;

describe("the small pages", () => {
  it("are the eight pages, each at its own address", () => {
    expect(pages.map((p) => p.path)).toEqual(["privacy", "privacy/full", "terms", "terms/full", "refunds", "delivery", "contact", "get"].map((p) => `${p}/index.html`));
  });
  it("are whole pages with no hole of the code's own, one look script first, and no script from elsewhere", () => {
    for (const p of pages) {
      expect(p.html.startsWith("<!doctype html>")).toBe(true);
      expect(p.html).not.toMatch(/undefined|\[object|NaN|\$\{/);
      expect(p.html).not.toMatch(/<script[^>]*\ssrc=/);
      expect(p.html).not.toContain('id="root"');
      expect(p.html.indexOf("gs-theme")).toBeLessThan(p.html.indexOf("<style>"));   // the look is set before the first paint
    }
  });
  it("every link inside our pages goes to a page that is there", () => {
    const known = new Set(["/customer/", ...pages.map((p) => `/${p.path.replace(/index\.html$/, "")}`)]);
    for (const p of pages) for (const [, href] of p.html.matchAll(/<a[^>]* href="(\/[^"#]*)/g)) expect(known, `${p.path} → ${href}`).toContain(href);
    for (const to of ["/refunds/", "/delivery/", "/contact/", "/privacy/full/"]) expect(of("terms/full")).toContain(`href="${to}"`);
    expect(privacyBody()).toContain('href="/privacy/full/"');
    expect(termsBody()).toContain('href="/terms/full/"');
  });
  it("every part of a page has its own address", () => {
    for (const body of [privacyBody(), termsBody(), contactBody()]) for (const h of body.match(/<h2[^>]*>/g)!) expect(h).toMatch(/ id="[a-z-]+"/);
    expect(of("privacy/full").match(/<h3 id="part-\d+"/g)).toHaveLength(10);
    expect(of("terms/full").match(/<h3 id="part-\d+"/g)).toHaveLength(17);
  });
  it("Privacy says how to delete the account, in the app and without it", () => {
    const html = of("privacy");
    for (const w of ["Delete your account", "In the app: You, then Delete my account.", "No app any more?", "mailto:support@justgoserve.com", "Data Protection Board of India"]) expect(html).toContain(w);
    expect(of("privacy/full")).toContain("We do it within 7 days.");
    expect(html).toContain('<div class="sp-r" id="delete">');   // the address the Play Console has had since story #771: /privacy/#delete
  });
  it("the full texts are whole: first and last words, the tables, the lists", () => {
    expect(PRIVACY.blocks.filter((b) => b[0] === "h")).toHaveLength(10);
    expect(TERMS.blocks.filter((b) => b[0] === "h")).toHaveLength(17);
    expect(of("privacy/full").match(/<tr>/g)).toHaveLength(11 + 8);
    expect(of("refunds").match(/<tr>/g)).toHaveLength(8);
    expect(of("delivery").match(/<li>/g)).toHaveLength(6);
    expect(of("terms/full")).toContain("Nothing in these terms takes away a right that the Consumer Protection Act, 2019 or the food law gives you.");
    expect(REFUNDS.blocks.at(-1)![1]).toBe("There is no cancelling fee before cooking starts, and none if we cancel.");
    expect(DELIVERY.blocks).toHaveLength(1);
    expect(of("privacy/full")).not.toMatch(/OpenRouter/);   // the app sends nothing there, so the page does not say it
  });
});

describe("what only the owner knows", () => {
  it("shows as the yellow mark until it is filled, and the list of holes names each one", () => {
    expect(holes()).toEqual(["the day the texts start", "CIN", "GSTIN", "FSSAI number of GoServe", "registered address", "grievance officer: name, title, phone, email", "SMS company", "support phone", "App Store address (only when the iPhone app is there)"]);
    expect(privacyBody()).toContain('<span class="sp-y">Name, phone and email: yours to fill</span>');
    expect(termsBody()).toContain('<span class="sp-y">14 digits: yours to fill</span>');
    expect(contactBody()).toContain('<span class="sp-y">Three numbers: yours to fill</span>');
    expect(privacyBody()).toContain("Last changed: the day it goes live");
  });
  it("once filled, no page has a mark left", () => {
    const full = smallPagesOf("", "", FULL);
    expect(holes(FULL)).toEqual([]);
    for (const p of full) expect(p.html, p.path).not.toMatch(/sp-y|yours to fill|the day it goes live/);
    expect(of("contact", full)).toContain('<a href="tel:+919000000002">Call support</a>');
    expect(of("contact", full)).toContain("CIN U00000BR2026PTC000000. GSTIN 10AAAAA0000A1Z5. FSSAI 10000000000000.");
    expect(of("terms", full)).toContain("A Sample, Grievance Officer.");
    expect(of("privacy", full)).toContain("Last changed: 5 January 2027");
    expect(of("privacy", full)).toContain("<b>Sample SMS Pvt Ltd</b>");
  });
  it("a fact is written as text, never as markup", () => {
    expect(termsBody({ ...FULL, address: '<img src=x onerror="x()">' })).not.toContain("<img");
  });
});

describe("Get GoServe", () => {
  it("has the four faces: Android, iPhone, iPhone with the shop, a wide screen", () => {
    const html = getBody();
    for (const k of ["android", "ios", "store", "wide"]) expect(html).toContain(`class="sp-get ${k}`);
    expect(html).toContain('href="https://play.google.com/store/apps/details?id=in.goserve.customer"');
    expect(html.match(/href="\/customer\/"/g)!.length).toBeGreaterThanOrEqual(4);   // Order here, on every face
    expect(html).not.toMatch(/github/i);
  });
  it("says no number of minutes (CR-0188), and the icon an iPhone adds from this page opens the app, not this page", () => {
    expect(of("get")).not.toMatch(/\d+ min/);
    expect(of("get")).toContain("Hot meals, brought to your door");
    expect(of("get")).toContain('<link rel="manifest" href="/manifests/customer.webmanifest">');
    expect(of("privacy")).not.toContain('rel="manifest"');
  });
  it("an iPhone sees the three taps until the App Store address is known, then the shop", () => {
    expect(of("get")).toContain('<html lang="en" data-get="">');
    const full = of("get", smallPagesOf("", "", FULL));
    expect(full).toContain('<html lang="en" data-get="1">');
    expect(full).toContain('href="https://apps.apple.com/in/app/goserve/id0000000000"');
  });
  it("the code to scan is a real QR code (these three were read back by a reader, 25 Dec 2026)", () => {
    const gsQr = new Function(`${QR_SOURCE}; return gsQr`)() as (t: string) => number[][] | null;
    const mark = (t: string) => { const m = gsQr(t)!; return [m.length, createHash("sha256").update(m.map((r) => r.join("")).join("\n")).digest("hex").slice(0, 16)]; };
    expect(mark("https://goserve.app/get/")).toEqual([25, "cf1be533576a7a27"]);
    expect(mark("A")).toEqual([21, "f195dbbdf146dae0"]);
    expect(mark("https://a-very-long-address-of-a-test-server.example.com/get/?from=laptop&x=1234567890")).toEqual([37, "9e2782458b15c675"]);
    expect(gsQr("x".repeat(107))).toBeNull();   // too long for the box: no code, never a wrong one
  });
});

describe("the bare address", () => {
  it("opens the customer app at once, with what came after it", () => {
    const html = rootPage();
    expect(html).toContain('location.replace("/customer/" + location.search + location.hash)');
    expect(html).toContain('content="0; url=/customer/"');
    expect(html).not.toContain('id="root"');
  });
});
