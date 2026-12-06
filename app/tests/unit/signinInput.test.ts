// Stories #1955, #1956, #1957 (S2, S3, S4 of epic #1953): what a typed or pasted number, email or code becomes. Edge cases 1 to 10 of #1953.
import { describe, expect, it } from "vitest";
import { cleanCode, cleanEmail, cleanPhone, isEmail, isMobile } from "../../src/lib/otp";

describe("cleanPhone", () => {
  it("drops +91, 0091, a leading 0, spaces, dashes and brackets", () => {
    for (const s of ["+91 98765 43210", "09876543210", "98765-43210", "(98765) 43210", "0091 98765 43210", "+91-98765-43210", "919876543210"]) expect(cleanPhone(s), s).toBe("9876543210");
  });
  it("turns Devanagari digits into plain ones and drops letters and emoji", () => {
    expect(cleanPhone("९८७६५४३२१०")).toBe("9876543210");
    expect(cleanPhone("98a76😀543210")).toBe("9876543210");
  });
  it("keeps at most ten digits (eleven pasted with no prefix keeps the first ten)", () => {
    expect(cleanPhone("98765432109")).toBe("9876543210");
  });
  it("a number that starts with 0 to 5 is not a mobile", () => {
    for (const d of "012345") expect(isMobile(cleanPhone(d + "876543210")), d).toBe(false);
  });
  it("an emptied field is not a mobile", () => {
    expect(isMobile(cleanPhone(""))).toBe(false);
  });
});

describe("email", () => {
  it("cuts spaces around it and makes capitals small", () => {
    expect(cleanEmail("  Asha@Example.COM ")).toBe("asha@example.com");
  });
  it("wakes only for a real shape", () => {
    expect(isEmail("asha@example.com")).toBe(true);
    for (const s of ["a@b", "a b@c.com", "a@@b.com", "asha@example.com.", "@b.com", "a@.com", "", "x".repeat(250) + "@b.com"]) expect(isEmail(s), s).toBe(false);
  });
});

describe("cleanCode", () => {
  it("keeps six digits from a paste with spaces, Devanagari digits, or seven digits", () => {
    expect(cleanCode("123 456")).toBe("123456");
    expect(cleanCode("१२३४५६")).toBe("123456");
    expect(cleanCode("1234567")).toBe("123456");
  });
});
