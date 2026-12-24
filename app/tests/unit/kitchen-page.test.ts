import { describe, expect, it, vi } from "vitest";
import { fetchKitchenPage, fetchWelcome, NO_PAGE, pageOf, savedPage, savedWelcome, slidesOf } from "../../src/lib/kitchenPage";
import { listed } from "../../src/screens/AboutFood";

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const ROW = { today_photo: "https://x.test/t.webp", banner: [{ url: "https://x.test/1.webp", line: "Hot", under: "Fresh" }, { url: "javascript:alert(1)" }, null], top_dish: "d1", food: { name: "K", address: "12 Road", fssai: "10000000000000", allergens: ["milk", 3, "wheat"] } };

describe("what stands beside the dishes (CR-0053, 0074, 0187)", () => {
  it("reads today's photo, the banner, the most ordered dish and the licence; anything odd is left out, never shown", () => {
    expect(pageOf(ROW)).toEqual({ today: "https://x.test/t.webp", banner: [{ src: "https://x.test/1.webp", line: "Hot", under: "Fresh" }], top: "d1", food: { name: "K", address: "12 Road", fssai: "10000000000000", allergens: ["milk", "wheat"] } });
    expect(pageOf(null)).toEqual(NO_PAGE);
    expect(pageOf({ food: { name: "K", fssai: "123" } }).food?.fssai).toBeNull();
    expect(slidesOf(Array.from({ length: 9 }, (_, i) => ({ url: `https://x.test/${i}` })))).toHaveLength(6);
  });
  it("a failed read answers null and keeps the last good answer for that kitchen", async () => {
    const s = store(), ok = { rpc: vi.fn(async () => ({ data: ROW, error: null })) }, bad = { rpc: vi.fn(async () => ({ data: null, error: { message: "x" } })) };
    await fetchKitchenPage(ok as never, "k1", s); expect(savedPage("k1", s).top).toBe("d1"); expect(savedPage("k2", s)).toEqual(NO_PAGE);
    expect(await fetchKitchenPage(bad as never, "k1", s)).toBeNull(); expect(savedPage("k1", s).top).toBe("d1");
    expect(await fetchWelcome({ rpc: async () => { throw new Error("offline"); } } as never, s)).toBeNull(); expect(savedWelcome(s)).toEqual([]);
  });
  it("names a list the way a person does", () => { expect([listed([]), listed(["milk"]), listed(["milk", "wheat"]), listed(["milk", "wheat", "soy"])]).toEqual(["", "milk", "milk and wheat", "milk, wheat and soy"]); });
});
