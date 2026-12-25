# The admin app's server part (20261227120000_admin_day.sql): the cancel with a reason, what needs him, one order, money back, a kitchen that leaves, the numbers, is everything working. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_admin_day.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN
from test_order_facts import ADM, COOK, PLACE, run
from test_order_tracking import CUST, K, O, RIDER, who

ask = lambda call: f"insert into res (r) select to_jsonb({call})"
OFF = "alter table orders disable trigger user"
MONEY_ON = "alter table orders enable trigger orders_money_log"
GONE = ["alter table orders disable trigger user", PLACE, f"update orders set status = 'delivered', rider_id = '{RIDER}', delivered_at = now(), paid_by = 'cash' where id = '{O}'"]
stars = lambda food, rider="null": f"insert into order_ratings (order_id, food_score, rider_score, kitchen_id) values ('{O}', {food}, {rider}, '{K}')"
kinds = lambda r: [n["kind"] for n in r["needs"]]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class AdminDay(unittest.TestCase):
    def test_nobody_else_gets_an_answer(self):
        for p in (CUST, COOK, RIDER):
            for call in ("admin_cancel_v1('%s', 'twice')" % O, "admin_answer_v1('%s', 'stars')" % O, "admin_money_back_v1('%s')" % O, "admin_kitchen_leaves_v1('%s')" % K):
                self.assertEqual(run(GONE, who(p), ask(call))["rs"][0]["error"], "not_allowed", (p, call))
        for call in ("admin_orders_v1()", "admin_order_v1('%s')" % O, "admin_rider_v1('%s')" % RIDER, "admin_numbers_v1(current_date)", "admin_working_v1()"):
            with self.assertRaises(Exception):
                r = run(GONE, who(CUST), ask(call))
                assert "not_admin" not in str(r), r

    def test_cancel_with_a_reason_the_customer_reads_a_sentence(self):
        r = run(OFF, PLACE, who(ADM), ask(f"admin_cancel_v1('{O}', 'other', ' ')"), ask(f"admin_cancel_v1('{O}', 'nonsense')"), ask(f"admin_cancel_v1('{O}', 'no_rider')"), ask(f"admin_cancel_v1('{O}', 'twice')"), "reset role",
                final=f"(select row_to_json(o) from (select status, cancelled_by, cancel_reason, cancel_code from orders where id = '{O}') o) as o")
        self.assertEqual([x.get("error") for x in r["rs"]], ["reason_required", "reason_required", None, "already_done"], r)
        self.assertEqual(r["o"], {"status": "cancelled", "cancelled_by": "admin", "cancel_reason": "No rider was free.", "cancel_code": "no_rider"}, r)

    def test_low_stars_need_him_until_he_calls_and_new_stars_ask_again(self):
        r = run(GONE, stars(2, 5), who(ADM), ask("admin_orders_v1()"), ask(f"admin_answer_v1('{O}', 'stars')"), ask("admin_orders_v1()"), "reset role", f"update admin_answers set at = now() - interval '1 hour'", "alter table order_ratings disable trigger user",
                f"update order_ratings set food_score = 1, updated_at = now() where order_id = '{O}'", who(ADM), ask("admin_orders_v1()"))["rs"]
        self.assertEqual([kinds(r[0]), r[1]["ok"], kinds(r[2]), kinds(r[3])], [["stars"], True, [], ["stars"]], r)
        self.assertEqual((r[0]["needs"][0]["stars"], r[0]["needs"][0]["about"], r[3]["needs"][0]["stars"]), (2, "food", 1), r)
        self.assertEqual(kinds(run(GONE, stars(5, 1), who(ADM), ask("admin_orders_v1()"))["rs"][0]), ["stars"])
        self.assertEqual(kinds(run(GONE, stars(3, 4), who(ADM), ask("admin_orders_v1()"))["rs"][0]), [])

    def test_money_not_collected_stays_until_called_or_paid(self):
        due = [GONE, f"update orders set paid_by = null, money_due_reason = 'will_pay_later' where id = '{O}'"]
        r = run(due, who(ADM), ask("admin_orders_v1()"), ask(f"admin_order_v1('{O}')"), ask(f"money_due_paid_v1('{O}', 'upi_door')"), ask("admin_orders_v1()"), ask(f"admin_order_v1('{O}')"))["rs"]
        self.assertEqual([kinds(r[0]), r[1]["asks"]["money"], r[2]["ok"], kinds(r[3]), r[4]["asks"]["money"]], [["money"], True, True, [], False], r)
        r = run(due, who(ADM), ask(f"admin_answer_v1('{O}', 'money')"), ask("admin_orders_v1()"), ask(f"admin_order_v1('{O}')"))["rs"]
        self.assertEqual((kinds(r[1]), r[2]["asks"]["money"]), ([], True), r)   # off the card, but the order's page still says the money is missing

    def test_all_the_money_back_once_and_the_upi_id_is_never_stored(self):
        r = run(GONE, stars(1), who(ADM), ask(f"admin_money_back_v1('{O}')"), ask(f"admin_money_back_v1('{O}')"), ask("admin_orders_v1()"), ask(f"admin_order_v1('{O}')"), "reset role",
                final=f"(select jsonb_agg(row_to_json(x)) from (select route, state, amount_paise from refunds where order_id = '{O}') x) as f, (select jsonb_agg(kind order by kind) from money_log where order_id = '{O}') as m")
        self.assertEqual((r["rs"][0], r["rs"][1]["error"], kinds(r["rs"][2]), r["rs"][3]["back"]["state"]), ({"ok": True, "by_hand": True}, "already_done", [], "done"), r)
        self.assertEqual(r["f"], [{"route": "by_hand", "state": "done", "amount_paise": 14000}], r)
        self.assertEqual(sorted(r["m"]), ["credit", "refund"], r)
        self.assertEqual(run(GONE, f"update orders set paid_by = null where id = '{O}'", who(ADM), ask(f"admin_money_back_v1('{O}')"))["rs"][0]["error"], "nothing_paid")

    def test_paid_online_goes_back_through_the_gateway(self):
        r = run(OFF, PLACE, f"update orders set status = 'delivered', delivered_at = now(), payment_method = 'online', paid_at = now(), paid_by = 'online' where id = '{O}'",
                f"insert into payments (order_id, provider, provider_order_id, provider_payment_id, amount_paise, status) values ('{O}', 'razorpay', 'order_1', 'pay_1', 14000, 'paid')", who(ADM), ask(f"admin_money_back_v1('{O}')"), "reset role",
                final=f"(select jsonb_agg(row_to_json(x)) from (select f.route, f.state, f.amount_paise, p.status from refunds f join payments p on p.id = f.payment_id where f.order_id = '{O}') x) as f")
        self.assertEqual((r["rs"][0], r["f"]), ({"ok": True, "by_hand": False}, [{"route": "gateway", "state": "due", "amount_paise": 14000, "status": "refund_due"}]), r)

    def test_an_alarm_leaves_the_list_the_moment_the_order_moves_on(self):
        late = [OFF, PLACE, f"insert into order_alarms (order_id, kind) values ('{O}', 'not_accepted')"]
        one = lambda *move: run(*late, *move, who(ADM), ask("admin_orders_v1()"), ask(f"admin_order_v1('{O}')"))["rs"]
        a = one(); self.assertEqual((kinds(a[0]), a[1]["alarm"]["kind"]), (["alarm"], "not_accepted"), a)
        for status in ("accepted", "cancelled"):   # the clock closes the alarm only at its next minute
            a = one(f"update orders set status = '{status}' where id = '{O}'"); self.assertEqual((kinds(a[0]), a[1]["alarm"]), ([], None), (status, a))

    def test_a_kitchen_leaves_and_its_last_order_is_finished_by_its_staff(self):
        go = "alter table orders enable trigger zz_kitchen_let_go"
        staff = f"insert into res (r) select to_jsonb(count(*)) from kitchen_staff where kitchen_id = '{K}'"
        r = run(OFF, go, PLACE, f"update orders set status = 'ready', rider_id = '{RIDER}' where id = '{O}'", who(ADM), ask(f"admin_kitchen_leaves_v1('{K}')"), "reset role", staff, f"update orders set status = 'delivered', delivered_at = now(), paid_by = 'cash' where id = '{O}'", staff,
                f"update orders set cash_handed_at = now() where id = '{O}'", staff, final=f"(select row_to_json(k) from (select active, open from kitchens where id = '{K}') k) as k")
        self.assertEqual((r["rs"], r["k"]), ([{"ok": True, "open_orders": 1}, 1, 1, 0], {"active": False, "open": False}), r)
        r = run(OFF, go, PLACE, f"update orders set status = 'out_for_delivery', rider_id = '{RIDER}' where id = '{O}'", who(ADM), ask(f"admin_kitchen_leaves_v1('{K}')"), "reset role", f"update orders set status = 'delivered', delivered_at = now() where id = '{O}'", staff,
                f"update orders set paid_by = 'upi_door' where id = '{O}'", staff)["rs"]   # how it was paid is written a moment after Delivered
        self.assertEqual(r[1:], [1, 0], r)
        r = run(who(ADM), ask(f"admin_kitchen_leaves_v1('{K}')"), "reset role", staff)["rs"]
        self.assertEqual(r, [{"ok": True, "open_orders": 0}, 0], r)

    def test_the_numbers_of_a_day(self):
        day = "(now() at time zone 'Asia/Kolkata')::date"
        r = run(GONE, f"update orders set arrive_by = now() + interval '5 minutes', created_at = now() - interval '24 minutes' where id = '{O}'", stars(4, 5), who(ADM), ask(f"admin_numbers_v1({day})"), ask(f"admin_numbers_v1({day} - 400)"))["rs"]
        n = r[0]
        if n["orders"]:   # in the first 24 minutes of an Indian day the order is yesterday's
            self.assertEqual([n[k] for k in ("cash_paise", "orders", "delivered", "live", "cancelled", "on_time", "timed", "door_min", "food", "riders", "people", "before")], [14000, 1, 1, 0, 0, 1, 1, 24, 4.0, 5.0, 1, 0], n)
            self.assertEqual([(k["orders"], k["cash_paise"]) for k in n["kitchens"] if k["id"] == K], [(1, 14000)], n)
        self.assertEqual((r[1]["orders"], r[1]["cash_paise"], r[1]["door_min"], r[1]["food"]), (0, 0, None, None), r[1])

    def test_a_riders_day(self):
        r = run(GONE, who(ADM), ask(f"admin_rider_v1('{RIDER}')"))["rs"][0]
        self.assertEqual((r["today"], r["week"], r["said"]["orders"]), (1, 1, 0), r)

    def test_is_everything_working(self):
        tick = "insert into job_runs (name, ran_at) values ('tick', now()) on conflict (name) do update set ran_at = now()"
        fail = lambda s: f"insert into run_log (workflow, request_id, status, duration_ms, created_at) values ('fn:orders', gen_random_uuid()::text, 502, 5, now() - interval '{s} seconds')"
        ok = "insert into run_log (workflow, request_id, status, duration_ms, created_at) values ('fn:orders', gen_random_uuid()::text, 201, 5, now())"
        device = f"insert into notice_devices (person, app, kind, address, seen_at, beats) values ('{COOK}', 'kitchen', 'android', 'a1', now(), true)"
        look = [who(ADM), ask("admin_working_v1()"), ask("admin_orders_v1()"), "reset role"]
        r = run(tick, "delete from run_log", device, look, fail(100), fail(60), look, fail(30), look, ok, look)["rs"]
        self.assertEqual([bool(x["stopped_at"]) for x in r[::2]], [False, False, True, False], r)
        self.assertEqual([kinds(x)[:1] for x in r[1::2]], [[], [], ["stopped"], []], r)
        self.assertEqual([(k["phones"], k["beats"]) for k in r[0]["kitchens"] if k["id"] == K], [(1, True)], r[0])
        r = run("insert into job_runs (name, ran_at) values ('tick', now() - interval '10 minutes') on conflict (name) do update set ran_at = excluded.ran_at", "delete from run_log", look)["rs"]
        self.assertTrue(r[0]["stopped_at"], r)


if __name__ == "__main__":
    unittest.main()
