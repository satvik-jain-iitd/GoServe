// Story #2003 (epic #2002): "Share feedback" opens the owner's Google Form with the order number filled; name and phone only when known.
import { describe, expect, it } from "vitest";
import { FORM, formLink, formTapped } from "../../src/lib/feedbackForm";

const params = (url: string) => new URL(url).searchParams;

describe("formLink", () => {
  it("AC-1 the long docs.google.com link with the order number in its field", () => {
    const u = formLink({ no: "0f0f0f0f" });
    expect(u.startsWith("https://docs.google.com/forms/d/e/")).toBe(true);
    expect(u.startsWith(FORM)).toBe(true);
    expect(params(u).get("entry.743334366")).toBe("0f0f0f0f");
    expect(params(u).get("usp")).toBe("pp_url");
  });

  it("AC-3 an order with no name and no phone gives only the order number", () => {
    const p = params(formLink({ no: "ab12cd34", name: "", phone: null }));
    expect([...p.keys()].sort()).toEqual(["entry.743334366", "usp"]);
    expect(formLink({ no: "ab12cd34", name: "  ", phone: undefined })).not.toMatch(/undefined|null/);
  });

  it("AC-3 a known name and phone are filled; the phone goes as its 10 digits", () => {
    const p = params(formLink({ no: "ab12cd34", name: "Asha", phone: "98765 43210" }));
    expect(p.get("entry.485428648")).toBe("Asha");
    expect(p.get("entry.1269065543")).toBe("9876543210");
  });

  it("AC-6 a space, & and Hindi arrive whole", () => {
    const name = "Ram & Shyam राम";
    const u = formLink({ no: "ab12cd34", name });
    expect(params(u).get("entry.485428648")).toBe(name);
    expect(u).not.toContain(" ");
  });
});

describe("formTapped", () => {
  it("AC-5 one analytics event per tap", () => {
    const seen: string[] = [];
    formTapped((n) => seen.push(n));
    expect(seen).toEqual(["feedback_form_opened"]);
  });
});
