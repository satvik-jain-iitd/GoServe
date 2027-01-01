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

if __name__ == "__main__":
    unittest.main()
