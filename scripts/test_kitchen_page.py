# Design review CR-0051, 0053, 0074, 0133, 0137, 0187: the photo lists, the kitchen's photo of the day, the licence, the most ordered dish. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_kitchen_page.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql, migration_inside
from test_order_actions import ADMIN, CUST, D, K, K2, KITCHEN, KITCHEN2, OTHER, SETUP, who

MIG = migration_inside(["20261225110000_kitchen_page.sql"], "to_regproc('public.kitchen_page_v1') is not null")
U = "0a1b2c3d-0000-4000-8000-0123456789ab"
UP, DAY = f"list/{U}.webp", f"{K}/{U}.webp"
ANON = ["reset role", "set local role anon"]


def put(bucket, name):
    return f"insert into storage.objects (bucket_id, name) values ('{bucket}', '{name}')"


def ask(call):
    return f"insert into res (r) select to_jsonb({call})"


def run(*steps):
    def flat(x):
        return [y for e in x for y in flat(e)] if isinstance(x, (list, tuple)) else [x]
    r = sql("begin; " + "; ".join(([MIG] if MIG else []) + SETUP + flat(steps) + ["reset role; select (select jsonb_agg(r order by i) from res) as rs"]) + "; rollback;")
    return r[-1]["rs"] if isinstance(r, list) else r


def change(what, **a):
    named = "".join(f", p_{k} => '{v}'" if v is not None else "" for k, v in a.items())
    return ask(f"app_photos_change_v1('banner', '{what}'{named})")


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class KitchenPage(unittest.TestCase):
    def test_anybody_reads_the_welcome_photos_and_the_page_but_no_table(self):
        w, p = run(ANON, ask("welcome_photos_v1()"), ask(f"kitchen_page_v1('{K}')"))
        self.assertEqual(([x["object"] for x in w], w[0]["line"]), (["app:tadka", "app:roti", "app:dal", "app:tray"], "Tadka, the moment you order"))
        self.assertEqual((p["today_photo"], p["top_dish"], len(p["banner"]), p["food"]["name"], p["food"]["fssai"]), (None, None, 4, "Test", None))
        for t in ("app_photos", "app_photos_log", "kitchen_day_photos", "kitchen_top_dish"):
            self.assertIn("permission denied", str(run(who(CUST), f"select * from {t}")), t)

    def test_only_an_admin_changes_a_list_and_a_change_in_one_never_touches_the_other(self):
        for u in (CUST, KITCHEN):
            self.assertIn("not_admin", str(run(who(u), change("add", object="app:dal"))))
        r = run(who(ADMIN), put("app-photos", UP), change("add", object=UP, line="Hot", under=""), ask("app_photos_get_v1('welcome')"))
        self.assertEqual((r[0]["ok"], len(r[0]["photos"]), r[0]["photos"][4]["object"], len(r[1])), (True, 5, UP, 4), r)

    def test_a_list_holds_one_to_six_and_the_last_photo_stays(self):
        r = run(who(ADMIN), [change("add", object="app:dal")] * 3)
        self.assertEqual([x.get("error") for x in r], [None, None, "full"])
        first = "(select id from app_photos where list = 'banner' and kitchen_id is null order by pos limit 1)"
        drop = f"do $x$ declare v jsonb; begin select app_photos_change_v1('banner', 'remove', p_id => ((app_photos_get_v1('banner') -> 0) ->> 'id')::uuid) into v; insert into res (r) values (v); end $x$"
        self.assertEqual([x.get("error") for x in run(who(ADMIN), [drop] * 4)], [None, None, None, "last_photo"], first)

    def test_earlier_and_later_swap_two_places_and_the_ends_stay(self):
        move = lambda what, i: f"do $x$ declare v jsonb; begin select app_photos_change_v1('banner', '{what}', p_id => ((app_photos_get_v1('banner') -> {i}) ->> 'id')::uuid) into v; insert into res (r) values (v); end $x$"
        r = run(who(ADMIN), move("later", 0), move("earlier", 0), move("later", 3), move("earlier", 3))
        self.assertEqual([[p["object"][4:] for p in x["photos"]] for x in r], [["roti", "tadka", "dal", "tray"]] * 3 + [["roti", "tadka", "tray", "dal"]], r)

    def test_a_photo_that_never_arrived_or_an_address_is_refused(self):
        for bad in (UP, "https://evil.test/x.webp", "../x.webp", "app:cat"):
            self.assertEqual(run(who(ADMIN), change("add", object=bad))[0]["error"], "invalid_object", bad)
        self.assertEqual(run(who(ADMIN), change("add", object="app:dal", line="x" * 41))[0]["error"], "too_long")

    def test_the_cook_uploads_only_into_his_own_kitchen_and_nobody_else_uploads(self):
        self.assertIsNone(run(who(KITCHEN), put("day-photos", DAY)))
        for u, b, n in ((KITCHEN2, "day-photos", DAY), (CUST, "day-photos", DAY), (KITCHEN, "app-photos", UP), (CUST, "app-photos", UP)):
            self.assertIn("row-level security", str(run(who(u), put(b, n))), (u, b))

    def test_the_photo_of_the_day_shows_only_after_the_admins_yes_and_only_that_photo(self):
        two = DAY.replace("89ab", "89ac")
        add = lambda o: ask(f"kitchen_photo_add_v1('{K}', '{o}')")
        page = ask(f"kitchen_page_v1('{K}') -> 'today_photo'")
        yes = lambda o, v="true": ask(f"kitchen_photo_answer_v1('{K}', '{o}', {v})")
        r = run(who(KITCHEN), put("day-photos", DAY), put("day-photos", two), add(DAY), page, who(ADMIN), ask("kitchen_photos_waiting_v1()"), yes(DAY), page, ask("kitchen_photos_waiting_v1()"),
                who(KITCHEN), add(DAY), page, add(two), page, who(ADMIN), yes(DAY), yes(two, "false"), page)
        self.assertEqual((r[0]["state"], r[1], r[2][0]["object"], r[3]["ok"], r[4], r[5]), ("waiting", None, DAY, True, DAY, []), r)
        self.assertEqual((r[6]["state"], r[7]), ("used", DAY), "the same photo sent again after a lost answer keeps its yes")
        self.assertEqual((r[8]["state"], r[9]), ("waiting", None), "a new photo waits again")
        self.assertEqual((r[10]["error"], r[11]["ok"], r[12]), ("gone", True, None), "a yes for the old photo is not a yes for the new one")

    def test_another_kitchen_or_a_customer_cannot_send_or_answer(self):
        for u in (KITCHEN2, CUST, OTHER):
            self.assertIn("not_staff", str(run(who(u), ask(f"kitchen_photo_add_v1('{K}', '{DAY}')"))))
        for u in (KITCHEN, CUST):
            self.assertIn("not_admin", str(run(who(u), ask(f"kitchen_photo_answer_v1('{K}', '{DAY}', true)"))))

    def test_yesterdays_photo_is_gone_today(self):
        r = run(f"insert into kitchen_day_photos (kitchen_id, day, object, state) values ('{K}', india_day() - 1, '{DAY}', 'used')", ask(f"kitchen_page_v1('{K}') -> 'today_photo'"))
        self.assertEqual(r, [None])

    def test_most_ordered_needs_ten_delivered_orders_and_is_never_the_thali(self):
        E = "00000000-0000-0000-0000-0000000000e1"
        def orders(n, dish, status, start, days=1):
            return (f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, status, created_at) select gen_random_uuid(), '{K}', '{CUST}', 'z{start}' || g, "
                    f"jsonb_build_array(jsonb_build_object('menu_item_id', '{dish}', 'qty', 3)), 100, 'x', '{status}', now() - interval '{days} days' from generate_series(1, {n}) g")
        dish = [f"insert into menu_items (id, kitchen_id, name, price_paise, category) values ('{E}', '{K}', 'Rajma', 100, 'Mains')", f"update menu_items set category = 'Thali' where id = '{D}'"]
        top = [ask("top_dishes_refresh_v1()"), ask(f"kitchen_page_v1('{K}') -> 'top_dish'")]
        self.assertEqual(run(dish, orders(9, E, "delivered", "a"), orders(30, E, "cancelled", "b"), orders(30, E, "delivered", "c", 40), orders(30, D, "delivered", "d"), top)[1], None)
        self.assertEqual(run(dish, orders(10, E, "delivered", "a"), orders(30, D, "delivered", "d"), top)[1], E)

    def test_a_licence_is_14_digits_and_an_allergen_is_a_known_word(self):
        self.assertIn("violates", str(run(f"update kitchens set fssai = '123' where id = '{K2}'")))
        self.assertIn("violates", str(run(f"update kitchens set allergens = array['water'] where id = '{K2}'")))
        r = run(f"update kitchens set fssai = '10000000000000', allergens = array['milk','soy'], address = '12 Road' where id = '{K2}'", ANON, ask(f"kitchen_page_v1('{K2}') -> 'food'"))
        self.assertEqual(r[0], {"name": "Other", "address": "12 Road", "fssai": "10000000000000", "allergens": ["milk", "soy"]})


if __name__ == "__main__":
    unittest.main()
