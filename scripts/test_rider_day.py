# The rider's day: why he could not deliver, what customers said about him, his yes to the place (20261226120000_rider_day.sql). Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_rider_day.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN
from test_order_facts import COOK, PLACE, run
from test_order_tracking import CUST, O, OTHER, RIDER, who

ask = lambda call: f"insert into res (r) select to_jsonb({call})"
OFF = "alter table orders disable trigger user"
WAY = [OFF, PLACE, f"update orders set status = 'out_for_delivery', rider_id = '{RIDER}' where id = '{O}'"]
no = lambda code, note="null": ask(f"rider_refused_v2('{O}', '{code}', {note})")
ROW = f"(select row_to_json(o) from (select status, cancel_reason, refuse_code, refuse_note from orders where id = '{O}') o) as o"
ROOT = ["reset role", "select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true)"]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class RiderDay(unittest.TestCase):
    def test_not_delivered_keeps_the_reason_and_the_customers_words_stay(self):
        r = run(WAY, who(RIDER), no("maybe"), no("wrong_address"), no("spilled"), "reset role", final=ROW)
        self.assertEqual([x.get("error") for x in r["rs"]], ["invalid_reason", None, None], r)   # the same tap again is a yes, and the first reason stands
        self.assertEqual(r["o"], {"status": "cancelled", "cancel_reason": "refused_at_door", "refuse_code": "wrong_address", "refuse_note": None}, r)

    def test_words_only_with_something_else_and_they_go_with_the_account(self):
        r = run(WAY, who(RIDER), no("other", "'" + "x" * 201 + "'"), no("other", "'  The lift   is broken '"), "reset role", final=ROW)
        self.assertEqual((r["rs"][0]["error"], r["o"]["refuse_note"]), ("words", "The lift is broken"), r)
        r = run(PLACE, f"update orders set refuse_note = 'x' where id = '{O}'", f"update orders set address = '[deleted]' where id = '{O}'", final=ROW)
        self.assertIsNone(r["o"]["refuse_note"], r)

    def test_only_his_own_order_on_the_way(self):
        for p in (OTHER, CUST, COOK):
            r = run(WAY, who(p), no("refused"), "reset role", final=ROW)
            self.assertEqual((r["rs"][0]["error"], r["o"]["status"]), ("not_ready", "out_for_delivery"), (p, r))

    def test_what_customers_said_about_him(self):
        def said(n, reasons, words, age="1 day", p6=True, reader=RIDER):
            say = "'" + json.dumps({"order": O, "about": "rider", "reasons": reasons, "words": words}) + "'::jsonb"
            return run(OFF, PLACE, f"update orders set status = 'delivered', rider_id = '{RIDER}' where id = '{O}'", who(CUST), ask(f"rate_my_order_v1('{O}', 'rider', {n})"), ask(f"order_say_v1({say})"),
                       "select 1" if p6 else ask("consent_set_v1('P6', false, 'n1')"), ROOT, "alter table order_ratings disable trigger user", "alter table order_words disable trigger user",
                       f"update order_ratings set updated_at = now() - interval '{age}' where order_id = '{O}'", f"update order_words set updated_at = now() - interval '{age}' where order_id = '{O}'", who(reader), ask("rider_said_v1()"))["rs"][-1]
        r = said(5, ["on_time", "other"], "Polite. Call 9876500009")
        self.assertEqual(r, {"orders": 1, "rider": 5.0, "loved": [{"reason": "on_time", "n": 1}], "better": [], "words": [{"stars": 5, "words": "Polite. Call …", "reasons": ["on_time"]}]}, r)
        r = said(2, ["late"], "He was late to flat 4")
        self.assertEqual((r["rider"], r["better"], r["words"]), (2.0, [{"reason": "late", "n": 1}], []), r)   # a low one is a count, its words are the admin's
        none = {"orders": 0, "rider": None, "loved": [], "better": [], "words": []}
        self.assertEqual([said(5, ["on_time"], "x", age=a) for a in ("0 minutes", "9 days")], [none, none])   # not before tomorrow morning; not after a week
        self.assertEqual([said(5, ["on_time"], "x", p6=False), said(5, ["on_time"], "x", reader=OTHER)], [none, none])

    def test_the_place_is_a_no_until_he_said_yes(self):
        yes = ask("rider_place_yes_v1()")
        put = lambda v: ask(f"consent_set_v1('R1', {v}, 'rider-place@1')")
        r = run(who(RIDER), yes, put("true"), yes, put("false"), yes)["rs"]
        self.assertEqual((r[0], r[2], r[4]), (False, True, False), r)

    def test_his_places_go_after_30_days(self):
        put = lambda d: f"insert into rider_pings (user_id, lat, lng, at) values ('{RIDER}', 28.5, 77.2, now() - interval '{d} days')"
        r = run(f"delete from rider_pings where user_id = '{RIDER}'", put(29), put(31), "insert into res (r) select tidy_v1()", final=f"(select count(*) from rider_pings where user_id = '{RIDER}') as n")
        self.assertEqual((r["n"], r["rs"][0]["rider_places"] >= 1), (1, True), r)


if __name__ == "__main__":
    unittest.main()
