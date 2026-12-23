# The four alert and money repairs and the kitchen's ring (owner's yes, 24 Dec 2026). Every check ends in ROLLBACK.
# Scenario: Given a paid order nobody answers, when it ends by itself, then its payment is owed back.
# Scenario: Given a running order, when the phone's card is sent, then its call button has a number that is ours, or none.
# Scenario: Given an online order, when it is not paid, then the kitchen does not ring; when it is paid, then it rings.
# Scenario: Given a cook with only the native kitchen app, when an order comes, then one message is queued for that phone; when somebody answers, then one that stops the ring.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_alert_repairs.py   (the three files of 20261224 must be on the database)
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_payments import K, O, CUST, KITCHEN, OTHER, SETUP, act, create, paid, q, who

O2 = "00000000-0000-0000-0000-0000000000f2"
RIDER = "00000000-0000-0000-0000-0000000000c9"
WEB = lambda uid, ep="https://p.example/cook": f"insert into push_subscriptions (session_id, endpoint, p256dh, auth) values ('{uid}', '{ep}', 'k', 'a')"
APP = lambda uid, token="tok-cook", platform="android": f"insert into push_devices (session_id, platform, token) values ('{uid}', '{platform}', '{token}')"
NEW = lambda pay="cod": f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, payment_method) values ('{O2}', '{K}', '{CUST}', 'k2', '[{{\"qty\":2}},{{\"qty\":1}}]', 90000, 'Flat 9', '{pay}')"
AGE = lambda m, o=O: f"update orders set created_at = now() - interval '{m} minutes' where id = '{o}'"
PAID_AGO = lambda m, o=O: f"update orders set paid_at = now() - interval '{m} minutes' where id = '{o}'"
WATCH, AGAIN = "select order_watch_v2()", "select kitchen_alert_again_v1()"
TO = lambda s, o=O: f"update orders set status = '{s}' where id = '{o}'"
RINGS = lambda o=O: f"(select coalesce(jsonb_agg(status order by id), '[]'::jsonb) from push_outbox where kind = 'kitchen_alert' and order_id = '{o}') as rings"
PAY = f"(select jsonb_agg(status) from payments where order_id = '{O}') as pay"
ORD = f"(select row_to_json(x) from (select status, cancel_reason from orders where id = '{O}') x) as ord"
JOB = lambda status, o=O2: f"push_web_job_v2((select max(id) from push_outbox where kind = 'kitchen_alert' and status = '{status}' and order_id = '{o}')) as j"


def run(*steps, final):
    flat = [s for st in steps for s in (st if isinstance(st, list) else [st])]
    r = sql("begin; " + "; ".join(SETUP + flat + ["reset role", f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class MoneyComesBack(unittest.TestCase):
    def test_a_paid_order_that_ends_by_itself_is_owed_back(self):
        r = run(create(), paid(), PAID_AGO(31), AGE(40), WATCH, final=f"{PAY}, {ORD}")
        self.assertEqual((r["pay"], r["ord"]["status"], r["ord"]["cancel_reason"]), (["refund_due"], "cancelled", "The kitchen did not answer in 30 minutes."), r)

    def test_a_cancel_from_the_customer_app_is_owed_back_too(self):
        r = run(create(), paid(), who(CUST), f"select cancel_order('{O}', null)", final=PAY)   # the app calls cancel_order straight, not act_on_order
        self.assertEqual(r["pay"], ["refund_due"], r)

    def test_a_cancel_of_an_unpaid_payment_closes_it(self):
        self.assertEqual(run(create(), who(CUST), f"select cancel_order('{O}', null)", final=PAY)["pay"], ["failed"])

    def test_the_old_door_still_answers_and_marks_it_once(self):
        r = run(create(), paid(), act(CUST, "cancel"), final=f"{PAY}, (select r from res order by i desc limit 1) as last")
        self.assertEqual((r["pay"], r["last"]["ok"]), (["refund_due"], True), r)

    def test_a_cash_order_has_no_payment_to_settle(self):
        self.assertIsNone(run(AGE(31), WATCH, final=PAY)["pay"])


KIT = f"update kitchens set phone = '9000000001' where id = '{K}'"
RID = [f"insert into riders (user_id, name, phone, online) values ('{RIDER}', 'Raju', '9000000002', true)", f"update orders set rider_id = '{RIDER}' where id = '{O}'"]
SUPPORT = "update settings set value = to_jsonb('9000000009'::text) where name = 'support_phone'"
CARD = f"push_job_v2('{O}') as j"
UP = lambda to: [TO(s) for s in ("accepted", "preparing", "ready", "out_for_delivery", "delivered")[:("accepted", "preparing", "ready", "out_for_delivery", "delivered").index(to) + 1]]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class CallButton(unittest.TestCase):
    def pick(self, r):
        return tuple(r["j"].get(k) for k in ("call", "kitchen_phone", "rider_phone"))

    def test_food_is_ready_goes_out_with_the_support_phone_not_with_nothing(self):
        self.assertEqual(self.pick(run(KIT, SUPPORT, RID, UP("ready"), final=CARD)), ("support", "9000000001", "9000000009"))

    def test_on_the_way_it_is_the_rider(self):
        self.assertEqual(self.pick(run(KIT, SUPPORT, RID, UP("out_for_delivery"), final=CARD)), ("rider", "9000000001", "9000000002"))

    def test_a_rider_with_no_phone_gives_the_support_phone(self):
        self.assertEqual(self.pick(run(KIT, SUPPORT, RID, f"update riders set phone = '' where user_id = '{RIDER}'", UP("out_for_delivery"), final=CARD))[::2], ("support", "9000000009"))

    def test_while_it_cooks_it_is_the_kitchen_and_support_when_the_kitchen_has_no_phone(self):
        self.assertEqual(self.pick(run(KIT, SUPPORT, UP("preparing"), final=CARD)), ("kitchen", "9000000001", None))
        self.assertEqual(self.pick(run(SUPPORT, f"update kitchens set phone = null where id = '{K}'", UP("preparing"), final=CARD)), ("support", "9000000009", None))

    def test_no_number_anywhere_says_so(self):
        self.assertEqual(self.pick(run(KIT, "update settings set value = 'null' where name = 'support_phone'", UP("ready"), final=CARD)), (None, "9000000001", None))

    def test_a_finished_order_has_no_number(self):
        self.assertEqual(self.pick(run(KIT, SUPPORT, RID, UP("delivered"), final=CARD)), (None, None, None))


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class RingsWhenItCanBeAccepted(unittest.TestCase):
    def test_an_order_born_online_is_silent_until_it_is_paid(self):
        self.assertEqual(run(WEB(KITCHEN), NEW("online"), final=RINGS(O2))["rings"], [])
        self.assertEqual(run(WEB(KITCHEN), NEW("online"), PAID_AGO(0, O2), final=RINGS(O2))["rings"], ["new"])

    def test_cash_then_online_then_paid_rings_again_when_it_is_paid(self):
        self.assertEqual(run(APP(KITCHEN), NEW(), create("p2", order=O2), paid("p2"), final=RINGS(O2))["rings"], ["new", "done", "renew"])

    def test_back_to_cash_rings(self):
        self.assertEqual(run(WEB(KITCHEN), NEW("online"), q(f"payment_switch_to_cash_v2('{O2}', '{CUST}')"), final=RINGS(O2))["rings"], ["new"])

    def test_the_reminder_and_the_end_count_from_the_payment(self):
        r = run(WEB(KITCHEN), create(), paid(), AGE(40), PAID_AGO(5), AGAIN, WATCH, final=f"{RINGS()}, {ORD}, (select count(*) from order_alarms where order_id = '{O}') as alarms")
        self.assertEqual((r["rings"][-1:], r["ord"]["status"], r["alarms"]), (["new"], "placed", 0), r)
        r = run(WEB(KITCHEN), create(), paid(), AGE(40), PAID_AGO(11), AGAIN, AGAIN, WATCH, final=f"{RINGS()}, (select count(*) from order_alarms where order_id = '{O}' and kind = 'not_accepted') as alarms")
        self.assertEqual((r["rings"].count("again"), r["alarms"]), (1, 1), r)

    def test_an_order_never_paid_does_not_remind_the_kitchen_and_ends_with_its_own_reason(self):
        r = run(WEB(KITCHEN), create(), AGE(11), AGAIN, WATCH, final=f"{RINGS()}, (select count(*) from order_alarms where order_id = '{O}') as alarms")
        self.assertEqual((r["rings"], r["alarms"]), ([], 0), r)
        r = run(create(), AGE(31), WATCH, final=f"{ORD}, {PAY}")
        self.assertEqual((r["ord"], r["pay"]), ({"status": "cancelled", "cancel_reason": "The payment was not finished in 30 minutes."}, ["failed"]), r)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class NativeKitchen(unittest.TestCase):
    def test_a_cook_with_only_the_native_app_gets_one_row_with_the_message_and_the_token(self):
        r = run(APP(KITCHEN), NEW(), final=RINGS(O2))
        self.assertEqual(r["rings"], ["new"])
        j = run(APP(KITCHEN), NEW(), final=JOB("new"))["j"]
        self.assertEqual((j["subscriptions"], j["devices"]), ([], [{"platform": "android", "token": "tok-cook"}]), j)
        self.assertEqual(j["device_message"], {"kind": "kitchen_alert", "status": "new", "order_id": O2, "title": "GoServe Kitchen", "body": "New order #00000000 · 3 items", "url": "/kitchen/"}, j)

    def test_web_and_native_together_are_one_row_that_serves_both(self):
        j = run(WEB(KITCHEN), APP(KITCHEN), NEW(), final=RINGS(O2) + ", " + JOB("new"))
        self.assertEqual((j["rings"], len(j["j"]["subscriptions"]), len(j["j"]["devices"])), (["new"], 1, 1), j)

    def test_a_customer_or_a_stranger_never_gets_a_kitchen_message(self):
        self.assertEqual(run(APP(CUST, "tok-c"), APP(OTHER, "tok-o"), NEW(), final=RINGS(O2))["rings"], [])

    def test_an_iphone_waits_for_its_own_sender(self):
        self.assertEqual(run(APP(KITCHEN, platform="ios"), NEW(), final=RINGS(O2))["rings"], [])

    def test_the_first_answer_stops_the_ring_on_every_android_phone_and_no_browser(self):
        for answer in (TO("accepted", O2), who(CUST) + [f"select cancel_order('{O2}', null)"]):
            r = run(APP(KITCHEN), NEW(), answer, final=RINGS(O2) + ", " + JOB("done"))
            self.assertEqual(r["rings"], ["new", "done"], r)
            self.assertEqual((r["j"]["device_message"]["status"], r["j"]["subscriptions"]), ("done", []), r)
        self.assertEqual(run(WEB(KITCHEN), NEW(), TO("accepted", O2), final=RINGS(O2))["rings"], ["new"])

    def test_the_later_steps_say_nothing_to_the_kitchen(self):
        self.assertEqual(run(APP(KITCHEN), NEW(), TO("accepted", O2), TO("preparing", O2), TO("ready", O2), final=RINGS(O2))["rings"], ["new", "done"])

    def test_a_ring_that_is_late_is_not_sent_for_an_order_somebody_answered(self):
        r = run(WEB(KITCHEN), APP(KITCHEN), NEW(), TO("accepted", O2), final=JOB("new"))
        self.assertEqual((r["j"]["done"], r["j"]["subscriptions"]), (True, []), r)

    def test_a_removed_staff_member_is_not_rung(self):
        self.assertEqual(run(APP(KITCHEN), f"delete from kitchen_staff where user_id = '{KITCHEN}'", NEW(), final=RINGS(O2))["rings"], [])

    def test_no_money_name_or_number_in_the_message(self):
        m = str(run(APP(KITCHEN), f"update orders set customer_name = 'Asha', customer_phone = '9811111111' where id = '{O}'", NEW(), final=JOB("new"))["j"]["device_message"])
        for word in ("900", "Asha", "98111", "Flat"):
            self.assertNotIn(word, m)

    def test_nobody_outside_the_server_can_call_the_new_functions(self):
        for fn in ("kitchen_can_accept(orders)", "kitchen_waits_since(orders)", "push_web_job_v2(bigint)", "kitchen_alert_enqueue(uuid, text)", "order_watch_v2()", "cancel_order_core(uuid, text, text, text)", "push_job_v2(uuid)"):
            r = run(final=f"has_function_privilege('anon', '{fn}', 'execute') as a, has_function_privilege('authenticated', '{fn}', 'execute') as b")
            self.assertEqual((r["a"], r["b"]), (False, False), fn)


if __name__ == "__main__":
    unittest.main()
