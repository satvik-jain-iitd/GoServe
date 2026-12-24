# The end of an order in the customer's words, complaints, photos, choices (20261226100000_order_words.sql). Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_order_words.py
import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN
from test_order_facts import ADM, COOK, D, PLACE, raw, run
from test_order_tracking import CUST, O, RIDER, who

DONE = f"update orders set status = 'delivered', rider_id = '{RIDER}' where id = '{O}'"
END = ["alter table orders disable trigger user", PLACE, DONE]
STOP = ["alter table orders disable trigger user", PLACE, f"update orders set status = 'cancelled', cancelled_by = 'customer' where id = '{O}'"]
P = f"{O}/0a1b2c3d-0000-4000-8000-0123456789ab.jpg"
FILE = f"insert into storage.objects (bucket_id, name) values ('order-photos', '{P}')"
ask = lambda call: f"insert into res (r) select to_jsonb({call})"
stars = lambda f, n: ask(f"rate_my_order_v1('{O}', '{f}', {n})")
say = lambda about, **a: ask("order_say_v1('" + json.dumps({"order": O, "about": about, **a}).replace("'", "''") + "'::jsonb)")
SEE = ask(f"my_order_rating_v2('{O}')")


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Words(unittest.TestCase):
    def test_a_low_food_rating_with_a_reason_gets_one_number_and_everything_is_read_back(self):
        r = run(END, who(CUST), stars("food", 2), FILE, say("food", reasons=["cold", "other"], words=" hard ", dishes=[D], photos=[P]), say("food", reasons=["cold"], words="", dishes=[], photos=[P]), SEE)["rs"]
        self.assertTrue(r[1]["ok"], r)
        self.assertIsInstance(r[1]["complaint"], int, r)
        self.assertEqual((r[2]["complaint"], r[3]["complaint"]), (r[1]["complaint"],) * 2)
        self.assertEqual((r[3]["food"], r[3]["has_rider"], r[3]["back"], r[3]["said"]), (2, True, None, {"food": {"reasons": ["cold"], "words": None, "dishes": [], "photos": [P]}}), r)

    def test_food_and_rider_are_apart_and_good_stars_make_no_complaint(self):
        r = run(END, who(CUST), stars("food", 5), stars("rider", 1), say("food", reasons=["taste"]), say("rider", reasons=["late", "rude"]), SEE, "reset role", "insert into res (r) select to_jsonb(count(*)) from complaints")["rs"]
        self.assertEqual((r[2], r[3]), ({"ok": True, "complaint": None},) * 2, r)
        self.assertEqual((sorted(r[4]["said"]), r[4]["said"]["rider"]["reasons"], r[5]), (["food", "rider"], ["late", "rude"], 0), r)

    def test_what_does_not_belong_is_refused(self):
        r = run(END, who(CUST), say("food", reasons=["cold"]), stars("food", 2), say("food", reasons=["on_time"]), say("food", dishes=["0a1b2c3d-0000-4000-8000-0123456789ab"]), say("food", photos=[P]), say("food", words="x" * 501), say("cancel", reasons=["mistake"]),
                say("menu"), ask("order_say_v1('{\"order\": \"x\"}'::jsonb)"), "reset role", who(RIDER), say("food"), SEE)["rs"]
        self.assertEqual([x.get("error") for x in (r[0], *r[2:10])], ["no_stars"] + ["invalid_request"] * 4 + ["not_cancelled", "invalid_request", "invalid_request", "order_not_found"], r)
        self.assertIsNone(r[10])   # another person reads nothing at all

    def test_why_he_cancelled_is_one_answer_that_can_change(self):
        r = run(STOP, who(CUST), say("cancel", reasons=["mistake"]), say("cancel", reasons=["too_long"]), say("cancel", reasons=[]), SEE)["rs"]
        self.assertEqual((r[0]["ok"], r[1]["ok"], r[2]["error"], r[3]["said"]["cancel"]["reasons"]), (True, True, "one_reason", ["too_long"]), r)

    def test_a_photo_is_seen_by_its_customer_and_the_admin_only(self):
        n = "insert into res (r) select to_jsonb(count(*)) from storage.objects where bucket_id = 'order-photos'"
        self.assertEqual(run(END, who(CUST), FILE, "reset role", *[[*who(u), n, "reset role"] for u in (CUST, ADM, COOK, RIDER)])["rs"], [1, 1, 0, 0])
        self.assertIn("row-level security", str(raw(END, who(RIDER), FILE)))
        for t in ("order_words", "complaints", "consent_lines", "photo_leavings"):
            self.assertIn("permission denied", str(raw(who(CUST), f"select * from {t}")), t)

    def test_the_account_takes_words_and_photos_along_and_the_stars_stay(self):
        r = run(END, who(CUST), stars("food", 1), FILE, say("food", reasons=["cold"], words="mine", photos=[P]), "reset role", f"select account_forget('{CUST}')",
                final="(select count(*) from order_words) as w, (select jsonb_agg(name) from photo_leavings) as p, (select food_score from order_ratings) as s, (select count(*) from complaints) as c, money_tend_v1() as t")
        self.assertEqual((r["w"], r["p"], r["s"], r["c"], r["t"]), (0, [P], 1, 1, True), r)

    def test_a_photo_he_takes_back_is_put_on_the_list(self):
        r = run(END, who(CUST), stars("food", 1), FILE, say("food", photos=[P]), say("food", photos=[]), final="(select jsonb_agg(name) from photo_leavings) as p")
        self.assertEqual(r["p"], [P])

    def test_choices_are_on_until_he_says_no_and_the_last_word_counts(self):
        r = run(who(CUST), ask("my_choices_v1()"), ask("consent_set_v1('P4', false, 'n1')"), ask("my_choices_v1()"), ask("consent_set_v1('P6', false, 'n1')"), ask("consent_set_v1('P4', true, 'n1')"), ask("my_choices_v1()"), ask("consent_set_v1('P9', true, 'n1')"))["rs"]
        self.assertEqual((r[0], r[2], r[5], r[6]["error"]), ({"learn": True, "stars": True}, {"learn": False, "stars": True}, {"learn": True, "stars": False}, "bad_purpose"), r)

    def test_history_reads_the_stars_of_his_own_orders(self):
        r = run(END, who(CUST), stars("food", 4), ask("my_ratings_v1()"), "reset role", who(COOK), ask("my_ratings_v1()"))["rs"]
        self.assertEqual((r[1], r[2]), ({O: {"food": 4, "rider": None, "has_rider": True}}, {}), r)


if __name__ == "__main__":
    unittest.main()
