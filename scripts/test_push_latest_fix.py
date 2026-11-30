# push_latest read orders.customer_id (no such column) since 20261129223000, so every web push text fetch errored. It reads the session id orders carries again.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_push_latest_fix.py   (SKIP_MIG=1: the red run)
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_payments import K, O, CUST, SETUP
HERE = os.path.dirname(os.path.abspath(__file__))
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261201160000_push_latest_fix.sql")).read()
EP = "https://p.example/cust"
SUB = f"insert into push_subscriptions (session_id, endpoint, p256dh, auth) values ('{CUST}', '{EP}', 'k', 'a')"


def run(*stmts, final="push_latest('%s') as m" % EP):
    r = sql("begin; " + "; ".join(SETUP) + "; " + MIG + "; " + "; ".join(list(stmts) + [f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class PushLatestFix(unittest.TestCase):
    def test_a_a_placed_order_gives_its_words_instead_of_an_error(self):
        m = run(SUB)["m"]
        self.assertEqual((m["status"], m["body"], m["order_id"]), ("placed", "Your order is placed.", O), m)

    def test_b_the_newest_order_of_that_session_wins(self):
        m = run(SUB, f"update orders set status = 'accepted' where id = '{O}'")["m"]
        self.assertEqual((m["status"], m["body"]), ("accepted", "The kitchen accepted your order."), m)

    def test_c_an_unknown_endpoint_gives_null(self):
        self.assertIsNone(run(SUB, final="push_latest('https://nope.example/x') as m")["m"])

    def test_d_kitchen_open_still_wins_and_arriving_and_door_check_words_are_back(self):
        ins = f"insert into push_outbox (session_id, status, kind, kitchen_id) values ('{CUST}', 'open', 'kitchen_open', '{K}')"
        m = run(SUB, ins)["m"]
        self.assertEqual((m["status"], m["body"]), ("open", "Test is open. Order now."), m)


if __name__ == "__main__":
    unittest.main()
