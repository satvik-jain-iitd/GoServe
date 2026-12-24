import { withCors } from "../_shared/cors.ts";
// Is the server all right? A watcher outside asks this once a minute (24 Dec 2026): a server that has died cannot tell anybody itself. 200: yes. 503: no, and which part, in one word each:
// database (no answer), clock (the job of every 15 seconds stands still), jobs (a part of it fails), alerts (messages wait and do not leave), orders (one waits that should have ended).
// It says nothing about the project, its keys or anybody's order (story #337).
export type Ask = () => Promise<{ ok: boolean; wrong: string[] }>;
export const makeHandler = (ask: Ask) => async (req: Request): Promise<Response> => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  const s = await ask().catch(() => ({ ok: false, wrong: ["database"] }));
  const body = { ok: s.ok, service: "health", time: new Date().toISOString(), ...(s.ok ? {} : { wrong: s.wrong.filter((w) => /^[a-z]{1,20}$/.test(w)) }) };
  return new Response(req.method === "HEAD" ? null : JSON.stringify(body), { status: s.ok ? 200 : 503, headers: { "content-type": "application/json", "cache-control": "no-store" } });
};
const live: Ask = async () => {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/system_ok_v1`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error("no answer");
  return await res.json();
};
export const handler = withCors(makeHandler(live));

if (import.meta.main) Deno.serve(handler);
