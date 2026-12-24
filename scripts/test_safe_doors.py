# System design review, 24 Dec 2026 (20261225190000_safe_doors.sql): who may place an order, and the ceilings on sign-in codes. Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_safe_doors.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
import test_place_order_v2 as P

ME, GUEST, OTHER = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("a1", "a2", "a3")]
KID = P.K.strip("'")
PEOPLE = [f"insert into auth.users (id, phone, phone_confirmed_at, is_anonymous) values ('{ME}', '919876500001', now(), false), ('{OTHER}', '919876500003', now(), false), ('{GUEST}', null, null, true)",
          f"insert into customers (user_id, name, phone, address, pin_code) values ('{ME}', 'Asha', '9876500001', 'Flat 4', '110016') on conflict (user_id) do nothing",
          "create temp table res (i serial, r jsonb)", "grant all on res to public", "grant usage on sequence res_i_seq to public"]


def place(key="k1", session=ME, method="cod", **more):
    p = {"session": session, "key": key, "kitchen": KID, "lines": json.loads(P.LINES), "address": "Flat 4, Green Park", "item_total": 32000, "bill": json.loads(P.BILL), "method": method, **more}
    return f"insert into res (r) select place_order_v3('{json.dumps(p)}'::jsonb)"


def run(*steps, final="(select jsonb_agg(r order by i) from res) as rs"):
    r = sql("begin; " + "; ".join(P.SETUP + PEOPLE + list(steps) + [f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


say = lambda r: [(x["ok"], x.get("created", x.get("error"))) for x in r["rs"]]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class WhoMayOrder(unittest.TestCase):
    def test_only_a_person_who_signed_in(self):
        self.assertEqual(say(run(place(), place(session=GUEST), place(session="demo"), place(session="00000000-0000-0000-0000-0000000000ff"))), [(True, True)] + [(False, "sign_in_first")] * 3)

    def test_the_landmark_and_the_app_are_kept_and_the_way_to_pay_is_known_from_the_first_second(self):
        r = run("update settings set value = '[\"upi\"]' where name = 'pay_online_ways'", place(method="online", landmark="  Blue gate  ", platform="android", version="1.2"),
                final="(select jsonb_agg(r) from res) as rs, (select row_to_json(o) from (select landmark, client_platform, client_version, payment_method, address from orders) o) as o, (select count(*) from notices) as rung")
        self.assertEqual(r["o"], {"landmark": "Blue gate", "client_platform": "android", "client_version": "1.2", "payment_method": "online", "address": "Flat 4, Green Park"}, r)
        self.assertEqual(say(run(place(method="online"))), [(False, "way_closed")])

    def test_an_online_order_does_not_ring_in_the_kitchen_before_its_money_is_there(self):
        cook = "00000000-0000-0000-0000-0000000000c5"
        ring = [f"update kitchens set synthetic = false where id = {P.K}", f"insert into auth.users (id) values ('{cook}')", f"insert into kitchen_staff (kitchen_id, user_id) values ({P.K}, '{cook}')", f"insert into notice_devices (person, app, kind, address) values ('{cook}', 'kitchen', 'web', 'x')",
                "update settings set value = '[\"upi\"]' where name = 'pay_online_ways'"]
        n = "(select count(*) from notices where kind = 'kitchen_ring') as n"
        self.assertEqual([run(*ring, place(method=m), final=n)["n"] for m in ("cod", "online")], [1, 0])

    def test_the_same_tap_with_a_new_key_is_the_same_order_and_another_dish_is_another_order(self):
        r = run(place("k1"), place("k2"), final="(select jsonb_agg(r order by i) from res) as rs, (select count(*) from orders) as n")
        self.assertEqual((say(r), r["n"], r["rs"][0]["order"]["id"] == r["rs"][1]["order"]["id"]), ([(True, True), (True, False)], 1, True), r)
        r = run(place("k1"), "update orders set created_at = now() - interval '4 minutes'", place("k2"), final="(select count(*) from orders) as n")
        self.assertEqual(r["n"], 2)
        r = run(place("k1"), place("k2", address="Flat 5, Green Park"), final="(select count(*) from orders) as n")
        self.assertEqual(r["n"], 2)

    def test_a_third_cash_order_waits_until_one_has_come(self):
        a = [place(f"k{i}", address=f"Flat {i}, Green Park") for i in (1, 2, 3)]
        self.assertEqual(say(run(*a)), [(True, True), (True, True), (False, "two_on_the_way")])
        self.assertEqual(say(run(a[0], a[1], "update orders set status = 'cancelled' where client_order_key = 'k1'", a[2]))[2], (True, True))
        self.assertEqual(say(run(a[0], a[1], a[0]))[2], (True, False))   # a retry of an order that exists is answered, whatever stands

    def test_an_app_never_calls_it_itself(self):
        r = sql("begin; " + "; ".join(P.SETUP + PEOPLE + [f"set local request.jwt.claims = '{{\"sub\": \"{ME}\", \"role\": \"authenticated\"}}'", "set local role authenticated", place()]) + "; rollback;")
        self.assertIn("permission denied", str(r))


PH = "9876500009"
send = lambda who=ME, ph=PH, ip="49.36.1.2": f"insert into res (r) select otp_send_v3('{ph}', '{who}', '{ip}')"
check = lambda code, who=ME, ph=PH, ip="49.36.1.2": f"insert into res (r) select otp_verify_v3('{ph}', {code}, '{who}', '{ip}')"
CODE = lambda n: f"(select r ->> 'code' from res where r ? 'code' order by i offset {n} limit 1)"
WRONG = "'000000'"
FRESH = ["delete from otp_codes", "delete from otp_asks"]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Codes(unittest.TestCase):
    ok = staticmethod(lambda r: [x["ok"] for x in r["rs"]])

    def test_three_in_ten_minutes_for_one_person_and_a_stranger_cannot_lock_the_owner_out(self):
        r = run(*FRESH, *[send(OTHER)] * 4, send(ME), check(CODE(3), ME))
        self.assertEqual(self.ok(r), [True, True, True, False, True, True], r)

    def test_the_first_message_was_slow_and_its_code_still_works_once(self):
        r = run(*FRESH, send(), send(), check(CODE(0)), check(CODE(1)))
        self.assertEqual(self.ok(r), [True, True, True, False], r)
        self.assertEqual(r["rs"][3]["error"], "no_code")

    def test_one_person_asking_for_many_numbers_is_stopped_at_six(self):
        r = run(*FRESH, *[send(ph=f"98765{i:05d}") for i in range(8)])
        self.assertEqual(self.ok(r), [True] * 6 + [False] * 2)

    def test_one_internet_address_is_stopped_at_sixty_and_an_ipv6_house_counts_as_one(self):
        many = lambda ip: f"insert into res (r) select otp_send_v3('98' || lpad(i::text, 8, '0'), gen_random_uuid(), {ip}) from generate_series(1, 70) i"
        self.assertEqual(sum(self.ok(run(*FRESH, many("'49.36.1.2'")))), 60)
        self.assertEqual(sum(self.ok(run(*FRESH, many("'2409:4050:e0e:1::' || i")))), 60)
        self.assertEqual(sum(self.ok(run(*FRESH, many("'2409:4050:e0e:' || i || '::1'")))), 70)
        self.assertEqual(sum(self.ok(run(*FRESH, many("null")))), 70)   # the address is not known: the other ceilings hold

    def test_the_whole_day_has_an_end_and_the_owner_hears_before_it(self):
        adm = "00000000-0000-0000-0000-0000000000c6"
        r = run(*FRESH, "update settings set value = '10' where name = 'otp_day_cap'", f"insert into auth.users (id) values ('{adm}')", f"insert into admins (user_id) values ('{adm}')", f"insert into notice_devices (person, app, kind, address) values ('{adm}', 'admin', 'web', 'x')",
                "insert into res (r) select otp_send_v3('98' || lpad(i::text, 8, '0'), gen_random_uuid(), null) from generate_series(1, 13) i", final="(select count(*) filter (where (r ->> 'ok')::boolean) from res) as sent, (select jsonb_agg(words ->> 'body') from notices where kind = 'codes_many') as told")
        self.assertEqual((r["sent"], r["told"]), (10, ["8 of 10. After that nobody new can sign in."]), r)

    def test_five_wrong_tries_and_a_new_code_starts_again(self):
        r = run(*FRESH, send(), *[check(WRONG)] * 6, final="(select jsonb_agg(r order by i) from res) as rs")
        self.assertEqual([x.get("attempts_left", x.get("error")) for x in r["rs"][1:]], [4, 3, 2, 1, 0, "too_many_attempts"], r)

    def test_guessing_from_many_logins_is_stopped_for_the_number(self):
        r = run(*FRESH, send(), f"insert into res (r) select otp_verify_v3('{PH}', '000000', gen_random_uuid(), null) from generate_series(1, 40) i", final="(select count(*) from otp_asks where kind = 'wrong') as n")
        self.assertEqual(r["n"], 30)

    def test_no_number_and_no_address_stands_in_clear_and_no_app_can_ask(self):
        r = run(*FRESH, send(), final="(select row_to_json(a)::text from otp_asks a) as t")
        self.assertNotIn(PH, r["t"]); self.assertNotIn("49.36", r["t"])
        for role in ("anon", "authenticated"):
            for call in (f"select otp_send_v3('{PH}', '{ME}', null)", f"select otp_verify_v3('{PH}', '1', '{ME}', null)", "select * from otp_asks", "insert into waitlist (lat, lng, pin_code) values (28.9, 77.9, '110099')"):
                self.assertIn("denied", str(sql(f"begin; set local role {role}; {call}; rollback;")), (role, call))


if __name__ == "__main__":
    unittest.main()
