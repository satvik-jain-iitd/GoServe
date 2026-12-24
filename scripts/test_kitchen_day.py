# The kitchen's day: Open, Busy, Closed; sold out until tomorrow; decline on a reason; what customers said (20261226110000_kitchen_day.sql). Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_kitchen_day.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN
from test_order_facts import ADM, COOK, D, PLACE, raw, run
from test_order_tracking import CUST, K, O, who

ask = lambda call: f"insert into res (r) select to_jsonb({call})"
state = lambda s: ask(f"kitchen_state_set_v1('{K}', '{s}')")
no = lambda code, dishes="'{}'", words="null", o=O: ask(f"kitchen_decline_v1('{o}', '{code}', {dishes}, {words})")
OFF = ["alter table orders disable trigger user"]
PREP = f"update kitchens set prep_minutes = 20, open = true, active = true, opens_at = null, closes_at = null where id = '{K}'"


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Day(unittest.TestCase):
    def test_busy_lasts_an_hour_adds_15_minutes_and_only_staff_may(self):
        r = run(PREP, who(COOK), state("busy"), "reset role", who(CUST), state("closed"), "reset role", final=f"(select prep_now(k) from kitchens k where id = '{K}') as p, (select busy_until between now() + interval '59 min' and now() + interval '61 min' from kitchens where id = '{K}') as hour, (select open from kitchens where id = '{K}') as open")
        self.assertEqual((r["rs"][0]["ok"], r["rs"][1]["error"], r["p"], r["hour"], r["open"]), (True, "not_allowed", 35, True, True), r)
        r = run(PREP, who(COOK), state("busy"), state("closed"), state("open"), state("lunch"), "reset role", final=f"(select prep_now(k) from kitchens k where id = '{K}') as p")
        self.assertEqual(([x["ok"] for x in r["rs"]], r["rs"][1]["open"], r["p"]), ([True, True, True, False], False, 20), r)

    def test_a_busy_kitchens_yes_and_promise_are_15_minutes_later(self):
        both = [run(PREP, who(COOK), state(s), "reset role", PLACE, f"update orders set status = 'accepted' where id = '{O}'", final=f"(select round(extract(epoch from ready_by - now()) / 60) from orders where id = '{O}') as ready, (select round(extract(epoch from promised_at - now()) / 60) from orders where id = '{O}') as promise") for s in ("open", "busy")]
        self.assertEqual((both[0]["ready"], both[1]["ready"], both[1]["promise"] - both[0]["promise"]), (20, 35, 15), both)

    def test_what_ran_out_comes_back_the_next_day_and_what_the_admin_took_off_does_not(self):
        off = f"update menu_items set available = false where id = '{D}'"
        after = lambda who_, age: run(PREP, who(who_), off, "reset role", "select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true)", f"update menu_items set ran_out_at = ran_out_at - interval '{age}' where id = '{D}'", "insert into res (r) select to_jsonb(kitchens_morning_v1())", final=f"(select available from menu_items where id = '{D}') as a")
        self.assertEqual([after(COOK, "26 hours")["a"], after(COOK, "1 minute")["a"], after(ADM, "26 hours")["a"]], [True, False, False])

    def test_decline_a_dish_is_sold_out(self):
        r = run(PLACE, who(COOK), no("sold_out"), no("sold_out", f"array['{D}']::uuid[]"), "reset role", final=f"(select row_to_json(o) from (select status, cancelled_by, cancel_reason, cancel_code from orders where id = '{O}') o) as o, (select available from menu_items where id = '{D}') as a, (select ran_out_at is not null from menu_items where id = '{D}') as t")
        self.assertEqual((r["rs"][0]["error"], r["rs"][1]["ok"], r["a"], r["t"]), ("which_dish", True, False, True), r)
        self.assertEqual(r["o"], {"status": "cancelled", "cancelled_by": "kitchen", "cancel_reason": "Sorry, Thali is sold out today, so we cannot make this order.", "cancel_code": "sold_out"})

    def test_decline_other_words_and_who_may(self):
        r = run(PLACE, who(CUST), no("closing"), "reset role", who(COOK), no("nonsense"), no("other"), no("other", words="' The  stove broke down. '"), no("closing"), "reset role", final=f"(select cancel_reason from orders where id = '{O}') as w, (select available from menu_items where id = '{D}') as a")
        self.assertEqual([x.get("error") for x in r["rs"]], ["not_allowed", "invalid_reason", "words", None, None], r)
        self.assertEqual((r["w"], r["a"]), ("The stove broke down.", True))

    def test_what_customers_said_has_no_name_no_number_and_obeys_the_choice(self):
        end = [*OFF, PLACE, f"update orders set status = 'delivered' where id = '{O}'", who(CUST), ask(f"rate_my_order_v1('{O}', 'food', 2)"), ask("order_say_v1('" + json.dumps({"order": O, "about": "food", "reasons": ["cold", "other"], "words": "Cold. Call 9876500009"}) + "'::jsonb)")]
        see = ["reset role", who(COOK), ask(f"kitchen_said_v1('{K}')")]
        r = run(end, see)["rs"][-1]
        self.assertEqual((r["orders"], r["food"], r["better"], r["loved"]), (1, 2.0, [{"reason": "cold", "n": 1, "dish": "Thali", "dish_n": 1}], []), r)
        self.assertEqual([(w["stars"], w["words"], w["dish"], w["reason"]) for w in r["words"]], [(2, "Cold. Call …", "Thali", "cold")])
        r = run(end, ask("consent_set_v1('P6', false, 'n1')"), see)["rs"][-1]
        self.assertEqual((r["orders"], r["food"], r["words"]), (0, None, []), r)
        self.assertIn("not_staff", str(raw(who(CUST), ask(f"kitchen_said_v1('{K}')"))))


if __name__ == "__main__":
    unittest.main()
