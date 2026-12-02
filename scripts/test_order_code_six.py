# Story 1942: both order codes are 6 digits; an order made before keeps its 4 digit codes and order_code_len_v1 says so.
# Every check ends in ROLLBACK, with throwaway users. SKIP_NEW=1 leaves the new migration out (the red run).
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_order_code_six.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
import test_order_code_switch as base

HERE = os.path.dirname(os.path.abspath(__file__))
NEW = "20261202140000_order_code_six.sql"
NEW_SQL = "" if os.environ.get("SKIP_NEW") else open(os.path.join(HERE, "..", "supabase", "migrations", NEW)).read()
O2 = "00000000-0000-0000-0000-0000000000b2"
MORE = f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, customer_phone) values ('{O2}', '{base.KIT}', '{base.CUS}', 'k2', '[]', 100, 'x', '9000000000')"
OUT = ("select (select pickup_code from order_codes where order_id = '%s') as p1, (select drop_code from order_codes where order_id = '%s') as d1, "
       "(select pickup_code from order_codes where order_id = '%s') as p2, (select drop_code from order_codes where order_id = '%s') as d2, "
       "order_code_len_v1('%s') as n1, order_code_len_v1('%s') as n2, order_code_len_v1('00000000-0000-0000-0000-0000000000ee') as n3, order_code_len() as len")

# O1 is an old open order: its codes are written by hand with 4 digits, whatever the migration order.
OLD = f"update order_codes set pickup_code = '1234', drop_code = '5678' where order_id = '{base.O1}'"


def run():
    # O1 is made under the old length (4); the new migration comes after it; O2 is made under the new one.
    stmts = base.MIGS + base.SETUP[:-3] + [NEW_SQL, MORE, OLD]
    out = sql("begin; " + "; ".join(s for s in stmts if s) + "; " + OUT % (base.O1, base.O1, O2, O2, base.O1, O2) + "; rollback;")
    return out[-1] if isinstance(out, list) else {"error": out}


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class SixDigits(unittest.TestCase):
    def test_a_new_order_gets_two_six_digit_codes(self):
        r = run()
        self.assertRegex(r["p2"], r"^\d{6}$", r)
        self.assertRegex(r["d2"], r"^\d{6}$", r)
        self.assertEqual(r["len"], 6, r)

    def test_an_order_made_before_keeps_its_four_digit_codes_and_says_so(self):
        r = run()
        self.assertRegex(r["p1"], r"^\d{4}$", r)
        self.assertRegex(r["d1"], r"^\d{4}$", r)
        self.assertEqual((r["n1"], r["n2"]), (4, 6), r)

    def test_an_unknown_order_gets_the_current_length(self):
        self.assertEqual(run()["n3"], 6)


if __name__ == "__main__":
    unittest.main()
