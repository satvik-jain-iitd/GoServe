# The review of 24 Dec 2026: who may read a person, and who did what (20261225140000_people_and_log.sql). Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_people_and_log.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql, migration_inside
from test_order_tracking import CUST, K, O, OTHER, RIDER, SETUP, make_order, who

MIG = [m for m in (migration_inside(["20261225140000_people_and_log.sql"], "to_regclass('public.admin_log') is not null"),) if m]
COOK, ADM, C2 = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("c5", "c6", "c7")]
MORE = [f"insert into auth.users (id) values ('{COOK}'), ('{ADM}'), ('{C2}')", f"insert into kitchen_staff (kitchen_id, user_id) values ('{K}', '{COOK}')", f"insert into admins (user_id) values ('{ADM}')",
        "alter table orders disable trigger orders_dispatch", "update settings set value = 'false' where name in ('drop_code_on', 'pickup_code_on')", f"update riders set name = 'Rahul', phone = '9876500001' where user_id = '{RIDER}'"]
NAMED = f"update orders set customer_name = 'Asha', customer_phone = '9876500009' where id = '{O}'"


def raw(*steps, final="select 1 as ok"):
    def flat(x):
        return [y for e in x for y in flat(e)] if isinstance(x, (list, tuple)) else [x]
    return sql("begin; " + "; ".join(MIG + SETUP + MORE + flat(steps) + ["reset role", final]) + "; rollback;")


def run(*steps, final="select (select jsonb_agg(r order by i) from res) as rs"):
    r = raw(*steps, final=final)
    assert isinstance(r, list), r
    return r[-1]


def ask(uid, q):
    return who(uid) + [f"insert into res (r) {q}", "reset role"]


PEOPLE = f"select coalesce(jsonb_agg(p.customer_name || ' ' || p.customer_phone), '[]') from order_people_v1(array['{O}']::uuid[]) p"
OLD = [f"alter table orders disable trigger user", f"update orders set updated_at = now() - interval '25 hours' where id = '{O}'", "alter table orders enable trigger user"]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class People(unittest.TestCase):
    def test_the_customer_the_admin_and_the_rider_on_the_way_read_the_person_the_cook_and_others_do_not(self):
        r = run(make_order("out_for_delivery"), NAMED, *[ask(u, PEOPLE) for u in (CUST, ADM, RIDER, COOK, OTHER, C2)])["rs"]
        self.assertEqual(r, [["Asha 9876500009"]] * 3 + [[]] * 3, r)

    def test_the_rider_forgets_the_person_a_day_after_the_ride(self):
        self.assertEqual(run(make_order("delivered"), NAMED, ask(RIDER, PEOPLE), OLD, ask(RIDER, PEOPLE), ask(CUST, PEOPLE))["rs"], [["Asha 9876500009"], [], ["Asha 9876500009"]])

    def test_after_the_old_pages_are_gone_no_app_reads_the_columns_and_the_order_itself_still_opens(self):
        hide = "select orders_hide_people(true)"
        for u in (COOK, RIDER, CUST, ADM):
            self.assertIn("permission denied", str(raw(make_order("out_for_delivery"), hide, who(u), "select customer_phone from orders")), u)
            r = run(make_order("out_for_delivery"), NAMED, hide, ask(u, "select to_jsonb(count(*)) from (select id, status, items, total_paise, rider_id, instructions from orders) x"), ask(u, PEOPLE))["rs"]
            self.assertEqual((r[0] >= 1, len(r[1])), (True, 0 if u == COOK else 1), (u, r))
        r = run(make_order("placed"), hide, "select orders_hide_people(false)", ask(CUST, "select to_jsonb(count(*)) from (select * from orders) x"))["rs"]
        self.assertEqual(r, [1])
        self.assertIn("permission denied", str(raw(who(ADM), hide)))   # only a release may do it

    def test_nobody_without_a_login_reads_people(self):
        self.assertIn("permission denied", str(raw("set local role anon", f"select * from order_people_v1(array['{O}']::uuid[])")))


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Riders(unittest.TestCase):
    SEES = f"select coalesce(jsonb_agg(name || ' ' || phone), '[]') from riders where user_id = '{RIDER}'"

    def test_a_cook_sees_the_rider_of_a_live_order_or_of_cash_he_still_holds_and_nothing_later(self):
        self.assertEqual(run(make_order("out_for_delivery"), ask(COOK, self.SEES))["rs"], [["Rahul 9876500001"]])
        cash = f"update orders set paid_by = 'cash' where id = '{O}'"
        given = f"update orders set cash_handed_at = now() where id = '{O}'"
        self.assertEqual(run(make_order("delivered"), cash, OLD, ask(COOK, self.SEES), given, OLD, ask(COOK, self.SEES))["rs"], [["Rahul 9876500001"], []])

    def test_a_rider_changes_only_whether_he_is_online(self):
        me = f"where user_id = '{RIDER}'"
        for col in ("name = 'X'", "phone = '9999999999'", "lat = 1, lng = 1", "synthetic = true"):
            self.assertIn("permission denied", str(raw(who(RIDER), f"update riders set {col} {me}")), col)
        r = run(who(RIDER), f"update riders set online = false, updated_at = now() {me}", final=f"select online, lat, located_at from riders {me}")
        self.assertEqual((r["online"], r["lat"], r["located_at"]), (False, None, None), r)

    def test_offline_with_food_in_the_bag_keeps_the_place(self):
        r = run(make_order("out_for_delivery"), who(RIDER), f"update riders set online = false where user_id = '{RIDER}'", final=f"select lat is not null as has from riders where user_id = '{RIDER}'")
        self.assertTrue(r["has"], r)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class WhoDidIt(unittest.TestCase):
    def test_each_step_keeps_its_person_and_only_the_admin_reads_who(self):
        steps = [ask(COOK, f"select act_on_order('{O}', '{a}', null) -> 'ok'") for a in ("accept", "prepare", "ready")]
        r = run(make_order("placed"), steps, ask(ADM, f"select act_on_order('{O}', 'cancel', 'x') -> 'ok'"), final=f"select jsonb_object_agg(event, by_user) as w from order_events where order_id = '{O}' and by_user is not null")
        self.assertEqual({k: r["w"].get(k) for k in ("order.accepted", "order.ready", "order.cancelled")}, {"order.accepted": COOK, "order.ready": COOK, "order.cancelled": ADM}, r)
        self.assertIn("permission denied", str(raw(make_order("placed"), who(CUST), "select by_user from order_events")))
        self.assertEqual(run(make_order("placed"), ask(CUST, "select to_jsonb(count(*) >= 0) from (select event, created_at from order_events) x"))["rs"], [True])

    def test_a_price_an_hour_and_a_new_admin_each_leave_one_line_with_the_person(self):
        dish = f"insert into menu_items (id, kitchen_id, name, price_paise) values ('{O}', '{K}', 'Thali', 14000)"
        r = run(dish, who(ADM), f"update menu_items set price_paise = 15000 where id = '{O}'", f"update kitchens set opens_at = '11:00' where id = '{K}'", f"update kitchens set opens_at = '11:00' where id = '{K}'", "reset role",
                f"insert into admins (user_id) values ('{C2}')", final="select jsonb_agg(jsonb_build_array(tbl, what, who, was ->> 'price_paise', is_now ->> 'price_paise') order by id) as l from admin_log")
        self.assertEqual(r["l"][:2], [["menu_items", "update", ADM, "14000", "15000"], ["kitchens", "update", ADM, None, None]], r)
        self.assertEqual(len(r["l"]), 3, r)   # the same hour again is no change; the third is the new admin (the login stands in this session)

    def test_only_an_admin_reads_the_log_and_nobody_writes_it(self):
        line = f"insert into admin_log (who, tbl, what) values ('{ADM}', 'kitchens', 'update')"
        self.assertEqual(run(line, ask(COOK, "select to_jsonb(count(*)) from admin_log"), ask(ADM, "select to_jsonb(count(*)) from admin_log"))["rs"], [0, 1])
        for q in (line, "delete from admin_log", "update admin_log set who = null"):
            self.assertIn("permission denied", str(raw(who(ADM), q)), q)

    def test_a_riders_place_is_no_line_in_the_log(self):
        self.assertEqual(run(who(RIDER), "select rider_ping(28.6, 77.2)", "select rider_ping(28.61, 77.2)", final="select count(*) as n from admin_log")["n"], 0)

    def test_staff_and_admins_cannot_be_written_past_the_functions(self):
        for q in (f"insert into admins (user_id) values ('{C2}')", f"insert into kitchen_staff (kitchen_id, user_id) values ('{K}', '{C2}')", f"insert into riders (user_id) values ('{C2}')", "delete from admins", "truncate admins",
                  f"update orders set total_paise = 1 where id = '{O}'", "delete from order_events"):
            self.assertIn("permission denied", str(raw(make_order("placed"), who(ADM), q)), q)

    def test_a_proved_number_cannot_be_typed_over_and_an_unproved_one_can(self):
        sure = f"update auth.users set phone = '919876500123', phone_confirmed_at = now() where id = '{CUST}'"
        put = lambda u, p: who(u) + [f"insert into customers (user_id, phone) values ('{u}', '{p}') on conflict (user_id) do update set phone = excluded.phone", "reset role"]
        r = run(sure, put(CUST, "9999999999"), put(CUST, "9999999998"), put(C2, "9999999997"), final=f"select (select phone from customers where user_id = '{CUST}') as a, (select phone from customers where user_id = '{C2}') as b")
        self.assertEqual((r["a"], r["b"]), ("9876500123", "9999999997"), r)


if __name__ == "__main__":
    unittest.main()
