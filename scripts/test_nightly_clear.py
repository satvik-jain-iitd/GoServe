# Story #1864 (nightly run): nightly_clear_v1(kitchen) removes the nightly kitchen's orders and their frozen order_events, and nothing else.
# order_events refuse DELETE unless goserve.reset is on; only a SQL function can set it. sim_clear_all would wipe every order, so the nightly run needs this narrow one.
# Every check ends in ROLLBACK (dev stays clean). Needs SUPABASE_ACCESS_TOKEN (vault 02_databases.env); skipped without it.
# Run: set -a; . ~/Desktop/Secrets/02_databases.env; set +a; python3 -m unittest scripts/test_nightly_clear.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

NIGHTLY = "00000000-0000-4000-8000-00000000d864"
OTHER = "00000000-0000-0000-0000-0000000000b9"
O1, O2 = "00000000-0000-0000-0000-0000000000f1", "00000000-0000-0000-0000-0000000000f2"
CUST = "00000000-0000-0000-0000-0000000000a1"
SETUP = [
    "update settings set value = 'true'::jsonb where name = 'clear_allowed'",
    f"insert into kitchens (id, name, pin_codes) values ('{NIGHTLY}', 'Nightly', array['999864']), ('{OTHER}', 'Other', array['110017']) on conflict (id) do nothing",   # dev may still hold a nightly kitchen from a crashed run

    f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address) values ('{O1}', '{NIGHTLY}', '{CUST}', 'k1', '[]', 100, 'x'), ('{O2}', '{OTHER}', '{CUST}', 'k2', '[]', 100, 'x')",
    f"insert into order_events (order_id, kitchen_id, session_id, event, actor) values ('{O1}', '{NIGHTLY}', '{CUST}', 'order.placed', 'customer'), ('{O2}', '{OTHER}', '{CUST}', 'order.placed', 'customer')",
    f"insert into decision_log (kitchen_id, session_id, order_id, decision) values ('{NIGHTLY}', '{CUST}', '{O1}', '{{}}')",
    "create temp table res (i serial, r jsonb)",
]
COUNTS = (f"(select count(*) from orders where kitchen_id = '{NIGHTLY}') as n_orders, (select count(*) from order_events where kitchen_id = '{NIGHTLY}') as n_events, "
          f"(select count(*) from decision_log where kitchen_id = '{NIGHTLY}') as n_dec, (select count(*) from orders where kitchen_id = '{OTHER}') as other_orders, "
          f"(select count(*) from order_events where kitchen_id = '{OTHER}') as other_events")


def attempt(kitchen):
    """Calls the function; an exception becomes {'err': message} in res."""
    return (f"do $x$ begin insert into res (r) select nightly_clear_v1('{kitchen}'); exception when others then insert into res (r) values (jsonb_build_object('err', sqlerrm)); end $x$")


def run(*steps, final=COUNTS):
    r = sql("begin; " + "; ".join(SETUP + list(steps) + [f"select (select jsonb_agg(r order by i) from res) as rs, {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class NightlyClear(unittest.TestCase):
    def test_it_removes_the_nightly_orders_events_and_decisions_and_leaves_every_other_kitchen(self):
        r = run(attempt(NIGHTLY))
        self.assertEqual(r["rs"][0].get("ok"), True, r)
        self.assertEqual((r["n_orders"], r["n_events"], r["n_dec"]), (0, 0, 0))
        self.assertEqual((r["other_orders"], r["other_events"]), (1, 1))

    def test_it_refuses_any_kitchen_but_the_nightly_one(self):
        r = run(attempt(OTHER))
        self.assertIn("not_nightly_kitchen", r["rs"][0]["err"])
        self.assertEqual((r["other_orders"], r["other_events"]), (1, 1))

    def test_it_refuses_where_clear_is_not_allowed(self):
        r = run("update settings set value = 'false'::jsonb where name = 'clear_allowed'", attempt(NIGHTLY))
        self.assertIn("not_allowed", r["rs"][0]["err"])
        self.assertGreaterEqual(r["n_orders"], 1)

    def test_only_the_service_role_may_run_it(self):
        r = run(final="has_function_privilege('service_role', 'nightly_clear_v1(uuid)', 'execute') as svc, has_function_privilege('authenticated', 'nightly_clear_v1(uuid)', 'execute') as auth, has_function_privilege('anon', 'nightly_clear_v1(uuid)', 'execute') as anon")
        self.assertEqual((r["svc"], r["auth"], r["anon"]), (True, False, False))


if __name__ == "__main__":
    unittest.main()
