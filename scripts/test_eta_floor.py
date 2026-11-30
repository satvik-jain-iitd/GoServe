# Item 33: order_tracking.eta_floor_min is the least the steps still left can take. Every check ends in ROLLBACK. Needs SUPABASE_ACCESS_TOKEN; skipped without it.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_eta_floor.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_order_tracking import O, RIDER, SETUP, make_order, ping
HERE = os.path.dirname(os.path.abspath(__file__))
MIG = open(os.path.join(HERE, "..", "supabase", "migrations", "20261201120000_eta_floor.sql")).read()


def run(*steps, final=""):
    flat = [s for st in steps for s in (st if isinstance(st, list) else [st])]
    r = sql("begin; " + "; ".join(SETUP) + "; " + MIG + "; " + "; ".join(flat + ["reset role", f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


ROW = f"(select row_to_json(t) from (select eta_lo_min, eta_floor_min from order_tracking where order_id = '{O}') t) as row"
GIVE = f"update orders set rider_id = '{RIDER}' where id = '{O}'"


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class EtaFloor(unittest.TestCase):
    def test_before_ready_the_floor_is_the_ride_out(self):
        r = run(make_order("accepted"), final=ROW)["row"]
        self.assertEqual(r["eta_floor_min"], 5, r)   # 1.1 km x 1.3 at the town speed = 4.77, rounded up

    def test_at_ready_the_floor_is_the_whole_estimate(self):
        r = run(make_order("ready"), GIVE, ping(28.58), final=ROW)["row"]
        self.assertEqual((r["eta_floor_min"], r["eta_lo_min"]), (9, 9), r)

    def test_on_the_way_the_floor_is_one(self):
        r = run(make_order("out_for_delivery"), final=ROW)["row"]
        self.assertEqual(r["eta_floor_min"], 1, r)


if __name__ == "__main__":
    unittest.main()
