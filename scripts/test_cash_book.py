# The review of 24 Dec 2026: the book of the money (20261225150000_cash_book.sql). Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_cash_book.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql, migration_inside
from test_order_tracking import CUST, K, O, RIDER, SETUP, make_order, who

MIG = [m for m in (migration_inside(["20261225150000_cash_book.sql"], "to_regclass('public.money_log') is not null"),) if m]
COOK, ADM = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("c5", "c6")]
O2 = O.replace("f1", "f2")
MORE = [f"insert into auth.users (id) values ('{COOK}'), ('{ADM}')", f"insert into kitchen_staff (kitchen_id, user_id) values ('{K}', '{COOK}')", f"insert into admins (user_id) values ('{ADM}')",
        "alter table orders disable trigger orders_dispatch", "update settings set value = 'false' where name in ('drop_code_on', 'pickup_code_on')", "update kitchens set synthetic = false", "delete from refunds", "delete from payments"]
BAL = "(select coalesce(jsonb_object_agg(split_part(acct, ':', 1), paise), '{}') from money_balances where paise <> 0) as bal, (select coalesce(sum(paise), 0) from money_balances) as whole"
ORD = f"(select row_to_json(x) from (select status, paid_by, money_due_reason, cash_handed_at is not null as given from orders where id = '{O}') x) as ord, (select jsonb_agg(r order by i) from res) as rs"


def run(*steps, final=ORD + ", " + BAL):
    def flat(x):
        return [y for e in x for y in flat(e)] if isinstance(x, (list, tuple)) else [x]
    r = sql("begin; " + "; ".join(MIG + SETUP + MORE + flat(steps) + ["reset role", f"select {final}"]) + "; rollback;")
    if final.startswith(ORD):
        assert isinstance(r, list), r
        assert r[-1]["whole"] == 0, r   # whatever happened: every rupee has a place it came from
        return r[-1]
    return r


def ask(uid, call):
    return who(uid) + [f"insert into res (r) select to_jsonb({call})", "reset role"]


road = make_order("out_for_delivery")
bring = lambda how: ask(RIDER, f"act_on_order('{O}', 'deliver', '{how}')")
unpaid = ask(RIDER, f"rider_money_not_collected_v1('{O}', 'will_pay_later')")
later = lambda u, how="cash": ask(u, f"money_due_paid_v1('{O}', '{how}')")
second = [f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, rider_id, status) values ('{O2}', '{K}', '{CUST}', 'k2', '[]', 250, 'x', '{RIDER}', 'out_for_delivery')", f"update orders set status = 'delivered', paid_by = 'cash' where id = '{O2}'"]
hand = lambda ids, total: ask(COOK, "kitchen_handover_v2('%s', array[%s]::uuid[], %d)" % (RIDER, ", ".join(f"'{i}'" for i in ids), total))


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class CashBook(unittest.TestCase):
    def test_cash_goes_from_the_customer_to_the_rider_to_the_kitchen(self):
        r = run(road, bring("cash"))
        self.assertEqual(r["bal"], {"sales": -100, "rider": 100}, r)
        r = run(road, bring("cash"), hand([O], 100))
        self.assertEqual((r["bal"], r["ord"]["given"]), ({"sales": -100, "kitchen": 100}, True), r)

    def test_upi_at_the_door_is_in_the_bank_and_a_wrong_word_can_be_put_right(self):
        self.assertEqual(run(road, bring("upi_door"))["bal"], {"sales": -100, "bank": 100})
        r = run(road, bring("upi_door"), ask(RIDER, f"rider_change_paid('{O}', 'cash')"), ask(RIDER, f"rider_change_paid('{O}', 'upi_door')"), ask(RIDER, f"rider_change_paid('{O}', 'cash')"))
        self.assertEqual(r["bal"], {"sales": -100, "rider": 100}, r)

    def test_money_that_was_not_collected_is_the_customers_debt_and_nobodys_cash(self):
        r = run(road, unpaid, second, who(COOK), f"select kitchen_handover('{RIDER}')", "reset role")
        self.assertEqual((r["bal"], r["ord"]["given"]), ({"sales": -350, "customer": 100, "kitchen": 250}, False), r)   # the old button stamps only the cash order

    def test_the_money_comes_the_next_day_to_the_rider_or_to_the_kitchen(self):
        r = run(road, unpaid, later(RIDER), later(RIDER))
        self.assertEqual((r["bal"], r["ord"]["paid_by"], r["ord"]["money_due_reason"], [x["ok"] for x in r["rs"]]), ({"sales": -100, "rider": 100}, "cash", None, [True] * 3), r)
        for u in (COOK, ADM):
            r = run(road, unpaid, later(u))
            self.assertEqual((r["bal"], r["ord"]["given"]), ({"sales": -100, "kitchen": 100}, True), r)
            self.assertNotIn("customer", r["bal"], r)
        self.assertEqual(run(road, unpaid, later(CUST))["rs"][1]["error"], "not_allowed")
        self.assertEqual(run(road, later(RIDER))["rs"][0]["error"], "not_ready")
        self.assertEqual(run(road, unpaid, later(RIDER, "upi_door"))["bal"], {"sales": -100, "bank": 100})

    def test_nobody_hears_ok_when_nothing_was_saved(self):
        yes = ask(CUST, f"act_on_order('{O}', 'confirm', null)")
        r = run(road, yes, f"update orders set money_due_reason = 'will_pay_later' where id = '{O}'", bring("cash"))
        self.assertEqual((r["rs"][1]["ok"], r["rs"][1]["error"], r["ord"]["paid_by"]), (False, "money_due", None), r)

    def test_the_hand_over_takes_exactly_the_list_and_the_sum_the_cook_saw(self):
        r = run(road, bring("cash"), second, hand([O], 100), hand([O, O2], 350), hand([O2], 200), hand([O2], 250), hand([O2], 250), hand([], 0))
        self.assertEqual([(x["ok"], x.get("error"), x.get("already_done")) for x in r["rs"][1:]], [(True, None, None), (False, "changed", None), (False, "changed", None), (True, None, None), (True, None, True), (False, "nothing", None)], r)
        other = ask(ADM, f"kitchen_handover_v2('{RIDER}', array['{O}']::uuid[], 100)")
        self.assertEqual(run(road, bring("cash"), other)["rs"][1]["error"], "not_allowed")

    def test_paid_online_cancelled_and_given_back_ends_at_nothing(self):
        pay = [f"insert into payments (order_id, provider, provider_order_id, amount_paise) values ('{O}', 'fake', 'g1', 100)", f"update orders set payment_method = 'online' where id = '{O}'", "select payment_paid_v2('fake', 'g1', 'p1')"]
        back = ["select refund_take_v1(10)", "select refund_sent_v1(id, 'r1', true) from refunds", "select refund_sent_v1(id, 'r1', true) from refunds"]
        self.assertEqual(run(make_order("placed"), pay)["bal"], {"bank": 100, "customer": -100})   # we hold his money, he has no food yet
        self.assertEqual(run(make_order("placed"), pay, f"select cancel_order_core('{O}', 'admin', 'x')", back)["bal"], {})
        self.assertEqual(run(make_order("placed"), pay[:2], f"select cancel_order_core('{O}', 'admin', 'x')", pay[2], back)["bal"], {})   # the money came too late

    def test_the_book_is_only_added_to_and_only_an_admin_reads_the_sums(self):
        for q in ("update money_log set amount_paise = 1", "delete from money_log"):
            self.assertIn("only added to", str(run(road, bring("cash"), q, final="1")))
        for u, ok in ((ADM, True), (COOK, False), (CUST, False)):
            self.assertEqual("not_admin" not in str(run(road, bring("cash"), who(u), "select * from money_balances_v1()", final="1")), ok)
            self.assertIn("permission denied", str(run(who(u), "select * from money_log", final="1")))

    def test_the_simulators_city_moves_no_money(self):
        self.assertEqual(run("update kitchens set synthetic = true", road, bring("cash"))["bal"], {})


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class TheBill(unittest.TestCase):
    def bill(self, total, **o):
        b = {"item_total_paise": 20000, "fees": {"delivery_paise": 4000, "packaging_paise": 0, "total_paise": 4000}, "discount_paise": 0, "tax_paise": 0, "tax_mode": "inclusive", "to_pay_paise": total, **o}
        return run(f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, bill) values ('{O}', '{K}', '{CUST}', 'k9', '[]', {total}, 'x', '{json.dumps(b)}')", final="1 as ok")

    def test_a_bill_that_does_not_add_up_is_refused(self):
        self.assertIn("orders_bill_adds_up", str(self.bill(1)))
        self.assertIn("orders_bill_adds_up", str(self.bill(23999)))
        for total, o in ((24000, {}), (14000, {"early_friend_paise": 10000}), (22000, {"discount_paise": 2000}), (25200, {"tax_mode": "exclusive", "tax_paise": 1200}), (24000, {"tax_paise": 1143}), (0, {"early_friend_paise": 30000})):
            self.assertEqual(self.bill(total, **o)[-1], {"ok": 1}, (total, o))

    def test_what_was_ordered_never_changes_afterwards(self):
        for col in ("total_paise = 1", "items = '[1]'", "bill = '{\"to_pay_paise\": 100}'"):
            self.assertIn("cannot be changed", str(run(road, f"update orders set {col} where id = '{O}'", final="1")), col)

    def test_money_at_the_door_only_with_the_food_and_only_cash_is_handed_over(self):
        self.assertIn("orders_paid_when", str(run(make_order("ready"), f"update orders set paid_by = 'cash' where id = '{O}'", final="1")))
        for how in ("null", "'upi_door'"):
            self.assertIn("orders_handed_is_cash", str(run(make_order("delivered"), f"update orders set paid_by = {how}, cash_handed_at = now() where id = '{O}'", final="1")), how)


if __name__ == "__main__":
    unittest.main()
