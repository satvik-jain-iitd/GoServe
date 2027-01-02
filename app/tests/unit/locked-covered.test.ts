// 24 Dec 2026: the welcome's words of CR-0188 were locked and never built, and nobody saw it, because their drawing stood in no check. Every approved drawing of a stage that is built is named in a check
// (tests/e2e/locked/*.spec.ts), or stands here with its reason. When a stage is finished its drawings are added to BUILT.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = resolve(import.meta.dirname, "../e2e/locked");
const BUILT = /^(an-|v3-|mm-0(0|1|2)|so-02|zp-01|zp-02|zp-03[0-3]|ph-c-(002|food|foot)|ai-c-(why|cancel|feedback|love|photo|you|data|later)|kd-|mm-04|mm-05[01]|ai-k-said|ph-k-veg|rd-|ph-r-loc|ad-|mm-054|mm-055|mm-056|mm-068|so-058l|so-074|ai-a-|ai-k-(morning|day|close|counted|count|dish|bag|buy|shop|later|voice)|ai-c-bag|nt-|ph-(k|r)-set|so-07|ph-c-help|ph-l-full|ph-a-|ph-i-|ai-c-open|ai-r-|v3b-|u6-)/;   // stages 2 to 10: from the opening to what is asked after the meal, the kitchen, the rider, the admin, the alerts, what the apps learn, the small pages. Since 25 Dec 2026 this is every drawing there is
const REASON: [RegExp, string][] = [
  [/^an-/, "stills of the opening film; tests/unit/start.test.ts holds its numbers"],
  [/^zp-013f/, "sold out without Tell me when it is back; the later drawings nt-032-dish and nt-032-told take its place (CR-0174)"],
  [/^nt-icons/, "the four small signs: tests/unit/badges.test.ts holds them against the app icons"],
  [/^nt-(001|002|011|014|017|018)/, "drawn by the phone itself: the Android parts of the apps, and their own tests, come with the shells"],
  [/^nt-(003|004)|-ios/, "drawn by the iPhone: the native app"],
  [/^ph-a-/, "the Android phone's own boxes (the code from an SMS, alerts, location) and the app's menu on Android: they come with the Android shells, with their own tests"],
  [/^ph-i-/, "the iPhone app: built as the native app, not in this repo"],
  [/^ai-r-(door|far)/, "the same two screens as rd-044door and rd-044far with another sample name; checked there"],
  [/^ai-c-open/, "the same screen as v3-m-top with another sample address; checked there"],
  [/^ai-r-notice/, "the rider's notice in its first words; ph-r-loc, drawn after it with the words the shops ask for, took its place and is checked"],
  [/^nt-(005|006|007|008|009|010|013|016|019|020|020b|021|022|024)/, "the phone draws an alert; its words are held by scripts/test_alerts_rest.py, its buttons and sounds by test_notices.py and tests/unit/push-sw.test.ts"],
];
const names = readdirSync(resolve(dir, "refs")).flatMap((f) => Object.keys(JSON.parse(readFileSync(resolve(dir, "refs", f), "utf8")) as object));
const checks = readdirSync(dir).filter((f) => f.endsWith(".spec.ts")).map((f) => readFileSync(resolve(dir, f), "utf8")).join("\n");

describe("the locked design", () => {
  it("has its approved drawings", () => { expect(names.filter((n) => BUILT.test(n)).length).toBeGreaterThan(150); });
  it("every drawing belongs to a finished stage", () => { expect(names.filter((n) => !BUILT.test(n))).toEqual([]); });
  it("no drawing of a finished stage is left out of the checks without a reason", () => {
    const base = (n: string) => n.replace(/-(d|n|s|360|360n|kb)$/, "");
    const held = (n: string) => checks.includes(n) || new RegExp(`["\`]${base(n)}(-|["\`$])`).test(checks) || (/^zp-022[a-e]/.test(n) && checks.includes("zp-022"));
    expect(names.filter((n) => BUILT.test(n) && !held(n) && !REASON.some(([r]) => r.test(n)))).toEqual([]);
  });
});
