# QA review, 24 Dec 2026: rules that could be broken without any test turning red. Each test here was asked for by a wrong change that nobody noticed. Every check ends in ROLLBACK.
# Run: GS_DB_URL=... python3 -m unittest scripts/test_small_rules.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_order_tracking import CUST, K, O, RIDER, make_order, who
from test_cash_book import ADM, COOK, O2, ask, bring, hand, road, run, second
import test_safe_doors as D
import test_place_order_v2 as P

STRANGER, COOK_B, KB, R2 = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("d1", "d2", "d3", "d4")]
B = [f"insert into auth.users (id) values ('{STRANGER}'), ('{COOK_B}'), ('{R2}')", f"insert into kitchens (id, name, pin_codes, open, active) values ('{KB}', 'Kitchen B', '{{110099}}', true, true)",
     f"insert into kitchen_staff (kitchen_id, user_id) values ('{KB}', '{COOK_B}')", f"insert into riders (user_id, name) values ('{R2}', 'Imran')"]


def tries(uid, call):
    """A call that may end in an error: the word of the error is the answer."""
    return who(uid) + [f"do $do$ begin perform {call}; insert into res (r) values ('\"done\"'); exception when others then insert into res (r) values (to_jsonb(sqlerrm)); end $do$", "reset role"]


ANS = "(select jsonb_agg(r order by i) from res) as rs"
err = lambda r: [x if isinstance(x, str) else x.get("error", x.get("ok")) for x in r["rs"]]


def go(*steps, final=ANS):
    r = run(B, *steps, final=final)
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class WhoMay(unittest.TestCase):
    def test_nobody_but_the_orders_own_rider_says_that_he_is_at_the_door(self):
        for uid in (STRANGER, R2, CUST, COOK, COOK_B):
            self.assertEqual(err(go(road, ask(uid, f"act_on_order('{O}', 'arriving', null)"))), ["not_allowed"], uid)
        self.assertEqual(err(go(road, ask(RIDER, f"act_on_order('{O}', 'arriving', null)"))), [True])

    def test_a_cook_opens_and_closes_only_his_own_kitchen(self):
        is_open = f"{ANS}, (select open from kitchens where id = '{K}') as a, (select open from kitchens where id = '{KB}') as b"
        r = go(tries(COOK_B, f"set_kitchen_open('{K}', false)"), tries(COOK_B, f"set_kitchen_open('{KB}', false)"), tries(STRANGER, f"set_kitchen_open('{K}', false)"), final=is_open)
        self.assertEqual((r["rs"], r["a"], r["b"]), (["not_allowed", "done", "not_allowed"], True, False))

    def test_only_an_admin_reads_the_takings_and_the_team(self):
        for call in ("day_numbers_v1(current_date)", "admin_people()"):
            self.assertEqual([x in ("not_admin", "not_allowed") for x in go(*[tries(u, call) for u in (STRANGER, COOK, RIDER)])["rs"]], [True] * 3, call)
            self.assertEqual(go(tries(ADM, call))["rs"], ["done"], call)

    def test_a_call_and_an_open_page_belong_to_the_order_of_that_person(self):
        n = f"{ANS}, (select count(*) from order_events where event = 'customer.call') as n, (select client_platform from orders where id = '{O}') as app"
        r = go(make_order("accepted"), tries(STRANGER, f"customer_call('{O}')"), tries(CUST, f"customer_call('{O}')"), tries(STRANGER, f"order_platform('{O}', 'ios')"), tries(CUST, f"order_platform('{O}', 'windows')"),
               tries(CUST, f"order_platform('{O}', 'android')"), tries(CUST, f"order_platform('{O}', 'ios')"), final=n)
        self.assertEqual((r["rs"], r["n"], r["app"]), (["order_not_found", "done", "order_not_found", "invalid_platform", "done", "done"], 1, "android"))
        self.assertEqual(go(road, tries(R2, f"rider_at_door('{O}', 40)"), tries(RIDER, f"rider_at_door('{O}', 40)"))["rs"], ["order_not_found", "done"])
        r = go(road, ask(RIDER, f"act_on_order('{O}', 'arriving', null)"), ask(R2, f"rider_arriving_at('{O}')"), ask(RIDER, f"rider_arriving_at('{O}') is not null"))
        self.assertEqual(r["rs"][1:], [None, True])


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Cash(unittest.TestCase):
    def test_a_kitchen_takes_only_its_own_cash_from_a_rider(self):
        # he brings the cash of two kitchens: the cook of A confirms both, and nothing at all is written down
        other = [s.replace(f"'{K}'", f"'{KB}'") if s.startswith("insert into orders") else s for s in second]
        given = f"{ANS}, (select count(*) from orders where cash_handed_at is not null) as n"
        r = go(road, bring("cash"), other, hand([O, O2], 350), final=given)
        self.assertEqual((err(r)[-1] is not True, r["n"]), (True, 0), r)
        r = go(road, bring("cash"), other, hand([O], 100), final=given)
        self.assertEqual((err(r)[-1], r["n"]), (True, 1), r)
        r = go(road, bring("cash"), ask(COOK_B, f"kitchen_handover_v2('{RIDER}', array['{O}']::uuid[], 100)"), final=given)
        self.assertEqual((err(r)[-1] is not True, r["n"]), (True, 0), r)

    def test_a_rider_changes_how_he_was_paid_only_on_his_own_order_and_only_before_he_gives_the_cash_away(self):
        change = lambda uid: ask(uid, f"rider_change_paid('{O}', 'upi_door')")
        paid = f"{ANS}, (select paid_by from orders where id = '{O}') as p"
        r = go(road, bring("cash"), change(R2), change(STRANGER), final=paid)
        self.assertEqual((err(r)[1:], r["p"]), (["order_not_found"] * 2, "cash"))
        r = go(road, bring("cash"), hand([O], 100), change(RIDER), final=paid)
        self.assertEqual((err(r)[-1], r["p"]), ("handed_over", "cash"))
        r = go(road, bring("cash"), change(RIDER), final=paid)
        self.assertEqual((err(r)[-1], r["p"]), (True, "upi_door"))

    def test_the_takings_of_a_day_begin_and_end_at_midnight_in_india(self):
        at = lambda o, t: f"update orders set created_at = '{t}+05:30' where id = '{o}'"
        r = go(road, bring("cash"), second, "alter table orders disable trigger user", at(O, "2026-12-20 23:59:30"), at(O2, "2026-12-21 00:00:30"), who(ADM),
               final="(select jsonb_agg(jsonb_build_array(d::text, coalesce((select n.orders from day_numbers_v1(d) n), 0)) order by d) from generate_series(date '2026-12-19', '2026-12-22', '1 day') g, lateral (select g::date as d) x) as days")
        self.assertEqual([x[1] for x in r["days"]], [0, 1, 1, 0], r)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Limits(unittest.TestCase):
    def test_a_second_login_with_the_same_number_does_not_get_two_more_cash_orders(self):
        # the number moved to a new login; the orders under it still stand
        me2 = D.OTHER
        steps = [D.place("k1"), D.place("k2", address="Flat 5, Green Park"), f"update orders set customer_phone = '9876500001'", f"update auth.users set phone = null where id = '{D.ME}'", f"update auth.users set phone = '919876500001' where id = '{me2}'",
                 D.place("k3", session=me2, address="Flat 6, Green Park")]
        self.assertEqual(D.say(D.run(*steps)), [(True, True), (True, True), (False, "two_on_the_way")])

    def test_wrong_codes_have_a_ceiling_for_one_login_and_for_one_address(self):
        fresh = ["delete from otp_asks", "delete from otp_codes"]
        many = lambda n, who_, ip: f"""do $do$ declare v jsonb; ph text; begin for i in 1..{n} loop ph := (9100000000 + i)::text; insert into otp_codes (phone, code_hash, expires_at) values ('91' || ph, 'x', now() + interval '10 minutes');
            v := otp_verify_v3(ph, '000000', {who_}, {ip}); insert into res (r) values (v); end loop; end $do$"""
        count = "(select jsonb_object_agg(e, n) from (select r ->> 'error' as e, count(*) as n from res group by 1) x) as c"
        self.assertEqual(D.run(*fresh, many(23, f"'{D.ME}'", "null"), final=count)["c"], {"wrong_code": 20, "too_many_attempts": 3})
        self.assertEqual(D.run(*fresh, many(123, "gen_random_uuid()", "'49.36.1.2'"), final=count)["c"], {"wrong_code": 120, "too_many_attempts": 3})


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Hours(unittest.TestCase):
    def test_a_kitchen_that_is_open_past_midnight(self):
        at = [("19:59", False), ("20:00", True), ("23:00", True), ("00:30", True), ("01:59", True), ("02:00", False), ("12:00", False)]
        r = sql("select jsonb_agg(kitchen_open_now(true, true, '20:00', '02:00', ('2026-12-24 ' || t || '+05:30')::timestamptz) order by n) as a from unnest(array[" + ", ".join(f"'{t}'" for t, _ in at) + "]) with ordinality x(t, n)")
        self.assertEqual(r[0]["a"], [x for _, x in at])


if __name__ == "__main__":
    unittest.main()
