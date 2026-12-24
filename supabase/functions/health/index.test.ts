// Story #337, and 24 Dec 2026: the answer a watcher outside reads once a minute.
import { assertEquals } from "jsr:@std/assert@1";
import { makeHandler } from "./index.ts";
const ask = (h: ReturnType<typeof makeHandler>, method = "GET") => h(new Request("https://x.test/health", { method }));
const well = makeHandler(async () => ({ ok: true, wrong: [] }));

Deno.test("all right: 200, ok true and nothing about the project, keys or the database", async () => {
  const res = await ask(well);
  assertEquals([res.status, res.headers.get("content-type"), res.headers.get("cache-control")], [200, "application/json", "no-store"]);
  const body = await res.json();
  assertEquals([Object.keys(body).sort(), body.ok, body.service], [["ok", "service", "time"], true, "health"]);
});

Deno.test("something stands still: 503 with one word for each part; HEAD says the same with its status", async () => {
  const sick = makeHandler(async () => ({ ok: false, wrong: ["clock", "alerts", "password=secret 10.0.0.1"] }));
  const res = await ask(sick);
  assertEquals([res.status, (await res.json()).wrong], [503, ["clock", "alerts"]]);
  assertEquals([(await ask(sick, "HEAD")).status, (await ask(well, "HEAD")).status], [503, 200]);
});

Deno.test("the database gives no answer: 503 database, with no detail", async () => {
  const res = await ask(makeHandler(() => Promise.reject(new Error("connect 10.0.0.1:5432 refused"))));
  const text = await res.text();
  assertEquals([res.status, JSON.parse(text).wrong, text.includes("10.0.0.1")], [503, ["database"], false]);
});

Deno.test("anything but GET or HEAD is refused with 405 and an Allow header", async () => {
  for (const method of ["POST", "PUT", "DELETE"]) {
    const res = await ask(well, method);
    assertEquals([res.status, res.headers.get("allow")], [405, "GET, HEAD"], method);
  }
});
