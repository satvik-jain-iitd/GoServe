# Story #1880 (epic #851): nobody writes orders.status by hand. The service key (PostgREST PATCH) may no longer UPDATE the status column; the only doors are the status functions.
# change_status and confirm_delivery run as their owner (security definer) so they keep working; every other column stays writable for the service key.
# Events are listed by name: inside one transaction they share a timestamp. Every check ends in ROLLBACK (dev stays clean). SKIP_MIG=1 runs against the database as it is (the red run before the migration).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_order_status_guard.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_order_tracking import CUST, K, O, RIDER, SETUP, make_order, who

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261201180000_orders_status_guard.sql")).read()
SVC = ["reset role", "set local role service_role"]
KEEP = lambda call: f"insert into res (r) select to_jsonb({call})"
EV = f"(select coalesce(jsonb_agg(event order by event), '[]'::jsonb) from order_events where order_id = '{O}') as ev"
ST = f"(select status from orders where id = '{O}') as status"


def run(*steps, final=ST):
    flat = [s for st in steps for s in (st if isinstance(st, list) else [st])]
    r = sql("begin; " + "; ".join(SETUP) + "; " + MIG + "; " + "; ".join(flat + ["reset role", "select " + final]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class OrderStatusGuard(unittest.TestCase):
    def test_s1_the_service_key_cannot_write_status_by_hand(self):   # the prod case of 1 Dec: a hand-run PATCH moved order 03c7634e with no event
        denied = ("do $$ begin begin update orders set status = 'accepted' where id = '" + O + "'; insert into res (r) values ('{\"denied\": false}');"
                  " exception when insufficient_privilege then insert into res (r) values ('{\"denied\": true}'); end; end $$")
        r = run(make_order("placed"), SVC, denied, final=ST + ", (select r from res) as res")
        self.assertEqual((r["res"], r["status"]), ({"denied": True}, "placed"), r)

    def test_s2_every_other_column_is_still_writable_by_the_service_key(self):
        r = run(make_order("placed"), SVC, f"update orders set address = 'Flat 9', rider_id = '{RIDER}' where id = '{O}'", final=f"(select address from orders where id = '{O}') as address")
        self.assertEqual(r["address"], "Flat 9", r)

    def test_s3_status_is_the_only_orders_column_the_service_key_cannot_update(self):   # a later migration that adds a column must grant it, or this fails
        r = run(final="(select coalesce(jsonb_agg(column_name order by column_name), '[]'::jsonb) from information_schema.columns where table_schema = 'public' and table_name = 'orders'"
                      " and not has_column_privilege('service_role', 'public.orders', column_name, 'UPDATE')) as locked")
        self.assertEqual(r["locked"], ["status"], r)
        self.assertEqual(run(SVC, final="orders_status_guard_on_v1() as on")["on"], True)   # the probe agrees

    def test_s4_change_status_walks_an_order_to_delivered_with_its_events(self):
        step = lambda to: KEEP(f"change_status('{O}', '{CUST}', '{to}', 'kitchen')")
        r = run(make_order("placed"), SVC, step("accepted"), step("preparing"), step("ready"), ["reset role", f"update orders set rider_id = '{RIDER}' where id = '{O}'"] + SVC,
                step("out_for_delivery"), step("delivered"), final=ST + ", " + EV)
        self.assertEqual((r["status"], r["ev"]), ("delivered", sorted(["order.accepted", "order.preparing", "order.ready", "order.assigned", "order.picked_up", "order.delivered"])), r)

    def test_s5_confirm_delivery_takes_an_order_on_its_way_to_delivered_and_writes_its_events(self):   # 24 Dec 2026: no longer from Ready (test_order_ends)
        r = run(make_order("out_for_delivery"), SVC, KEEP(f"confirm_delivery('{O}', '{CUST}')"), final=ST + ", " + EV)
        self.assertEqual((r["status"], r["ev"]), ("delivered", sorted(["order.assigned", "order.delivered", "order.confirmed"])), r)

    def test_s6_the_two_functions_are_definer_with_a_fixed_search_path_and_only_the_service_role_may_run_them(self):
        r = run(final="(select jsonb_agg(jsonb_build_object('f', proname, 'definer', prosecdef, 'path', proconfig) order by proname) from pg_proc where proname in ('change_status', 'confirm_delivery')) as fns,"
                      " (select coalesce(jsonb_agg(distinct grantee order by grantee), '[]'::jsonb) from information_schema.routine_privileges where routine_name in ('change_status', 'confirm_delivery') and grantee in ('anon', 'authenticated', 'public', 'PUBLIC')) as open_to")
        self.assertEqual(r["fns"], [{"f": "change_status", "definer": True, "path": ["search_path=public"]}, {"f": "confirm_delivery", "definer": True, "path": ["search_path=public"]}], r)
        self.assertEqual(r["open_to"], [], r)

    def test_s7_the_cancel_door_still_cancels_and_writes_its_event(self):
        r = run(make_order("placed"), SVC, KEEP(f"cancel_order_core('{O}', 'admin', 'Closed today.')"), final=ST + ", " + EV)
        self.assertEqual((r["status"], r["ev"]), ("cancelled", ["order.cancelled"]), r)

    def test_s8_the_watch_still_cancels_an_unanswered_order_with_the_service_key(self):
        old = f"update orders set created_at = now() - interval '31 minutes' where id = '{O}'"
        r = run(make_order("placed"), old, SVC, "select order_watch_v2()", final=ST + ", " + EV)
        self.assertEqual((r["status"], r["ev"]), ("cancelled", ["order.cancelled"]), r)

    def test_s9_a_rider_who_cannot_deliver_still_ends_the_order(self):
        r = run(make_order("out_for_delivery"), who(RIDER), KEEP(f"rider_refused('{O}')"), final=ST + ", " + EV)
        self.assertEqual(r["status"], "cancelled", r)
        self.assertIn("order.cancelled", r["ev"], r)

    def test_s10_no_function_that_runs_as_its_caller_writes_status(self):   # a new invoker status writer would break for the service key: make it definer or use a status function
        r = run(final="(select coalesce(jsonb_agg(proname order by proname), '[]'::jsonb) from pg_proc where pronamespace = 'public'::regnamespace and not prosecdef"
                      " and prosrc ~* 'update\\s+(public\\.)?orders\\s+set[^;]*\\mstatus\\s*=') as invoker_writers")
        self.assertEqual(r["invoker_writers"], [], r)


if __name__ == "__main__":
    unittest.main()
