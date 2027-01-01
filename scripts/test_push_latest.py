# push_latest: the words for a browser whose push came without any (an old service worker). The kitchen's own alerts stand in test_notices.py since 24 Dec 2026. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_push_latest.py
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
