# Slice (d) of the QA fix train: order_watch_v2 cancels an unaccepted order at 30 minutes and raises an alarm per order and kind. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_order_watch.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_order_tracking import O, RIDER, SETUP, make_order, ping
from test_payments import CUST
HERE = os.path.dirname(os.path.abspath(__file__))
MIG = open(os.path.join(HERE, "..", "supabase", "migrations", "20261201140000_order_watch.sql")).read()


def run(*steps, final=""):
    flat = [s for st in steps for s in (st if isinstance(st, list) else [st])]
    r = sql("begin; " + "; ".join(SETUP) + "; " + MIG + "; " + "; ".join(flat + ["reset role", f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


AGE = lambda m: f"update orders set created_at = now() - interval '{m} minutes' where id = '{O}'"
WATCH = "select order_watch_v2()"
ALARMS = f"(select coalesce(jsonb_agg(kind order by kind), '[]'::jsonb) from order_alarms where order_id = '{O}' and resolved_at is null) as alarms"
ORD = f"(select row_to_json(x) from (select status, cancelled_by, cancel_reason from orders where id = '{O}') x) as ord"
EV = lambda ev, m: f"insert into order_events (order_id, kitchen_id, session_id, event, created_at) select id, kitchen_id, session_id, '{ev}', now() - interval '{m} minutes' from orders where id = '{O}'"   # events cannot be changed, so the age is given at insert


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class OrderWatch(unittest.TestCase):
    def test_a_fresh_order_has_no_alarm_and_stays_placed(self):
        r = run(make_order("placed"), AGE(5), WATCH, final=ALARMS + ", " + ORD)
        self.assertEqual((r["alarms"], r["ord"]["status"]), ([], "placed"), r)

    def test_not_accepted_for_11_minutes_is_an_alarm_not_a_cancel(self):
        r = run(make_order("placed"), AGE(11), WATCH, final=ALARMS + ", " + ORD)
        self.assertEqual((r["alarms"], r["ord"]["status"]), (["not_accepted"], "placed"), r)

    def test_not_accepted_for_31_minutes_is_cancelled_for_the_customer(self):
        r = run(make_order("placed"), AGE(31), WATCH, final=ALARMS + ", " + ORD)
        self.assertEqual((r["ord"]["status"], r["ord"]["cancelled_by"]), ("cancelled", "admin"), r)
        self.assertEqual(r["ord"]["cancel_reason"], "The kitchen did not answer in 30 minutes.", r)
        self.assertEqual(r["alarms"], [], r)   # a cancelled order has no open alarm

    def test_the_auto_cancel_is_a_real_cancel_event_and_queues_the_customer_push(self):
        dev = f"insert into push_devices (session_id, platform, token) values ('{CUST}', 'android', 'tok-a')"
        r = run(make_order("placed"), dev, AGE(31), WATCH, final=f"(select coalesce(jsonb_agg(jsonb_build_object('actor', actor, 'reason', reason)), '[]'::jsonb) from order_events where order_id = '{O}' and event = 'order.cancelled') as ev, (select coalesce(jsonb_agg(status), '[]'::jsonb) from push_jobs where order_id = '{O}') as jobs")
        self.assertEqual(r["ev"], [{"actor": "system", "reason": "The kitchen did not answer in 30 minutes."}], r)
        self.assertIn("cancelled", r["jobs"], r)

    def test_a_persons_cancel_still_works_through_the_core(self):
        r = run(make_order("placed"), f"select cancel_order_core('{O}', 'customer', null)", final=ORD + f", (select actor from order_events where order_id = '{O}' and event = 'order.cancelled') as actor")
        self.assertEqual((r["ord"]["status"], r["ord"]["cancelled_by"], r["actor"]), ("cancelled", "customer", "customer"), r)

    def test_an_accepted_order_is_never_cancelled_by_the_watch(self):
        r = run(make_order("accepted"), AGE(90), WATCH, final=ORD)
        self.assertEqual(r["ord"]["status"], "accepted", r)

    def test_ready_for_6_minutes_with_no_rider_is_an_alarm_and_a_second_run_adds_nothing(self):
        r = run(make_order("ready"), EV("order.ready", 6), WATCH, WATCH, final="(select count(*) from order_alarms where kind = 'no_rider') as n")
        self.assertEqual(r["n"], 1, r)   # one row per order and kind; the dispatch that ran may have found a rider (the alarm then ends, so no open alarm is checked here)

    def test_ready_for_3_minutes_has_no_alarm(self):
        r = run(make_order("ready"), EV("order.ready", 3), WATCH, final=ALARMS)
        self.assertEqual(r["alarms"], [], r)

    def test_no_place_from_the_rider_for_two_minutes_is_an_alarm(self):
        r = run(make_order("out_for_delivery"), f"update orders set rider_id = '{RIDER}' where id = '{O}'",
                f"update riders set located_at = now() - interval '2 minutes' where user_id = '{RIDER}'", WATCH, final=ALARMS)
        self.assertIn("no_ping", r["alarms"], r)

    def test_a_rider_who_just_pinged_has_no_no_ping_alarm(self):
        r = run(make_order("out_for_delivery"), f"update orders set rider_id = '{RIDER}' where id = '{O}'",
                f"update riders set located_at = now() where user_id = '{RIDER}'", WATCH, final=ALARMS)
        self.assertNotIn("no_ping", r["alarms"], r)

    def test_picked_up_long_ago_is_slow(self):
        r = run(make_order("out_for_delivery"), EV("order.picked_up", 60), WATCH, final=ALARMS)
        self.assertIn("slow", r["alarms"], r)


if __name__ == "__main__":
    unittest.main()
