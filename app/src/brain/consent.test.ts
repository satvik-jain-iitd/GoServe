import { test } from "node:test";
import assert from "node:assert/strict";
import { consentNoticeSeen, consentState, type ConsentLine } from "./consent";

const NOW = "2026-12-11T10:00:00Z";

function line(o: Partial<ConsentLine> = {}): ConsentLine {
  return { userId: "u1", role: "customer", purpose: "P5", noticeVersion: "notice@1.0.0", given: true, at: "2026-12-11T09:00:00Z", ...o };
}

test("a yes is given after it is said", () => {
  const l = line();
  assert.equal(consentState([l], "u1", "P5", "2026-12-11T10:00:00Z"), "given");
  assert.equal(consentState([l], "u1", "P5", "2026-12-11T08:00:00Z"), "never");
});

test("a later no wins after its time only", () => {
  const lines = [line(), line({ given: false, at: "2026-12-11T11:00:00Z" })];
  assert.equal(consentState(lines, "u1", "P5", "2026-12-11T12:00:00Z"), "withdrawn");
  assert.equal(consentState(lines, "u1", "P5", "2026-12-11T10:30:00Z"), "given");
  const back = [...lines].reverse();
  assert.equal(consentState(back, "u1", "P5", "2026-12-11T12:00:00Z"), "withdrawn");
  assert.equal(consentState(back, "u1", "P5", "2026-12-11T10:30:00Z"), "given");
});

test("no line is never", () => {
  assert.equal(consentState([], "u1", "P4", NOW), "never");
  assert.equal(consentState([line({ userId: "u2", purpose: "P4" })], "u1", "P4", NOW), "never");
  assert.equal(consentState([line({ purpose: "P6" })], "u1", "P4", NOW), "never");
});

test("a needed purpose needs no line", () => {
  assert.equal(consentState([], "u1", "P1", NOW), "needed");
});

test("a yes for this version is seen", () => {
  assert.equal(consentNoticeSeen([line({ purpose: "P3", role: "rider" })], "u1", "P3", "notice@1.0.0"), true);
});

test("a new version is not seen", () => {
  assert.equal(consentNoticeSeen([line({ purpose: "P3", role: "rider" })], "u1", "P3", "notice@1.1.0"), false);
});

test("a no or another person is not seen", () => {
  assert.equal(consentNoticeSeen([line({ purpose: "P3", given: false })], "u1", "P3", "notice@1.0.0"), false);
  assert.equal(consentNoticeSeen([line({ purpose: "P3", userId: "u2" })], "u1", "P3", "notice@1.0.0"), false);
  assert.equal(consentNoticeSeen([line({ purpose: "P5" })], "u1", "P3", "notice@1.0.0"), false);
});
