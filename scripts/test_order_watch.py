# Slice (d) of the QA fix train: order_watch_v2 cancels an unaccepted order at 30 minutes and raises an alarm per order and kind. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_order_watch.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_order_tracking import O, RIDER, SETUP, make_order, ping
from test_payments import CUST
HERE = os.path.dirname(os.path.abspath(__file__))
# APPLIED=1: the database already has these migrations (dev after 1 Dec), so a test does not create them again.
MIG = "" if os.environ.get("APPLIED") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261201140000_order_watch.sql")).read()
MIG_ADMIN = "" if os.environ.get("APPLIED") or os.environ.get("SKIP_MIG") else open(os.path.join(HERE, "..", "supabase", "migrations", "20261201170000_admin_alarms.sql")).read()   # SKIP_MIG=1: the red run
ADM = "00000000-0000-0000-0000-0000000000a4"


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
        r = run(make_order("placed"), AGE(3), WATCH, final=ALARMS + ", " + ORD)   # 24 Dec 2026: the alarm comes at 4 minutes (CR-0171)
        self.assertEqual((r["alarms"], r["ord"]["status"]), ([], "placed"), r)

    def test_not_accepted_for_11_minutes_is_an_alarm_not_a_cancel(self):
        r = run(make_order("placed"), AGE(11), WATCH, final=ALARMS + ", " + ORD)
        self.assertEqual((r["alarms"], r["ord"]["status"]), (["not_accepted"], "placed"), r)

    def test_not_accepted_for_31_minutes_is_cancelled_for_the_customer(self):
        r = run(make_order("placed"), AGE(31), WATCH, final=ALARMS + ", " + ORD)
        self.assertEqual((r["ord"]["status"], r["ord"]["cancelled_by"]), ("cancelled", "admin"), r)
        self.assertEqual(r["ord"]["cancel_reason"], "The kitchen did not answer in 30 minutes.", r)
        self.assertEqual(r["alarms"], [], r)   # a cancelled order has no open alarm

    def test_the_auto_cancel_is_a_real_cancel_event_and_tells_the_customer(self):
        dev = f"insert into push_devices (session_id, platform, token) values ('{CUST}', 'android', 'tok-a')"
        r = run(make_order("placed"), dev, "update kitchens set synthetic = false", AGE(31), WATCH, final=f"(select coalesce(jsonb_agg(jsonb_build_object('actor', actor, 'reason', reason)), '[]'::jsonb) from order_events where order_id = '{O}' and event = 'order.cancelled') as ev, (select count(*) from notices where order_id = '{O}' and kind = 'no') as told")
        self.assertEqual(r["ev"], [{"actor": "system", "reason": "The kitchen did not answer in 30 minutes."}], r)
        self.assertEqual(r["told"], 1, r)

    def test_a_persons_cancel_still_works_through_the_core(self):
        r = run(make_order("placed"), f"select cancel_order_core('{O}', 'customer', null)", final=ORD + f", (select actor from order_events where order_id = '{O}' and event = 'order.cancelled') as actor")
        self.assertEqual((r["ord"]["status"], r["ord"]["cancelled_by"], r["actor"]), ("cancelled", "customer", "customer"), r)

    def test_an_accepted_order_is_never_cancelled_by_the_watch(self):
        r = run(make_order("accepted"), AGE(90), WATCH, final=ORD)
        self.assertEqual(r["ord"]["status"], "accepted", r)

    def test_ready_for_6_minutes_with_no_rider_is_an_alarm_and_a_second_run_adds_nothing(self):
        no_rider = [f"update orders set rider_id = null where id = '{O}'", "update riders set online = false"]   # nobody is online: the job looks for a rider first, and an order that finds one has no alarm
        r = run(make_order("ready"), *no_rider, EV("order.ready", 6), WATCH, WATCH, final=f"(select count(*) from order_alarms where kind = 'no_rider' and order_id = '{O}') as n")
        self.assertEqual(r["n"], 1, r)   # one row per order and kind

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


# QA call (1 Dec): admin_alarms_v1 gives the admin the open alarms, one plain fact each. Admins only.
def run_admin(*steps, final=f"(select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(admin_alarms_v1()) x where x ->> 'order_id' = '{O}') as a", as_admin=True):
    flat = [s for st in steps for s in (st if isinstance(st, list) else [st])]
    who_adm = ["reset role", "set local role authenticated", f"select set_config('request.jwt.claims', '{{\"sub\":\"{ADM if as_admin else OTHER_USER}\",\"role\":\"authenticated\"}}', true)"]
    r = sql("begin; " + "; ".join(SETUP) + f"; insert into auth.users (id) values ('{ADM}'); insert into admins (user_id) values ('{ADM}'); " + MIG + "; " + MIG_ADMIN + "; " + "; ".join(flat + who_adm + [f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]
from test_order_tracking import OTHER as OTHER_USER


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class AdminAlarms(unittest.TestCase):
    def test_a_a_not_admin_is_refused(self):
        r = sql("begin; " + "; ".join(SETUP) + "; " + MIG + "; " + MIG_ADMIN + f"; set local role authenticated; select set_config('request.jwt.claims', '{{\"sub\":\"{OTHER_USER}\",\"role\":\"authenticated\"}}', true); select admin_alarms_v1(); rollback;")
        self.assertIn("not_admin", str(r), r)

    def test_b_not_accepted_for_12_minutes_reads_in_plain_words(self):
        a = run_admin(make_order("placed"), AGE(12), WATCH)["a"]
        self.assertEqual([(x["kind"], x["fact"], x["order_id"]) for x in a], [("not_accepted", "Not accepted 12 min", O)], a)

    def test_c_no_rider_for_6_minutes(self):
        off = "update riders set online = false"   # every rider of the dev database, or a real one is assigned at Ready
        drop = f"delete from order_events where order_id = '{O}' and event = 'order.ready'"   # the move to Ready wrote one just now; events are frozen, so the trigger is off for this one delete
        a = run_admin(off, make_order("ready", rider=False), "set local session_replication_role = replica", drop, "set local session_replication_role = origin", EV("order.ready", 6), WATCH)["a"]
        self.assertEqual([x["fact"] for x in a], ["No rider 6 min"], a)

    def test_d_rider_phone_quiet_for_3_minutes(self):
        quiet = f"update riders set located_at = now() - interval '3 minutes' where user_id = '{RIDER}'"
        a = run_admin(make_order("out_for_delivery"), quiet, WATCH)["a"]
        self.assertEqual([x["fact"] for x in a if x["kind"] == "no_ping"], ["Rider phone quiet 3 min"], a)

    def test_e_a_resolved_alarm_is_not_listed(self):
        a = run_admin(make_order("placed"), AGE(12), WATCH, f"update orders set status = 'accepted' where id = '{O}'", WATCH)["a"]
        self.assertEqual(a, [], a)

    def test_f_slow_reads_as_a_ratio(self):
        a = run_admin(make_order("out_for_delivery"), EV("order.picked_up", 120), WATCH)["a"]
        slow = [x["fact"] for x in a if x["kind"] == "slow"]
        self.assertEqual(len(slow), 1, a)
        self.assertRegex(slow[0], r"^Slow: \d+(\.\d)?x ride$")

    def test_g_an_alarm_with_no_event_to_count_from_still_reads_a_fact(self):
        drop = f"delete from order_events where order_id = '{O}' and event in ('order.ready', 'order.picked_up')"
        old = f"update orders set updated_at = now() - interval '9 minutes' where id = '{O}'"
        for status, kind, word in (("ready", "no_rider", "No rider 9 min"), ("out_for_delivery", "slow", "Slow: ")):
            a = run_admin("update riders set online = false", make_order(status, rider=False), "set local session_replication_role = replica", drop, old, "set local session_replication_role = origin",
                          f"insert into order_alarms (order_id, kind) values ('{O}', '{kind}')")["a"]
            self.assertEqual(len(a), 1, a)
            self.assertIsNotNone(a[0]["fact"], a)
            self.assertTrue(a[0]["fact"].startswith(word), a)
