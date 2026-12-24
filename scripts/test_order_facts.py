# The review of 24 Dec 2026: what an order remembers from the moment it is placed, bill numbers, and what stays when a person goes (20261225160000_order_facts.sql). Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_order_facts.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql, migration_inside
from test_order_tracking import CUST, K, O, RIDER, SETUP, make_order, who

MIG = [m for m in (migration_inside(["20261225160000_order_facts.sql"], "to_regclass('public.order_facts') is not null"),) if m]
COOK, ADM, D = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("c5", "c6", "d1")]
MORE = [f"insert into auth.users (id) values ('{COOK}'), ('{ADM}')", f"insert into kitchen_staff (kitchen_id, user_id) values ('{K}', '{COOK}')", f"insert into admins (user_id) values ('{ADM}')", "update kitchens set synthetic = false",
        "alter table orders disable trigger orders_dispatch", f"insert into menu_items (id, kitchen_id, name, price_paise, veg) values ('{D}', '{K}', 'Thali', 20000, true)", f"update kitchens set address = 'Hauz Khas', fssai = '12345678901234', pin_codes = array['110016'] where id = '{K}'"]
BILL = json.dumps({"item_total_paise": 20000, "fees": {"delivery_paise": 4000, "packaging_paise": 0, "total_paise": 4000}, "discount_paise": 0, "tax_paise": 0, "tax_mode": "inclusive", "early_friend_paise": 10000, "to_pay_paise": 14000})
PLACE = f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, pin_code, customer_name, customer_phone, bill) values ('{O}', '{K}', '{CUST}', 'k1', '[{{\"menu_item_id\": \"{D}\", \"name\": \"Thali\", \"qty\": 1, \"price_paise\": 20000}}]', 14000, 'Flat 4', '110017', 'Asha', '9876500009', '{BILL}')"
FACTS = f"(select row_to_json(f) from order_facts f where order_id = '{O}') as f"
fact = lambda n, v, u=ADM: who(u) + [f"insert into res (r) select launch_fact_set_v1('{n}', '{v}')", "reset role"]
GSTIN = "07ABCDE1234F1Z5"


def raw(*steps, final="select 1 as ok"):
    def flat(x):
        return [y for e in x for y in flat(e)] if isinstance(x, (list, tuple)) else [x]
    return sql("begin; " + "; ".join(MIG + SETUP + MORE + flat(steps) + ["reset role", final]) + "; rollback;")


def run(*steps, final="1 as ok"):
    r = raw(*steps, final="select (select jsonb_agg(r order by i) from res) as rs, " + final)
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Facts(unittest.TestCase):
    def test_an_order_keeps_kitchen_state_parts_and_marks_as_they_were_and_later_changes_do_not_reach_it(self):
        r = run(PLACE, f"update kitchens set name = 'New name', address = 'Elsewhere', fssai = '99999999999999' where id = '{K}'", f"update menu_items set veg = false where id = '{D}'", final=FACTS)["f"]
        self.assertEqual((r["kitchen_address"], r["kitchen_fssai"], r["state"], r["kitchen_state"], r["veg"], r["gift_paise"], r["company"]), ("Hauz Khas", "12345678901234", "07", "07", {D: True}, 10000, {}), r)
        self.assertEqual([(p["part"], p["paid_paise"], p["rate_pct"], p["tax_paise"]) for p in r["parts"]], [("food", 10000, None, None), ("delivery", 4000, None, None)], r)

    def test_with_real_rates_the_tax_stands_inside_each_part(self):
        r = run(fact("food_tax_pct", "5"), fact("delivery_tax_pct", "18"), PLACE, final=FACTS)["f"]
        self.assertEqual([(p["taxable_paise"], p["tax_paise"]) for p in r["parts"]], [(9524, 476), (3390, 610)], r)

    def test_a_number_is_proved_only_if_it_is_the_one_he_confirmed(self):
        sure = lambda n: f"update auth.users set phone = '91{n}', phone_confirmed_at = now() where id = '{CUST}'"
        self.assertEqual([run(s, PLACE, final=FACTS)["f"]["phone_proved"] for s in ("select 1", sure("9876500009"), sure("9876500001"))], [False, True, False])

    def test_only_an_admin_reads_facts_and_a_broken_fact_never_stops_an_order(self):
        n = "insert into res (r) select to_jsonb(count(*)) from order_facts"
        self.assertEqual(run(PLACE, *[who(u) + [n, "reset role"] for u in (ADM, COOK, CUST, RIDER)])["rs"], [1, 0, 0, 0])
        self.assertEqual(run("alter table order_facts add constraint no check (false) not valid", PLACE, final=f"(select status from orders where id = '{O}') as st")["st"], "placed")

    def test_states(self):
        pins = {"110016": "07", "122001": "06", "201301": "09", "248001": "05", "403001": "30", "400001": "27", "560001": "29", "834001": "20", "800001": "10", "682001": "32", "000000": None, "": None}
        r = run(final="jsonb_build_array(" + ", ".join(f"pin_state('{p}')" for p in pins) + ") as s")
        self.assertEqual(r["s"], list(pins.values()))


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class LaunchFacts(unittest.TestCase):
    def test_nothing_is_real_until_the_admin_fills_it_in_and_a_wrong_shape_is_refused(self):
        r = run("insert into res (r) select launch_facts_v1()", fact("gstin", "12"), fact("fssai", "123"), fact("gstin", GSTIN), fact("nonsense", "x"), fact("who_sells", "me"), who(ADM), "insert into res (r) select to_jsonb(jsonb_array_length(launch_facts_get_v1()))", "reset role",
                "insert into res (r) select launch_facts_v1()", fact("gstin", ""), "insert into res (r) select launch_facts_v1()")["rs"]
        self.assertEqual((r[0], [x.get("error") for x in r[1:6]], r[6], r[7], r[9]), ({}, ["bad_value", "bad_value", None, "unknown", "bad_value"], 13, {"gstin": GSTIN}, {}), r)

    def test_only_an_admin_changes_them_and_each_change_is_in_the_log(self):
        self.assertIn("not_admin", str(raw(fact("gstin", GSTIN, COOK))))
        self.assertIn("permission denied", str(raw("set local role anon", "update launch_facts set value = 'x'")))
        self.assertEqual(run(fact("gstin", GSTIN), final="(select count(*) from admin_log where tbl = 'launch_facts') as n")["n"], 1)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class BillNumbers(unittest.TestCase):
    def test_numbers_come_one_after_the_other_at_delivery_and_only_with_a_real_gstin(self):
        n = "(select jsonb_agg(number order by number) from bill_numbers) as n"
        self.assertIsNone(run(make_order("delivered"), final=n)["n"])
        more = [f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, status) values ('{O.replace('f1', x)}', '{K}', '{CUST}', '{x}', '[]', 100, 'x', 'out_for_delivery')" for x in ("e1", "e2", "e3")]
        done = lambda x: f"update orders set status = 'delivered' where id = '{O.replace('f1', x)}'"
        r = run(fact("gstin", GSTIN), more, done("e1"), "savepoint a", done("e2"), "rollback to a", done("e3"), final=n)["n"]
        self.assertEqual([x[-7:] for x in r], ["0000001", "0000002"], r)   # the one that was taken back left no gap
        self.assertTrue(all(len(x) <= 16 and x.startswith("GS/") for x in r), r)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Forget(unittest.TestCase):
    gone = who(CUST) + ["insert into res (r) select delete_my_account()", "reset role"]
    ORD = f"(select row_to_json(x) from (select customer_name, customer_phone, address, pin_code, drop_lat, instructions, total_paise, bill is not null as bill from orders where id = '{O}') x) as o"

    def test_the_person_goes_and_the_bill_the_stars_the_money_and_the_state_stay(self):
        walk = [f"update orders set status = '{s}' where id = '{O}'" for s in ("accepted", "preparing", "ready", "out_for_delivery", "delivered")]
        rate = f"insert into order_ratings (order_id, food_score, comment, kitchen_id) values ('{O}', 2, 'I am Asha, call me', '{K}')"
        r = run(PLACE, walk, f"update orders set paid_by = 'cash' where id = '{O}'", rate, self.gone, final=self.ORD + f", (select state from order_facts where order_id = '{O}') as state, (select row_to_json(x) from (select food_score, comment from order_ratings where order_id = '{O}') x) as stars, "
                f"(select count(*) from money_log where order_id = '{O}') as money, (select count(*) from order_events where order_id = '{O}') >= 0 as ev, (select count(*) from auth.users where id = '{CUST}') as login, (select count(*) from order_tracking where order_id = '{O}') as track")
        self.assertEqual(r["o"], {"customer_name": None, "customer_phone": None, "address": "[deleted]", "pin_code": None, "drop_lat": None, "instructions": None, "total_paise": 14000, "bill": True}, r)
        self.assertEqual((r["state"], r["stars"], r["money"], r["login"], r["track"]), ("07", {"food_score": 2, "comment": None}, 2, 0, 0), r)

    def test_who_ordered_as_a_guest_first_can_delete_too(self):
        # the order came over from the guest's login, its steps kept the guest's id: the old way stopped at a foreign key
        moved = [make_order("delivered"), f"update orders set session_id = '{CUST}' where id = '{O}'", f"insert into order_events (order_id, kitchen_id, session_id, event) values ('{O}', '{K}', 'a-guest', 'order.placed')"]
        self.assertEqual(run(moved, self.gone, final="(select count(*) from auth.users where id = '%s') as n" % CUST), {"rs": [{"ok": True}], "n": 0})

    def test_while_money_is_on_its_way_back_by_hand_the_account_stays(self):
        owed = f"insert into refunds (source, order_id, route, amount_paise, why) values ('door:{O}', '{O}', 'by_hand', 100, 'bad food')"
        self.assertEqual(run(make_order("delivered"), owed, self.gone)["rs"][0]["error"], "money_back_open")
        self.assertEqual(run(make_order("delivered"), owed, "update refunds set state = 'done'", self.gone)["rs"][0]["ok"], True)


if __name__ == "__main__":
    unittest.main()
