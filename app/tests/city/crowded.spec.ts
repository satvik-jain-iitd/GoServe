// Many things in the same second. Everything goes by calls, with no page, so it is quick and really at once.
import { spawn } from "node:child_process";
import { expect, test } from "@playwright/test";
import { ask, clean, db, edge, fair, guest, placeByCall, staff, STEP } from "./world";

test.beforeEach(async () => { clean(); await edge.set({ reset: true }); });
const PG = "postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres";
const blocked = () => Number(db<{ n: number }>("select deadlocks::int as n from pg_stat_database where datname = 'postgres'")[0].n);

test("twelve orders go through all their steps while the server's clock steps without a pause: nobody stands in another's way", async () => {
  const cook = await staff("Sunita", "kitchen"), riders = await Promise.all(["Rahul", "Imran", "Deepak", "Vijay"].map((n) => staff(n, "rider")));
  db("update riders set online = true, lat = 28.5494, lng = 77.2001, located_at = now()");
  db(`insert into notice_devices (person, app, kind, address) select id, app, 'android', 'city-' || id || app from (values ('${cook.id}', 'kitchen')${riders.map((r) => `, ('${r.id}', 'rider')`).join("")}) x(id, app)`);
  const before = blocked(), people = await Promise.all(Array.from({ length: 12 }, (_, i) => guest(`Guest${i}`)));
  const clock = spawn("bash", ["-c", `while :; do echo "${STEP};"; done | psql "${PG}" -XqAt >/dev/null 2>&1`], { detached: true });
  try {
    const orders = await Promise.all(people.map(async (p) => { const a = await placeByCall(p, "Dal Makhani"); expect(a.body).toMatchObject({ ok: true }); return a.body.order.id as string; }));
    await Promise.all(orders.map(async (id) => { for (const step of ["accept", "prepare", "ready"]) expect(await ask(cook, "act_on_order", { p_order: id, p_action: step, p_arg: null }), `${step} ${id}`).toMatchObject({ ok: true }); }));
    // Each rider carries what he is given; a rider who is free again gets the next one.
    await expect.poll(async () => {
      for (const o of db<{ id: string; rider_id: string; status: string }>("select id, rider_id, status from orders where rider_id is not null and status in ('ready', 'out_for_delivery')")) {
        const r = riders.find((x) => x.id === o.rider_id)!;
        if (o.status === "ready") await ask(r, "act_on_order", { p_order: o.id, p_action: "pickup", p_arg: null });
        expect(await ask(r, "act_on_order", { p_order: o.id, p_action: "deliver", p_arg: "cash" })).toMatchObject({ ok: true });
      }
      return db("select 1 as x from orders where status = 'delivered'").length;
    }, { timeout: 60_000 }).toBe(12);
  } finally { process.kill(-clock.pid!); }
  await new Promise((r) => setTimeout(r, 1500));   // the database counts with a second's delay
  expect(blocked() - before, "two steps stood in each other's way").toBe(0);
  await fair();
});
