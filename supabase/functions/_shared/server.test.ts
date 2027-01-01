// 24 Dec 2026: our keys in one place, ready for Supabase's new kind; the caller's internet address; and nobody puts a key by hand into a header again.
import { assertEquals } from "jsr:@std/assert@1";
import { callerIp, keyHeaders, publicKey, serverKey, testServer } from "./server.ts";

Deno.test("keyHeaders: the old kind goes in both headers, the new kind only as apikey", () => {
  assertEquals(keyHeaders("eyJhbGciOi.x.y"), { apikey: "eyJhbGciOi.x.y", authorization: "Bearer eyJhbGciOi.x.y", "content-type": "application/json" });
  assertEquals(keyHeaders("sb_secret_abc"), { apikey: "sb_secret_abc", "content-type": "application/json" });
  assertEquals(keyHeaders("sb_publishable_abc", false), { apikey: "sb_publishable_abc" });
});

Deno.test({ name: "the switch LEGACY_KEYS=off takes the new keys, and stays with the old ones when there are none", ignore: Deno.permissions.querySync({ name: "env" }).state !== "granted", fn: () => {
  const set = (o: Record<string, string>) => { for (const [k, v] of Object.entries(o)) Deno.env.set(k, v); };
  try {
    set({ SUPABASE_SERVICE_ROLE_KEY: "old-s", SUPABASE_ANON_KEY: "old-a", SUPABASE_SECRET_KEYS: '{"default":"sb_secret_1"}', SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_1"}' });
    assertEquals([serverKey(), publicKey()], ["old-s", "old-a"]);
    set({ LEGACY_KEYS: "off" });
    assertEquals([serverKey(), publicKey()], ["sb_secret_1", "sb_publishable_1"]);
    set({ SUPABASE_SECRET_KEYS: "not json", SUPABASE_PUBLISHABLE_KEYS: "{}" });
    assertEquals([serverKey(), publicKey()], ["old-s", "old-a"]);
  } finally { for (const k of ["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY", "SUPABASE_SECRET_KEYS", "SUPABASE_PUBLISHABLE_KEYS", "LEGACY_KEYS"]) Deno.env.delete(k); }
} });

Deno.test("callerIp: the first address of the list, and nothing that is not one", () => {
  const ip = (v?: string) => callerIp(new Request("https://x.test", { headers: v ? { "x-forwarded-for": v } : {} }));
  assertEquals([ip("49.36.1.2, 10.0.0.1"), ip("2409:4050::1"), ip("unknown"), ip("<script>"), ip()], ["49.36.1.2", "2409:4050::1", null, null, null]);
});

Deno.test("testServer: only our test project and a developer's machine", () => {
  assertEquals(["http://127.0.0.1:54321", "https://tmxyizmkpwwfyazvrfhw.supabase.co", "https://other.supabase.co", "https://api.justgoserve.com"].map(testServer), [true, true, false, false]);
});

Deno.test("no function reads a key of ours itself or writes one into a header by hand", async () => {
  const root = new URL("../", import.meta.url), bad: string[] = [];
  const walk = async (dir: URL) => {
    for await (const e of Deno.readDir(dir)) {
      const at = new URL(e.name + (e.isDirectory ? "/" : ""), dir);
      if (e.isDirectory) await walk(at);
      else if (e.name.endsWith(".ts") && !e.name.endsWith(".test.ts") && !at.pathname.endsWith("_shared/server.ts")) {
        const t = await Deno.readTextFile(at);
        if (/env\.get\("SUPABASE_(SERVICE_ROLE|ANON)_KEY"\)/.test(t) || /apikey: (\w+(?:\(\))?), authorization: `Bearer \$\{\1\}`/.test(t)) bad.push(at.pathname);
      }
    }
  };
  await walk(root);
  assertEquals(bad, []);
});
