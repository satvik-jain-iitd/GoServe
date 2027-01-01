# The review of 24 Dec 2026: money owed back is written once and really leaves (20261225130000_money_owed.sql). Every check ends in ROLLBACK; the two-people check runs only on a throwaway local database.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_money_owed.py
import os, sys, threading, time, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import DB_URL, TOKEN, sql, migration_inside
from test_order_tracking import CUST, K, O, OTHER, RIDER, SETUP, make_order, who

MIG = [m for m in (migration_inside(["20261225120000_order_ends.sql"], "to_regproc('public.rider_change_v1') is not null"), migration_inside(["20261225130000_money_owed.sql"], "to_regclass('public.refunds') is not null")) if m]
ADM = "00000000-0000-0000-0000-0000000000c6"
MORE = [f"insert into auth.users (id) values ('{ADM}')", f"insert into admins (user_id) values ('{ADM}')", "alter table orders disable trigger orders_dispatch", "update settings set value = 'false' where name in ('drop_code_on', 'pickup_code_on')"]
PAY = lambda g="g1", st="created": [f"insert into payments (order_id, provider, provider_order_id, amount_paise, status) values ('{O}', 'fake', '{g}', 100, '{st}')", f"update orders set payment_method = 'online' where id = '{O}'"]
paid = lambda g="g1", p="p1": f"insert into res (r) select payment_paid_v2('fake', '{g}', '{p}')"
AGE = lambda m: f"update orders set created_at = now() - interval '{m} minutes' where id = '{O}'"
REF = "(select jsonb_agg(jsonb_build_object('source', left(source, 8), 'state', state, 'paise', amount_paise, 'pid', provider_payment_id, 'tries', tries, 'why', why) order by id) from refunds) as refunds"
ALL = f"(select row_to_json(x) from (select status, paid_by, payment_method, cancel_reason, paid_at is not null as paid from orders where id = '{O}') x) as ord, (select jsonb_agg(r order by i) from res) as rs, (select jsonb_agg(status order by created_at, provider_order_id) from payments) as pays, " + REF


def run(*steps, final=ALL):
    def flat(x):
        return [y for e in x for y in flat(e)] if isinstance(x, (list, tuple)) else [x]
    r = sql("begin; " + "; ".join(MIG + SETUP + MORE + ["delete from refunds", "delete from payments"] + flat(steps) + ["reset role", f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


def ask(uid, call):
    return who(uid) + [f"insert into res (r) select to_jsonb({call})", "reset role"]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class MoneyOwed(unittest.TestCase):
    def test_money_pays_a_living_order_and_is_never_the_riders_cash(self):
        r = run(make_order("placed"), PAY(), paid())
        self.assertEqual((r["ord"]["paid"], r["ord"]["paid_by"], r["pays"], r["refunds"]), (True, "online", ["paid"], None), r)

    def test_money_after_the_order_ended_is_owed_back_once_and_never_answered_closed(self):
        r = run(make_order("placed"), PAY(), f"select cancel_order_core('{O}', 'admin', 'x')", paid(), paid())
        self.assertEqual((r["ord"]["status"], r["ord"]["paid"], r["pays"]), ("cancelled", False, ["late"]), r)
        self.assertEqual([x["ok"] for x in r["rs"]], [True, True])
        self.assertEqual([(x["state"], x["paise"], x["pid"]) for x in r["refunds"]], [("due", 100, "p1")], r)

    def test_money_after_the_switch_to_cash_pays_the_order(self):
        r = run(make_order("placed"), PAY(), f"select payment_switch_to_cash_v2('{O}', '{CUST}')", paid())
        self.assertEqual((r["ord"]["payment_method"], r["ord"]["paid_by"], r["refunds"]), ("online", "online", None), r)

    def test_a_second_payment_on_a_paid_order_is_owed_back(self):
        r = run(make_order("placed"), PAY(), f"select payment_switch_to_cash_v2('{O}', '{CUST}')", PAY("g2"), paid("g2", "p2"), paid("g1", "p1"))
        self.assertEqual((sorted(r["pays"]), [x["pid"] for x in r["refunds"]]), (["late", "paid"], ["p1"]), r)

    def test_every_way_to_cancel_a_paid_order_writes_the_one_row(self):
        for end in (f"select cancel_order_core('{O}', 'admin', 'x')", who(CUST) + [f"select act_on_order('{O}', 'cancel', null)", "reset role"], [AGE(31), f"update orders set paid_at = now() - interval '31 minutes' where id = '{O}'", "select order_watch_v2()"]):
            r = run(make_order("placed"), PAY(), paid(), end)
            self.assertEqual((r["ord"]["status"], r["pays"], len(r["refunds"] or [])), ("cancelled", ["refund_due"], 1), r)
        r = run(make_order("out_for_delivery"), PAY(), paid(), who(RIDER), f"select rider_refused('{O}')", "reset role")
        self.assertEqual((r["pays"], len(r["refunds"])), (["refund_due"], 1), r)

    def test_the_worker_takes_a_row_once_sends_it_and_the_gateway_has_the_last_word(self):
        due = [make_order("placed"), PAY(), paid(), f"select cancel_order_core('{O}', 'admin', 'x')"]
        take = "insert into res (r) select coalesce(jsonb_agg(to_jsonb(t) ->> 'state'), '[]') from refund_take_v1(10) t"
        r = run(due, take, take, "select refund_sent_v1(id, 'r1') from refunds")
        self.assertEqual((r["rs"][1:], r["refunds"][0]["state"], r["pays"]), ([["sending"], []], "sent", ["refund_due"]), r)   # taken is not yet with the customer
        r = run(due, take, "select refund_sent_v1(id, 'r1') from refunds", "select refund_word_v1('fake', 'r1', 'p1', true)", "select refund_sent_v1(id, 'r1') from refunds")
        self.assertEqual((r["refunds"][0]["state"], r["pays"]), ("done", ["refunded"]), r)
        r = run(due, take, "select refund_sent_v1(id, 'r1') from refunds", "select refund_word_v1('fake', 'r1', 'p1', false)")
        self.assertEqual((r["refunds"][0]["state"], r["pays"]), ("stuck", ["refund_due"]), r)   # never "refunded" when it was not

    def test_a_refund_the_gateway_never_spoke_of_again_is_asked_about(self):
        due = [make_order("placed"), PAY(), paid(), f"select cancel_order_core('{O}', 'admin', 'x')", "select refund_take_v1(10)", "select refund_sent_v1(id, 'r1') from refunds"]
        q = "insert into res (r) select coalesce(jsonb_agg(a.provider_refund_id), '[]') from refunds_to_ask_v1(10) a"
        self.assertEqual(run(due, q, "update refunds set claimed_at = now() - interval '2 hours'", "insert into res (r) select to_jsonb(money_tend_v1())", q, q)["rs"][1:], [[], True, ["r1"], []])

    def test_another_amount_or_currency_pays_nothing_and_waits_for_a_person(self):
        for amount, cur in ((99, "INR"), (100, "USD")):
            r = run(make_order("placed"), PAY(), f"insert into res (r) select payment_paid_v3('fake', 'g1', 'p1', {amount}, '{cur}')")
            self.assertEqual((r["rs"][0]["held"], r["ord"]["paid"], r["refunds"][0]["state"], len(r["refunds"])), (True, False, "stuck", 1), r)
        r = run(make_order("placed"), PAY(), "insert into res (r) select payment_paid_v3('fake', 'g1', 'p1', 100, 'INR')")
        self.assertEqual((r["ord"]["paid"], r["refunds"]), (True, None), r)

    def test_a_refund_that_fails_is_tried_again_later_and_after_eight_a_person_must_look(self):
        due = [make_order("placed"), PAY(), paid(), f"select cancel_order_core('{O}', 'admin', 'x')"]
        once = ["select refund_take_v1(10)", "select refund_failed_v1(id, 'down') from refunds"]
        r = run(due, once, final=ALL + ", (select next_at > now() + interval '1 minute' from refunds) as later, (select count(*) from refund_take_v1(10)) as now_n")
        self.assertEqual((r["refunds"][0]["state"], r["later"], r["now_n"]), ("due", True, 0), r)
        r = run(due, [once + ["update refunds set next_at = now()"] for _ in range(8)])
        self.assertEqual((r["refunds"][0]["state"], r["refunds"][0]["tries"]), ("stuck", 8), r)

    def test_the_old_server_and_the_worker_never_both_ask_for_the_same_refund(self):
        due = [make_order("placed"), PAY(), paid(), f"select cancel_order_core('{O}', 'admin', 'x')"]
        t = f"insert into res (r) select payment_refund_target_v2('{O}')"
        r = run(due, t, t, f"insert into res (r) select payment_refunded_v2('{O}')", "insert into res (r) select to_jsonb(count(*)) from refund_take_v1(10)")
        self.assertEqual(([x["ok"] for x in r["rs"][1:4]], r["rs"][4], r["refunds"][0]["state"], r["pays"]), ([True, False, True], 0, "done", ["refunded"]), r)

    def test_an_unpaid_online_order_ends_after_15_minutes_and_a_cash_order_does_not(self):
        r = run(make_order("placed"), PAY(), AGE(16), "select order_watch_v2()")
        self.assertEqual((r["ord"]["status"], r["ord"]["cancel_reason"]), ("cancelled", "The payment was not finished in 15 minutes."), r)
        self.assertEqual(run(make_order("placed"), PAY(), AGE(14), "select order_watch_v2()")["ord"]["status"], "placed")
        self.assertEqual(run(make_order("placed"), AGE(16), "select order_watch_v2()")["ord"]["status"], "placed")

    def test_the_gateway_is_asked_about_an_open_payment_after_two_minutes_and_not_again_at_once(self):
        old = "update payments set created_at = now() - interval '3 minutes'"
        q = "insert into res (r) select coalesce(jsonb_agg(p.provider_order_id), '[]') from payments_to_ask_v1(10) p"
        tend = "insert into res (r) select to_jsonb(money_tend_v1())"
        self.assertEqual(run(make_order("placed"), PAY(), q, tend, old, tend, q, q, tend)["rs"], [[], False, True, ["g1"], [], False])

    def test_a_paid_order_is_never_not_collected(self):
        r = run(make_order("out_for_delivery"), PAY(), paid(), ask(RIDER, f"rider_money_not_collected_v1('{O}', 'will_pay_later')"))
        self.assertEqual((r["rs"][1]["error"], r["ord"]["status"]), ("already_paid", "out_for_delivery"), r)
        r = run(make_order("out_for_delivery"), PAY(), paid(), ask(ADM, f"admin_deliver_without_code_v1('{O}', 'code lost', 'not_collected')"))
        self.assertEqual((r["rs"][1]["ok"], r["ord"]["status"], r["ord"]["paid_by"]), (True, "delivered", "online"), r)

    def test_nobody_reads_refunds_or_runs_the_workers_hands_from_an_app(self):
        r = sql("begin; " + "; ".join(MIG) + ("; " if MIG else "") + "select has_table_privilege('authenticated', 'refunds', 'select') as t, (select relrowsecurity from pg_class where relname = 'refunds') as rls, "
                "(select jsonb_agg(p.proname) from pg_proc p where p.proname in ('refund_take_v1','refund_sent_v1','refund_failed_v1','refund_word_v1','payments_to_ask_v1','money_tend_v1','money_call','payment_paid_v2','payment_paid_v3','refunds_to_ask_v1') and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))) as open; rollback;")
        self.assertEqual((r[-1]["t"], r[-1]["rls"], r[-1]["open"]), (False, True, None), r)


@unittest.skipUnless(DB_URL, "needs a throwaway local database: two people at once")
class TwoAtOnce(unittest.TestCase):
    def setUp(self):
        self.addCleanup(self.gone); self.gone()
        for q in [s for s in SETUP if "temp table" not in s and "grant" not in s] + make_order("placed") + PAY():
            r = sql(q); self.assertNotIn("error", r if isinstance(r, dict) else {}, q)

    def gone(self):
        sql(f"begin; set local goserve.reset = 'on'; delete from refunds; delete from payments; delete from decision_log where order_id in (select id from orders where kitchen_id = '{K}'); delete from order_events where kitchen_id = '{K}'; delete from orders where kitchen_id = '{K}'; delete from riders where user_id in ('{RIDER}', '{OTHER}'); "
            f"delete from kitchens where id = '{K}'; delete from pin_points where pin = '119999'; delete from auth.users where id in ('{CUST}', '{RIDER}', '{OTHER}'); commit;")

    def test_a_payment_and_a_cancel_in_the_same_second_never_lock_each_other_out(self):
        out = []
        ts = [threading.Thread(target=lambda q=q: out.append(sql(q))) for _ in range(6) for q in (f"select payment_paid_v2('fake', 'g1', 'p1') as a", f"select (cancel_order_core('{O}', 'customer', 'x')).status as a")]
        [t.start() for t in ts]; [t.join(20) for t in ts]
        self.assertNotIn("deadlock", str(out))
        r = sql(f"select (select status from orders where id = '{O}') as st, (select status from payments where order_id = '{O}') as pay, (select count(*) from refunds where order_id = '{O}') as n")[0]
        self.assertEqual((r["st"], r["n"]), ("cancelled", 1), (r, out))
        self.assertIn(r["pay"], ("refund_due", "late"))


if __name__ == "__main__":
    unittest.main()
