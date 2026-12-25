# Stage 8 (20261228120000_alerts_rest.sql): the lines of the alerts list that nobody sent before. Every check ends in ROLLBACK.
import unittest
from test_schema import TOKEN
from test_order_tracking import CUST, K, O, OTHER, RIDER
from test_notices import ADM, BASE, COOK, R2, TAKE, TICK, adm, ask, cook, cus, dev, go, lines, order, rid, run

STOP = ["delete from run_log", "delete from job_runs where name = 'tick'"] + ["insert into run_log (workflow, status, created_at) values ('fn:orders', 500, now() - interval '9 minutes')"] * 3
WORK = "insert into run_log (workflow, status, created_at) values ('fn:orders', 200, clock_timestamp())"
NOON = "date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' + interval '12 hours'"
WANT = lambda person, pin="110017", ago=1, more="null, null": f"insert into area_requests (user_id, pin, lat, lng, created_at) values ('{person}', '{pin}', {more}, now() - interval '{ago} days')"
SAKET = [f"delete from area_requests", f"update kitchens set pin_codes = array['110017'] where id = '{K}'"]
OPEN = lambda who=ADM, pin="110017", place="Saket": ask(who, f"area_open_v1('{pin}', '{place}')")
AREA = f"select notices_area({NOON})"
STARS = lambda n: f"insert into order_ratings (order_id, kitchen_id, food_score) values ('{O}', '{K}', {n})"
WORDS = lambda r: f"insert into order_words (order_id, about, reasons) values ('{O}', 'food', array['{r}'])"


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Rest(unittest.TestCase):
    def test_ring_once_goes_the_whole_way_and_only_for_the_kitchens_own_people(self):
        r = run(cook, ask(COOK, "ring_test_v1()"), TAKE)
        self.assertEqual(r["rs"][0], {"ok": True}, r)
        self.assertEqual([(m["kind"], m["message"]["kind"], m["message"]["level"]) for m in r["rs"][1]], [("android", "ring_test", "ring")], r)
        self.assertEqual(run(cook, dev(OTHER, "customer"), ask(OTHER, "ring_test_v1()"))["rs"][0]["error"], "not_allowed")
        self.assertEqual(run(ask(COOK, "ring_test_v1()"))["rs"][0]["error"], "no_phone")

    def test_the_test_never_rings_over_a_real_order_and_not_without_end(self):
        r = run(cook, order(), ask(COOK, "ring_test_v1()"))
        self.assertEqual((r["rs"][0], lines(r, kind="ring_test")), ({"ok": True, "rings_already": True}, []), r)
        many = "insert into notices (person, app, kind, tag, step, level, words, version, ends_at, closed_at) select '%s', 'kitchen', 'ring_test', 'ring_test', 'x' || i, 'ring', '{}', 1, now(), now() from generate_series(1, 10) i" % COOK
        self.assertEqual(run(cook, many, ask(COOK, "ring_test_v1()"))["rs"][0]["error"], "too_many")

    def test_a_bad_meal_says_what_was_wrong_in_the_same_line(self):
        gone = [adm, order(), go("accepted", "preparing", "ready+", "out_for_delivery", "delivered")]
        said = lambda *s: [t for t, _, why in lines(run(gone, *s), kind="bad_rating") if why is None]
        self.assertEqual(said(STARS(2)), ["2 stars for the food"])
        self.assertEqual(said(STARS(2), WORDS("not_fresh")), ["2 stars: not fresh"])
        self.assertEqual(said(STARS(1), WORDS("cold")), ["1 star: came cold"])
        self.assertEqual(said(STARS(4), WORDS("cold")), [])
        self.assertEqual(len(lines(run(gone, STARS(2), WORDS("not_fresh")), kind="bad_rating")), 1)

    def test_we_deliver_there_now_goes_to_who_asked_once_and_only_after_your_button(self):
        self.assertEqual(lines(run(cus, SAKET, WANT(CUST), AREA), kind="area"), [])
        r = run(cus, SAKET, WANT(CUST), OPEN(), AREA, AREA, "select notice_rounds()", TAKE)
        self.assertEqual(r["rs"][0], {"ok": True, "waiting": 1}, r)
        self.assertEqual(lines(r, kind="area"), [("We deliver in Saket now", "You asked us to tell you.", None)], r)
        self.assertEqual(r["rs"][1][0]["message"]["level"], "silent", r)

    def test_nothing_is_said_when_no_kitchen_reaches_him_and_nobody_else_can_press_it(self):
        self.assertEqual(run(SAKET, WANT(CUST, "110099"), OPEN(pin="110099"))["rs"][0]["error"], "not_served")
        self.assertEqual(run(SAKET, OPEN())["rs"][0]["error"], "not_served")
        self.assertEqual(run(SAKET, WANT(CUST), OPEN(who=COOK))["rs"][0]["error"], "not_allowed")
        self.assertEqual(lines(run(cus, SAKET, WANT(CUST), OPEN(), f"update kitchens set active = false where id = '{K}'", AREA), kind="area"), [])

    def test_ten_people_a_day_the_longest_wait_first_and_never_at_night(self):
        crowd = ["insert into auth.users (id) select ('00000000-0000-0000-0000-0000000e' || lpad(i::text, 4, '0'))::uuid from generate_series(1, 12) i",
                 "insert into notice_devices (person, app, kind, address) select '00000000-0000-0000-0000-0000000e' || lpad(i::text, 4, '0'), 'customer', 'web', 'crowd-' || i from generate_series(1, 12) i",
                 "insert into area_requests (user_id, pin, created_at) select ('00000000-0000-0000-0000-0000000e' || lpad(i::text, 4, '0'))::uuid, '110017', now() - make_interval(days => 20 - i) from generate_series(1, 12) i"]
        n = "(select jsonb_agg(right(person, 2) order by person) from notices where kind = 'area') as n"
        one = run(SAKET, crowd, OPEN(), AREA, AREA, final=n)["n"]
        self.assertEqual(one, [f"{i:02d}" for i in range(1, 11)])
        self.assertEqual(len(run(SAKET, crowd, OPEN(), AREA, f"select notices_area({NOON} + interval '1 day')", final=n)["n"]), 12)
        self.assertIsNone(run(SAKET, crowd, OPEN(), f"select notices_area({NOON} + interval '11 hours')", final=n)["n"])

    def test_we_fixed_it_is_written_by_a_person_and_sent_once(self):
        f = lambda who=ADM, t="We fixed the cold khichdi", b="You told us. It now comes in a hot bag.": ask(who, f"admin_fixed_v1('{O}', '{t}', '{b}')")
        r = run(cus, order(), f(), f())
        self.assertEqual([r["rs"][0], r["rs"][1]["error"]], [{"ok": True}, "already_done"], r)
        self.assertEqual(lines(r, kind="fixed"), [("We fixed the cold khichdi", "You told us. It now comes in a hot bag.", None)], r)
        self.assertEqual(run(cus, order(), f(COOK))["rs"][0]["error"], "not_allowed")
        self.assertEqual(run(cus, order(), f(t=""))["rs"][0]["error"], "invalid_request")
        self.assertEqual(run(order(), f())["rs"][0]["error"], "no_phone")

    def test_orders_cannot_come_in_sounds_until_it_is_seen_and_then_says_it_works(self):
        again = "update notices set next_at = now() where kind = 'orders_stopped' and next_at is not null"
        r = run(adm, STOP, "select notices_stopped()", "select notice_rounds()", TAKE, again, "select notices_stopped()", "select notice_rounds()", final="(select jsonb_agg(r order by i) from res) as rs, (select jsonb_agg(jsonb_build_object('t', words ->> 'title', 'b', words ->> 'body', 'why', why, 'round', round, 'level', level)) from notices) as n")
        self.assertEqual([(x["t"], x["level"], x["round"]) for x in r["n"]], [("Customers cannot order", "sound", 2)], r)
        self.assertRegex(r["n"][0]["b"], r"^Since \d{1,2}:\d\d [ap]m\. Tap for what to do\.$")
        seen = run(adm, STOP, "select notices_stopped()", "select notice_rounds()", TAKE, ask(ADM, "notice_seen_v1('orders_stopped')") , "select notices_stopped()", "select notice_rounds()", final="(select jsonb_agg(jsonb_build_object('round', round, 'closed', closed_at)) from notices) as n")
        self.assertEqual(seen["n"], [{"round": 1, "closed": None}], seen)
        r = run(adm, STOP, "select notices_stopped()", "select notice_rounds()", TAKE, WORK, "select notices_stopped()", "select notice_rounds()", TAKE)
        self.assertEqual([(x["kind"], x["t"], x["b"], x["level"]) for x in r["n"] if x["why"] is None], [("works_again", "Customers can order again", "It was stopped for 9 min.", "silent")], r)

    def test_the_reason_of_a_no_is_said_as_it_is_drawn(self):
        no = lambda why, *s: lines(run(cus, order(), *s, f"select cancel_order_core('{O}', 'kitchen', '{why}')", TICK), kind="no")[-1][:2]
        why = "Sorry, Rajma chawal is sold out today, so we cannot make this order."
        self.assertEqual(no(why), ("We could not take your order", "Sorry, Rajma chawal is sold out today. Nothing to pay."))
        self.assertEqual(no("Sorry, we have too many orders right now, so we cannot make this one.")[1], "Sorry, we have too many orders right now. Nothing to pay.")
        pay = [f"insert into payments (order_id, provider, provider_order_id, amount_paise) values ('{O}', 'fake', 'g1', 34500)", f"update orders set payment_method = 'online' where id = '{O}'", "select payment_paid_v2('fake', 'g1', 'p1')"]
        self.assertEqual(no(why, *pay)[1], "Your ₹345 comes back in 5 to 7 days. Rajma chawal is sold out today.")

    def test_the_rider_reads_when_his_customer_said_she_is_coming_and_nobody_else(self):
        come = f"insert into order_events (order_id, kitchen_id, session_id, event) select id, kitchen_id, session_id, 'order.coming' from orders where id = '{O}'"
        way = [rid, order(), go("accepted", "preparing", "ready+", "out_for_delivery")]
        read = lambda who, *s: run(way, *s, ask(who, f"rider_coming_at_v1('{O}')"))["rs"][0]
        self.assertIsNone(read(RIDER)); self.assertIsNotNone(read(RIDER, come)); self.assertIsNone(read(R2, come)); self.assertIsNone(read(CUST, come))

    def test_the_clock_does_the_new_steps_and_no_app_can_run_the_inside(self):
        r = run(final="(select jsonb_agg(part) from tick_steps()) as n, (select jsonb_agg(p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('notice_bad_meal', 'notices_area', 'notices_stopped', 'area_served', 'notices_on_words') and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))) as open, has_table_privilege('authenticated', 'area_opens', 'select') as t")
        self.assertLessEqual({"notices_area", "notices_stopped"}, set(r["n"])); self.assertIsNone(r["open"]); self.assertFalse(r["t"])


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Drawn(unittest.TestCase):
    def test_every_sentence_of_the_approved_alerts_is_the_one_the_server_sends(self):
        """The words of the drawings nt-005 to nt-024 (app/tests/e2e/locked/refs/nt.1.json), sentence by sentence, against the functions that speak. What a phone says by itself stands in PHONE."""
        import json, os, re
        d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../app/tests/e2e/locked/refs/nt.1.json")))
        says = run(final="(select string_agg(prosrc, ' ') from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'notice%' or proname in ('customer_coming_v1', 'on_it_v1', 'admin_money_back_v1', 'admin_fixed_v1', 'kitchen_no', 'dish_line'))) as n")["n"]
        want = ["is at your door", "Tap for delivery code.", "Call the rider", "I am coming", "is still waiting", "Please come to the door, or call.", "knows you are coming.", "We could not take your order", "Nothing to pay.", "Order something else",
                "We cancelled your order", "The kitchen did not answer.", "Tell me when it opens", "Your answer goes to the cook.", "Good", "Not good", "We are open", "You asked us to tell you.", "We deliver in ", " now", "New order", "See the order", "min late", "Packed? Tap Ready.",
                "Cancelled. Stop cooking", "New delivery · ", "1 packet is ready at the kitchen.", "Kitchen ka raasta", "Take the food back to the kitchen.", "Do not pick it up.", "Location band hai", "Location allow karein, tabhi customer ko aap dikhenge.", "Open settings", ": no answer",
                ", waiting since ", "I am on it", "Call the kitchen", "has answered", "Nothing to do.", "No rider for ", "has not answered. The food is ready.", ": paid or not?", "The customer says yes. We see no payment.", "not fresh", "Customers cannot order", ". Tap for what to do.",
                ": no ring", "No sign of its phone since ", "Customers can order again", "It was stopped for ", " lost yesterday", "Nobody answered in time. ", "Nothing needs you.", " orders last week", " asked for ", " is back", "Your money is back", " to your UPI."]
        drawn = re.sub(r"\s+", " ", " ".join(w["x"] for k in d if k.startswith(("nt-005", "nt-006", "nt-007", "nt-009", "nt-008", "nt-010", "nt-011-pop", "nt-013", "nt-016", "nt-019", "nt-02")) for w in (d[k]["text"] if isinstance(d[k].get("text"), list) else d[k]["words"])))
        self.assertEqual([w for w in want if w.strip() not in drawn], [], "not a sentence of the drawings")
        self.assertEqual([w for w in want if w not in says], [], "drawn, but the server says something else")


if __name__ == "__main__":
    unittest.main()
