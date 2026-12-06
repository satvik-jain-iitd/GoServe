# Story #1963 (S10 of epic #1953): the settings row live_customers. Off at start, a boolean only, and not readable by a customer's app.
# Every check ends in ROLLBACK. SKIP_MIG=1 runs against the database as it is (the red run, and CI where it is in).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_live_customers.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = "" if os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261206120000_live_customers.sql")).read()


def run(*stmts):
    return sql("begin; " + "; ".join(s for s in (MIG, *stmts) if s) + "; rollback;")


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class LiveCustomers(unittest.TestCase):
    def test_it_starts_off(self):
        r = run("select value from settings where name = 'live_customers'")
        self.assertEqual(r[-1]["value"], False, r)

    def test_it_holds_only_a_boolean(self):
        for v in ("1", '"yes"', "null"):
            self.assertIn("violates", str(run(f"update settings set value = '{v}'::jsonb where name = 'live_customers'")), v)

    def test_a_customer_app_cannot_read_it(self):
        r = run("set local role anon", "create temp table seen as select name from settings where name = 'live_customers'", "reset role", "select count(*) as n from seen")
        self.assertEqual(r[-1]["n"], 0, r)


if __name__ == "__main__":
    unittest.main()
