# CR-0076 (24 Dec 2026, 20261225210000_pay_ways.sql): the ways to pay that a bill shows, in one answer: at the door, and before the food comes. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_pay_ways.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
import test_safe_doors as D

QR = "update settings set value = '{\"object\": \"qr-00000000-0000-0000-0000-000000000000.png\"}' where name = 'upi_qr'"
DOOR = "update settings set value = '[\"cash\", \"upi_door\"]' where name = 'payment_methods'"
as_ = lambda uid, call: [f"set local request.jwt.claims = '{json.dumps({'sub': uid, 'role': 'authenticated', 'email': 'a@goserve.test'})}'", "set local role authenticated", f"insert into res (r) select {call}", "reset role"]
ADMIN = f"insert into admins (user_id) values ('{D.OTHER}')"


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class WaysToPay(unittest.TestCase):
    def shown(self, *steps):
        r = sql("begin; " + "; ".join([*steps, "set local role anon", "select pay_ways_v1() as w"]) + "; rollback;")
        self.assertIsInstance(r, list, r)
        return r[-1]["w"]

    def test_at_the_start_only_the_door(self):
        self.assertEqual(self.shown(DOOR, QR), {"ok": True, "door": ["cash", "upi_door"], "online": []})

    def test_no_qr_no_upi_at_the_door(self):
        self.assertEqual(self.shown(DOOR, "update settings set value = '{\"object\": null}' where name = 'upi_qr'")["door"], ["cash"])

    def test_an_admin_opens_and_closes_a_way_one_at_a_time(self):
        r = D.run(ADMIN, DOOR, QR, *as_(D.ME, "pay_way_set_v1('upi', true)"), *as_(D.OTHER, "pay_way_set_v1('upi', true)"), *as_(D.OTHER, "pay_way_set_v1('card', true)"), *as_(D.OTHER, "pay_way_set_v1('card', true)"),
                  *as_(D.OTHER, "pay_way_set_v1('cheque', true)"), *as_(D.OTHER, "pay_way_set_v1('upi', false)"), "insert into res (r) select pay_ways_v1()")
        self.assertEqual([x.get("error", x.get("online")) for x in r["rs"]], ["not_allowed", ["upi"], ["card", "upi"], ["card", "upi"], "invalid_way", ["card"], ["card"]], r)

    def test_the_order_keeps_to_it(self):
        r = D.run(D.place("k1", method="online"), "update settings set value = '[\"upi\"]' where name = 'pay_online_ways'", D.place("k2", method="online"))
        self.assertEqual(D.say(r), [(False, "way_closed"), (True, True)], r)

    def test_a_wrong_list_cannot_be_written(self):
        for bad in ('[\"cash\"]', '[\"upi\", \"upi\", \"upi\"]', 'true', '{}'):
            self.assertIn("settings_pay_online_ways_rule", str(sql(f"begin; update settings set value = '{bad}' where name = 'pay_online_ways'; rollback;")), bad)


if __name__ == "__main__":
    unittest.main()
