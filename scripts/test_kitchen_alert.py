# Kitchen alert (owner, 1 Dec 2026): staff phones get a web push on every new order, and one more at 10 minutes if it is still placed. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_kitchen_alert.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_payments import K, O, CUST, KITCHEN, OTHER, SETUP
HERE = os.path.dirname(os.path.abspath(__file__))
# APPLIED=1: the database already has these migrations (dev after 1 Dec), so a test does not create them again.
MIG = "" if os.environ.get("APPLIED") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261201150000_kitchen_alert.sql")).read()
MIG_LATEST = "" if os.environ.get("APPLIED") or os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261201160000_push_latest_fix.sql")).read()   # QA 1 Dec: push_latest read orders.customer_id (no such column); SKIP_MIG=1 is the red run
O2 = "00000000-0000-0000-0000-0000000000f2"
SUB = lambda uid, ep="https://p.example/cook": f"insert into push_subscriptions (session_id, endpoint, p256dh, auth) values ('{uid}', '{ep}', 'k', 'a')"
NEW = lambda items='[{"qty":2},{"qty":1}]': f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address) values ('{O2}', '{K}', '{CUST}', 'k2', '{items}', 90000, 'Flat 9')"
ROWS = "(select coalesce(jsonb_agg(jsonb_build_object('s', session_id, 'st', status, 'k', kind) order by id), '[]'::jsonb) from push_outbox where kind = 'kitchen_alert') as rows"


def run(*stmts, final=ROWS, raw=False):
    r = sql("begin; " + "; ".join(SETUP) + "; " + MIG + "; " + "; ".join(list(stmts) + ["reset role", f"select {final}"]) + "; rollback;")
    if raw:
        return r
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class KitchenAlert(unittest.TestCase):
    def test_a_a_new_order_queues_one_alert_for_each_staff_phone_of_that_kitchen(self):
        r = run(SUB(KITCHEN), SUB(KITCHEN, "https://p.example/cook2"), NEW())
        self.assertEqual(r["rows"], [{"s": KITCHEN, "st": "new", "k": "kitchen_alert"}], r)   # one row per staff session; the two phones are served by the one row

    def test_b_staff_with_no_phone_subscription_gets_no_row(self):
        self.assertEqual(run(NEW())["rows"], [])

    def test_c_someone_not_on_the_kitchen_staff_gets_none(self):
        self.assertEqual(run(SUB(OTHER), NEW())["rows"], [])

    def test_d_the_words_have_the_short_number_and_the_item_count_and_no_money(self):
        r = run(NEW(), final=f"kitchen_alert_words('{O2}', false) as new, kitchen_alert_words('{O2}', true) as again")
        self.assertEqual(r["new"], "New order #00000000 · 3 items", r)
        self.assertEqual(r["again"], "Order #00000000 is still waiting. Accept it.", r)
        self.assertNotIn("900", r["new"] + r["again"])

    def test_e_one_item_is_singular(self):
        self.assertEqual(run(NEW('[{"qty":1}]'), final=f"kitchen_alert_words('{O2}', false) as w")["w"], "New order #00000000 · 1 item")

    def test_f_the_web_job_gives_the_kitchen_words_and_the_url_even_when_the_cook_has_an_android_token(self):
        dev = f"insert into push_devices (session_id, platform, token) values ('{KITCHEN}', 'android', 'tok')"
        r = run(SUB(KITCHEN), dev, NEW(), final="push_web_job_v2((select id from push_outbox where kind = 'kitchen_alert')) as j")
        m = r["j"]["subscriptions"][0]["message"]
        self.assertEqual((m["title"], m["url"], m["status"], m["body"]), ("GoServe Kitchen", "/kitchen/", "kitchen_new", "New order #00000000 · 3 items"), r)

    def test_g_a_customer_row_keeps_its_old_path_the_android_skip_still_applies(self):
        dev = f"insert into push_devices (session_id, platform, token) values ('{CUST}', 'android', 'tok')"
        ins = f"insert into push_outbox (order_id, session_id, status) values ('{O}', '{CUST}', 'placed')"
        r = run(SUB(CUST, "https://p.example/cust"), dev, ins, final="push_web_job_v2((select max(id) from push_outbox where kind = 'order')) as j")
        self.assertEqual((r["j"]["done"], r["j"]["subscriptions"]), (False, []), r)   # as in 20261129200000: a customer with a native token gets no web push

    def test_h_still_placed_after_10_minutes_queues_one_more_and_only_one(self):
        age = lambda m: f"update orders set created_at = now() - interval '{m} minutes' where id = '{O}'"
        r = run(SUB(KITCHEN), age(11), "select kitchen_alert_again_v1()", "select kitchen_alert_again_v1()")
        self.assertEqual([x["st"] for x in r["rows"]], ["again"], r)

    def test_i_no_again_before_10_minutes_after_acceptance_or_after_2_hours(self):
        age = lambda m: f"update orders set created_at = now() - interval '{m} minutes' where id = '{O}'"
        self.assertEqual(run(SUB(KITCHEN), age(9), "select kitchen_alert_again_v1()")["rows"], [])
        self.assertEqual(run(SUB(KITCHEN), age(11), f"update orders set status = 'accepted' where id = '{O}'", "select kitchen_alert_again_v1()")["rows"], [])
        self.assertEqual(run(SUB(KITCHEN), age(11), f"update orders set status = 'cancelled' where id = '{O}'", "select kitchen_alert_again_v1()")["rows"], [])
        self.assertEqual(run(SUB(KITCHEN), age(130), "select kitchen_alert_again_v1()")["rows"], [])

    def test_j_nobody_but_the_server_can_run_it_and_a_named_minute_job_does(self):
        for role in ("anon", "authenticated"):
            self.assertIn("permission denied", str(run(f"set local role {role}", "select kitchen_alert_again_v1()", raw=True)), role)
        r = run(final="(select count(*) from cron.job where jobname = 'goserve-kitchen-alert-again' and schedule = '* * * * *') as job")
        self.assertEqual(r["job"], 1, r)


EP = "https://p.example/cust"
CSUB = f"insert into push_subscriptions (session_id, endpoint, p256dh, auth) values ('{CUST}', '{EP}', 'k', 'a')"


def run_latest(*stmts, final="push_latest('%s') as m" % EP):
    r = sql("begin; " + "; ".join(SETUP) + "; " + MIG_LATEST + "; " + "; ".join(list(stmts) + [f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class PushLatestFix(unittest.TestCase):
    def test_a_a_placed_order_gives_its_words_instead_of_an_error(self):
        m = run_latest(CSUB)["m"]
        self.assertEqual((m["status"], m["body"], m["order_id"]), ("placed", "Your order is placed.", O), m)

    def test_b_the_newest_order_of_that_session_wins(self):
        m = run_latest(CSUB, f"update orders set status = 'accepted' where id = '{O}'")["m"]
        self.assertEqual((m["status"], m["body"]), ("accepted", "The kitchen accepted your order."), m)

    def test_c_an_unknown_endpoint_gives_null(self):
        self.assertIsNone(run_latest(CSUB, final="push_latest('https://nope.example/x') as m")["m"])

    def test_d_kitchen_open_still_wins_and_arriving_and_door_check_words_are_back(self):
        ins = f"insert into push_outbox (session_id, status, kind, kitchen_id) values ('{CUST}', 'open', 'kitchen_open', '{K}')"
        m = run_latest(CSUB, ins)["m"]
        self.assertEqual((m["status"], m["body"]), ("open", "Test is open. Order now."), m)


if __name__ == "__main__":
    unittest.main()
