# Stage 9, part 7 (supabase/ai/170_later_order.sql): an order for later. Runs only where scripts/ai_sql.sh was laid on. Every check ends in ROLLBACK.
import json, unittest
from test_schema import TOKEN, sql
import test_safe_doors as D
from test_notices import ADM, COOK, CUST, K, O, O2, ask, go, order, run
from test_order_tracking import OTHER

ON = bool(TOKEN) and sql("select to_regprocedure('place_order_later_v1(jsonb)') is not null as x")[0]["x"]
SLOT = lambda ahead=45: f"to_timestamp(ceil(extract(epoch from now() + interval '{ahead} minutes') / 1800) * 1800)"   # the next half hour that starts at least so many minutes from now
ALWAYS = "update kitchens set open = true, active = true, opens_at = null, closes_at = null, busy_until = null"
later = lambda o=O, ahead=45: [f"select set_config('goserve.deliver_from', ({SLOT(ahead)})::text, true)", order(o), "select set_config('goserve.deliver_from', '', true)"]
MIN = lambda col: f"round(extract(epoch from {col} - now()) / 60)"
sql_job = lambda: "select 1"
ROW = f"(select row_to_json(x) from (select deliver_from = {SLOT()} as kept, {MIN('deliver_from')} as ahead, {MIN('promised_at - deliver_from + now()')} as promise, ready_by <= deliver_from as before, arrive_by + interval '10 minutes' = promised_at as there from orders where id = '{O}') x) as o"


def place(ahead=45, key="k1", at=None, **more):
    p = {"session": D.ME, "key": key, "kitchen": D.KID, "lines": json.loads(D.P.LINES), "address": "Flat 4, Green Park", "item_total": 32000, "bill": json.loads(D.P.BILL), "method": "cod", **more}
    return f"insert into res (r) select place_order_later_v1('{json.dumps(p)}'::jsonb || jsonb_build_object('deliver_from', {at or SLOT(ahead)}))"


@unittest.skipUnless(ON, "the AI part is not on this database")
class Held(unittest.TestCase):
    def test_it_keeps_its_time_and_its_promise_is_the_end_of_the_half_hour(self):
        o = run(ALWAYS, later(), final=ROW)["o"]
        self.assertEqual((o["kept"], o["promise"], o["before"], o["there"]), (True, 30, True, True), o)
        self.assertTrue(45 <= o["ahead"] <= 75, o)

    def test_an_order_for_now_is_as_before(self):
        r = run(ALWAYS, order(), final=f"(select row_to_json(x) from (select deliver_from, ready_by, {MIN('promised_at')} as promise from orders where id = '{O}') x) as o")["o"]
        self.assertEqual(r, {"deliver_from": None, "ready_by": None, "promise": 45})

    def test_the_customer_reads_the_minutes_to_his_time_until_the_food_is_ready(self):
        eta = f"(select eta_lo_min from order_tracking where order_id = '{O}') as n"
        placed, accepted, ready = run(ALWAYS, later(), final=eta)["n"], run(ALWAYS, later(), go("accepted"), final=eta)["n"], run(ALWAYS, later(), go("accepted", "preparing", "ready"), final=eta)["n"]
        self.assertTrue(45 <= placed <= 75 and 45 <= accepted <= 75, (placed, accepted))
        self.assertTrue(ready is None or ready < 30, ready)
        self.assertEqual(run(ALWAYS, later(), final=f"(select eta_late from order_tracking where order_id = '{O}') as n")["n"], False)

    def test_a_yes_that_comes_too_late_moves_the_times(self):
        r = run(ALWAYS, later(), f"update orders set deliver_from = now() + interval '9 minutes', ready_by = now() + interval '2 minutes' where id = '{O}'", go("accepted"),
                final=f"(select row_to_json(x) from (select {MIN('ready_by')} as ready, {MIN('arrive_by - ready_by + now()')} as ride from orders where id = '{O}') x) as o")["o"]
        self.assertEqual((r["ready"] >= 10, r["ride"]), (True, 7), r)   # the kitchen needs its cooking time from the yes on

    def test_late_is_what_comes_after_his_half_hour_in_every_count(self):
        done = lambda after: [ALWAYS, later(), go("accepted", "preparing", "ready", "out_for_delivery"), f"update orders set status = 'delivered' where id = '{O}'", f"update orders set delivered_at = deliver_from + interval '{after} minutes' where id = '{O}'"]
        n = f"(select count(*) from orders where id = '{O}' and delivered_at <= arrive_by + interval '10 minutes') as n"
        self.assertEqual((run(done(29), final=n)["n"], run(done(31), final=n)["n"]), (1, 0))
        self.assertEqual(run(ALWAYS, sql_job(), final="(select count(*) from cron.job where jobname = 'goserve-morning-brief') as n")["n"], 0)

    def test_who_reads_what(self):
        r = run(ALWAYS, later(), order(O2), ask(CUST, f"my_later_v1('{O}')"), ask(OTHER, f"my_later_v1('{O}')"), ask(CUST, f"my_later_v1('{O2}')"), ask(COOK, f"kitchen_later_v1('{K}')"), ask(CUST, f"later_offer_v1('{K}')"))["rs"]
        self.assertEqual((r[0] is not None, r[1], r[2]), (True, None, None), r)
        self.assertEqual(([x["id"] for x in r[3]], r[3][0]["for"] == r[0], r[3][0]["start"] < r[3][0]["for"]), ([O], True, True), r)
        offer = r[4]
        self.assertEqual((offer["state"], list(offer["booked"].values()), offer["nowMin"], offer["hours"]["open"]), ("open", [1], 45, True), offer)
        with self.assertRaisesRegex(Exception, "not_staff"):
            run(ask(CUST, f"kitchen_later_v1('{K}')"))

    def test_the_kitchens_busy_button_counts_as_busy(self):
        r = run(ALWAYS, "update kitchens set busy_until = now() + interval '30 minutes'", ask(CUST, f"later_offer_v1('{K}')"))["rs"][0]
        self.assertEqual((r["state"], r["nowMin"]), ("slow", 60))


@unittest.skipUnless(ON, "the AI part is not on this database")
class Door(unittest.TestCase):
    N = "(select jsonb_agg(r order by i) from res) as rs, (select count(*) from orders) as n, (select count(*) from orders where deliver_from is not null) as later"

    def test_placed_through_the_door_once_however_often_it_is_sent(self):
        r = D.run(ALWAYS, place(), place(), final=self.N)
        self.assertEqual(([(x["ok"], x.get("created")) for x in r["rs"]], r["n"], r["later"]), ([(True, True), (True, False)], 1, 1), r)

    def test_without_a_time_it_is_the_usual_door(self):
        r = D.run(ALWAYS, place(at="null"), final=self.N)
        self.assertEqual((r["rs"][0]["ok"], r["n"], r["later"]), (True, 1, 0), r)

    def test_a_time_that_is_not_open_is_refused_and_nothing_is_placed(self):
        closed = "update kitchens set opens_at = (now() at time zone 'Asia/Kolkata')::time - interval '2 hours', closes_at = (now() at time zone 'Asia/Kolkata')::time + interval '20 minutes'"
        for name, steps in {"too soon": [place(at="now() + interval '10 minutes'")], "not a half hour": [place(at=f"{SLOT()} + interval '7 minutes'")], "too far": [place(ahead=150)], "not a time": [place(at="'soon'::text")], "closed by then": [closed, place()]}.items():
            r = D.run(ALWAYS, *steps, final=self.N)
            self.assertEqual((r["rs"][0].get("error"), r["n"]), ("slot_not_open", 0), (name, r))

    def test_a_half_hour_takes_eight_orders(self):
        full = f"insert into orders (kitchen_id, session_id, client_order_key, items, total_paise, address, pin_code, status, deliver_from) select '{D.KID}', 'x', 'f' || i, '[]', 100, 'x', '110016', 'accepted', {SLOT()} from generate_series(1, 8) i"
        r = D.run(ALWAYS, "alter table orders disable trigger orders_later_slot_guard", full, place(), final=self.N)
        self.assertEqual((r["rs"][0].get("error"), r["n"]), ("slot_not_open", 8), r)
        r = D.run(ALWAYS, "alter table orders disable trigger orders_later_slot_guard", full, "update orders set status = 'cancelled' where client_order_key = 'f1'", place(), final=self.N)
        self.assertEqual((r["rs"][0]["ok"], r["later"]), (True, 9), r)


if __name__ == "__main__":
    unittest.main()
