// Every function of ours in one process, each at its own address, as Supabase serves them. Nothing leaves this machine: whatever a function asks of somebody outside (Google, Razorpay, the map
// company, Telegram, a browser's push service) goes to the city's edge, under the real name it was asked for. So the code that runs here is the code that runs live, to the letter.
const HOME = ["127.0.0.1", "localhost"], real = globalThis.fetch;
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const u = new URL(input instanceof Request ? input.url : String(input));
  return HOME.includes(u.hostname) ? real(input, init) : real(`http://127.0.0.1:54321/edge/outside/${u.hostname}${u.pathname}${u.search}`, init);
}) as typeof fetch;

const names = [...Deno.readDirSync(new URL("../supabase/functions/", import.meta.url))].filter((e) => e.isDirectory && !e.name.startsWith("_")).map((e) => e.name);
const all: Record<string, (r: Request) => Promise<Response> | Response> = {};
for (const n of names) all[n] = (await import(`../supabase/functions/${n}/index.ts`)).handler;
Deno.serve({ port: 54335, hostname: "127.0.0.1" }, async (req) => {
  const name = new URL(req.url).pathname.split("/")[1];
  if (!all[name]) return new Response("no such function", { status: 404 });
  return await all[name](req);
});
