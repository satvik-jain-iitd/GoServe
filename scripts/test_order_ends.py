# The review of 24 Dec 2026: how an order ends, and how its rider is changed (20261225120000_order_ends.sql). Every check ends in ROLLBACK, except the two that need two people at
# once: they run only on a throwaway local database (GS_DB_URL) and clean up after themselves.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_order_ends.py
import os, sys, threading, time, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import DB_URL, TOKEN, sql, migration_inside
from test_order_tracking import CUST, K, O, OTHER, RIDER, SETUP, make_order, who

MIG = migration_inside(["20261225120000_order_ends.sql"], "to_regproc('public.rider_change_v1') is not null")
COOK, ADM, R2 = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("c5", "c6", "c7")]
MORE = [f"insert into auth.users (id) values ('{COOK}'), ('{ADM}'), ('{R2}')", f"insert into kitchen_staff (kitchen_id, user_id) values ('{K}', '{COOK}')", f"insert into admins (user_id) values ('{ADM}')",
        f"insert into riders (user_id, online, lat, lng, located_at) values ('{R2}', false, 28.59, 77.20, now())", "update settings set value = 'false' where name in ('drop_code_on', 'pickup_code_on')",
        "alter table orders disable trigger orders_dispatch"]
AGE = lambda m: f"update orders set created_at = now() - interval '{m} minutes' where id = '{O}'"
EV = lambda ev, m: f"insert into order_events (order_id, kitchen_id, session_id, event, created_at) select id, kitchen_id, session_id, '{ev}', now() - interval '{m} minutes' from orders where id = '{O}'"
ORD = f"(select row_to_json(x) from (select status, rider_id, paid_by, cancelled_by, cancel_reason from orders where id = '{O}') x) as ord"
RES = "(select jsonb_agg(r order by i) from res) as rs"
CODE = f"insert into res (r) select to_jsonb(pickup_code) from order_codes where order_id = '{O}'"
named = f"update orders set rider_id = '{RIDER}' where id = '{O}'"
on = lambda name: f"update settings set value = 'true' where name = '{name}'"


def run(*steps, final=ORD + ", " + RES):
    def flat(x):
        return [y for e in x for y in flat(e)] if isinstance(x, (list, tuple)) else [x]
    r = sql("begin; " + "; ".join(SETUP + ([MIG] if MIG else []) + MORE + flat(steps) + ["reset role", f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


def ask(uid, call):
    return who(uid) + [f"insert into res (r) select to_jsonb({call})", "reset role"]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class OrderEnds(unittest.TestCase):
    def test_one_broken_order_never_stops_the_others(self):
        o2 = O.replace("f1", "f2")
        bad = f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, pin_code, created_at) values ('{o2}', '{K}', '{CUST}', 'k2', '[]', 100, 'x', '119999', now() - interval '40 minutes')"
        trip = [f"create function boom() returns trigger language plpgsql as $$ begin if new.id = '{o2}' then raise exception 'boom'; end if; return new; end $$", "create trigger a_boom before update of status on orders for each row execute function boom()"]
        r = run(make_order("placed"), AGE(31), bad, trip, "select order_watch_v2()", final=ORD + f", (select status from orders where id = '{o2}') as other")
        self.assertEqual((r["ord"]["status"], r["other"]), ("cancelled", "placed"), r)

    def test_a_cancelled_or_delivered_order_is_not_cancelled_again(self):
        for state, word in (("delivered", "already_delivered"),):
            with self.assertRaises(AssertionError) as e:
                run(make_order(state), f"select cancel_order_core('{O}', 'admin', 'x')")
            self.assertIn(word, str(e.exception))

    def test_a_rider_who_does_not_come_is_replaced_with_a_new_code_and_the_admin_sees_it(self):
        quiet = f"update riders set located_at = now() - interval '10 minutes' where user_id = '{RIDER}'"
        free = f"update riders set online = true, located_at = now() where user_id = '{R2}'"
        r = run(make_order("ready"), named, EV("order.ready", 9), quiet, free, CODE, "select order_watch_v2()", CODE, ask(ADM, "admin_alarms_v1()"),
                final=ORD + ", " + RES + f", (select jsonb_agg(event order by id) from order_events where order_id = '{O}') as ev")
        self.assertEqual(r["ord"]["rider_id"], R2, r)
        self.assertNotEqual(r["rs"][0], r["rs"][1], "the first rider knows the old code")
        self.assertIn("order.unassigned", r["ev"])
        self.assertIn("Rider did not come", str(r["rs"][2]))

    def test_a_rider_whose_phone_talks_is_left_alone_and_so_is_food_on_the_road(self):
        fresh = f"update riders set located_at = now() where user_id = '{RIDER}'"
        self.assertEqual(run(make_order("ready"), named, EV("order.ready", 30), fresh, "select order_watch_v2()")["ord"]["rider_id"], RIDER)
        gone = f"update riders set located_at = now() - interval '30 minutes', online = false where user_id = '{RIDER}'"
        self.assertEqual(run(make_order("out_for_delivery"), EV("order.ready", 30), gone, "select order_watch_v2()")["ord"]["rider_id"], RIDER)

    def test_kitchen_and_admin_change_the_rider_by_hand_nobody_else(self):
        up = f"update riders set online = true where user_id = '{R2}'"
        call = f"rider_change_v1('{O}', '{R2}')"
        for u in (COOK, ADM):
            r = run(make_order("ready"), named, up, ask(u, call))
            self.assertEqual((r["rs"][0]["ok"], r["ord"]["rider_id"]), (True, R2), r)
        for u in (CUST, RIDER, OTHER):
            r = run(make_order("ready"), named, up, ask(u, call))
            self.assertEqual((r["rs"][0]["error"], r["ord"]["rider_id"]), ("not_allowed", RIDER), r)
        r = run(make_order("ready"), named, ask(COOK, call))
        self.assertEqual(r["rs"][0]["error"], "rider_not_available", r)
        r = run(make_order("out_for_delivery"), up, ask(COOK, call))
        self.assertEqual((r["rs"][0]["error"], r["ord"]["rider_id"]), ("illegal_step", RIDER), r)

    def test_a_customer_confirms_only_food_that_is_on_its_way_and_not_with_the_door_code_on(self):
        yes = ask(CUST, f"act_on_order('{O}', 'confirm', null)")
        self.assertEqual(run(make_order("ready"), yes)["ord"]["status"], "ready")
        self.assertEqual(run(make_order("out_for_delivery"), yes)["ord"]["status"], "delivered")
        self.assertEqual(run(make_order("out_for_delivery"), on("drop_code_on"), yes)["ord"]["status"], "out_for_delivery")

    def test_cash_can_be_written_down_after_the_customers_own_yes_also_with_the_door_code_on(self):
        yes = ask(CUST, f"act_on_order('{O}', 'confirm', null)")
        cash = ask(RIDER, f"rider_deliver_v1('{O}', null, 'cash')")
        r = run(make_order("out_for_delivery"), yes, on("drop_code_on"), cash, cash)
        self.assertEqual((r["ord"]["paid_by"], r["rs"][1]["ok"]), ("cash", True), r)
        self.assertEqual(r["rs"][2]["ok"], False, "the second tap changes nothing")

    def test_not_delivered_tapped_again_after_a_lost_answer_is_a_yes(self):
        no = who(RIDER) + [f"select rider_refused('{O}')", "reset role"]
        r = run(make_order("out_for_delivery"), no, no, final=ORD + f", (select count(*) from order_events where order_id = '{O}' and event = 'order.cancelled') as n")
        self.assertEqual((r["ord"]["status"], r["n"]), ("cancelled", 1), r)

    def test_a_cooks_reason_has_a_longest_length(self):
        long = "x" * 201
        r = run(make_order("placed"), ask(COOK, f"act_on_order('{O}', 'cancel', '{long}')"))
        self.assertEqual((r["rs"][0]["error"], r["ord"]["status"]), ("reason_too_long", "placed"), r)


@unittest.skipUnless(DB_URL, "needs a throwaway local database: two people at once")
class TwoAtOnce(unittest.TestCase):
    def setUp(self):
        self.gone()
        for q in [s for s in SETUP if "temp table" not in s and "grant" not in s] + MORE[:4] + make_order("placed") + [AGE(31)]:
            r = sql(q); self.assertNotIn("error", r if isinstance(r, dict) else {}, q)

    def tearDown(self):
        self.gone()

    def gone(self):
        ids = ", ".join(f"'{u}'" for u in (CUST, RIDER, OTHER, COOK, ADM, R2))
        sql(f"begin; set local goserve.reset = 'on'; delete from order_events where kitchen_id = '{K}'; delete from orders where kitchen_id = '{K}'; delete from kitchen_staff where kitchen_id = '{K}'; delete from riders where user_id in ({ids}); "
            f"delete from admins where user_id in ({ids}); delete from kitchens where id = '{K}'; delete from pin_points where pin = '119999'; delete from auth.users where id in ({ids}); commit;")

    def test_a_cooks_accept_in_the_same_second_wins_over_the_clock(self):
        import psycopg
        with psycopg.connect(DB_URL) as cook:
            for s in who(COOK):
                cook.execute(s)
            said = cook.execute(f"select act_on_order('{O}', 'accept', null) ->> 'ok'").fetchone()[0]
            out = {}
            t = threading.Thread(target=lambda: out.update(r=sql("select order_watch_v2()")))
            t.start(); time.sleep(0.6); cook.commit(); t.join(10)
        st = sql(f"select status from orders where id = '{O}'")[0]["status"]
        self.assertEqual((said, st), ("true", "accepted"), out)


if __name__ == "__main__":
    unittest.main()
