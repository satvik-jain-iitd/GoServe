# Story #1679 (epic #2002): a Food score and a Rider score for a delivered order, saved one at a time by its own customer, changeable any time,
# every change logged. Scenario names follow the story's AC lines. Every check ends in ROLLBACK (dev stays clean).
# The migration is run inside each check's transaction (it is written to run twice), so the tests also pass before it is applied on dev.
# Needs SUPABASE_ACCESS_TOKEN (vault 02_databases.env); skipped without it.
# Run: set -a; . ~/Desktop/Secrets/02_databases.env; set +a; python3 -m unittest scripts/test_rating_change.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_payments import O, CUST, OTHER, K, SETUP, q, run, who
from test_ratings import RIDER, DELIVERED, walk

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = os.path.join(HERE, "..", "supabase", "migrations", "20261207120000_order_rating_change.sql")
MIG2 = os.path.join(HERE, "..", "supabase", "migrations", "20261207130000_rate_my_order.sql")
PRE = [open(m).read() for m in (MIG, MIG2) if os.path.exists(m)]
STORED = (f"(select row_to_json(r) from (select food_score, rider_score, kitchen_id, rider_id from order_ratings where order_id = '{O}') r) as stored, "
          f"(select coalesce(jsonb_agg(jsonb_build_array(field, old_score, new_score, by_session) order by id), '[]') from order_rating_changes where order_id = '{O}') as log")


def save(field, score, session=CUST, order=O):
    return q(f"rate_order_v3('{order}', '{session}', '{field}', {score})")


def go(*steps, final=STORED):
    return run(PRE, *steps, final=final)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class RatingChange(unittest.TestCase):
    def test_food_alone_saves_with_the_kitchen_and_the_rider_of_the_order(self):   # AC-1, AC-4
        r = go(DELIVERED, save("food", 4))
        self.assertEqual(r["rs"][0], {"ok": True}, r)
        self.assertEqual(r["stored"], {"food_score": 4, "rider_score": None, "kitchen_id": K, "rider_id": RIDER}, r)
        self.assertEqual(r["log"], [["food", None, 4, CUST]], r)

    def test_rider_alone_saves(self):   # AC-1: each score is saved on its own tap
        r = go(DELIVERED, save("rider", 5))
        self.assertEqual((r["rs"][0], r["stored"]["food_score"], r["stored"]["rider_score"]), ({"ok": True}, None, 5), r)

    def test_a_second_save_replaces_the_value_and_logs_old_and_new(self):   # AC-2
        r = go(DELIVERED, save("food", 3), save("food", 5), save("rider", 2))
        self.assertEqual([x["ok"] for x in r["rs"]], [True, True, True], r)
        self.assertEqual((r["stored"]["food_score"], r["stored"]["rider_score"]), (5, 2), r)
        self.assertEqual(r["log"], [["food", None, 3, CUST], ["food", 3, 5, CUST], ["rider", None, 2, CUST]], r)

    def test_the_same_value_again_adds_no_log_row(self):
        r = go(DELIVERED, save("food", 4), save("food", 4))
        self.assertEqual((r["rs"][1], len(r["log"])), ({"ok": True}, 1), r)

    def test_another_signed_in_customer_is_refused(self):   # AC-1: the session is the caller's verified sign-in, read by the orders function
        r = go(DELIVERED, save("food", 5, session=OTHER), save("food", 5, order="00000000-0000-0000-0000-00000000dead"))
        self.assertEqual([x["error"] for x in r["rs"]], ["order_not_found", "order_not_found"], r)
        self.assertEqual((r["stored"], r["log"]), (None, []), r)

    def test_a_live_order_is_refused(self):   # AC-3
        r = go(save("food", 5))
        self.assertEqual((r["rs"][0]["error"], r["stored"]), ("not_delivered", None), r)

    def test_a_cancelled_order_is_refused(self):   # AC-3
        r = go(f"update orders set status = 'cancelled' where id = '{O}'", save("food", 5))
        self.assertEqual((r["rs"][0]["error"], r["stored"]), ("not_delivered", None), r)

    def test_rider_score_on_an_order_with_no_rider_is_refused(self):
        r = go(walk(f"update orders set rider_id = null where id = '{O}'"), f"update orders set rider_id = null where id = '{O}'", save("rider", 5), save("food", 5))   # dispatch may give a rider on the way
        self.assertEqual((r["rs"][0]["error"], r["rs"][1]), ("no_rider", {"ok": True}), r)

    def test_a_score_is_one_to_five_and_the_field_is_food_or_rider(self):   # no score is cleared to empty in this round
        r = go(DELIVERED, save("food", 0), save("food", 6), save("food", "null"), save("delivery", 3))
        self.assertEqual([x["error"] for x in r["rs"]], ["invalid_score"] * 3 + ["invalid_field"], r)
        self.assertEqual(r["stored"], None, r)

    def test_v3_never_writes_the_old_comment(self):
        r = go(DELIVERED, f"insert into order_ratings (order_id, food_score, comment) values ('{O}', 2, 'old note')", save("food", 5),
               final=f"(select comment from order_ratings where order_id = '{O}') as comment")
        self.assertEqual((r["rs"][0], r["comment"]), ({"ok": True}, "old note"), r)

    def test_rows_that_existed_get_their_kitchen_and_rider(self):   # backfill in the same migration
        r = run(DELIVERED, f"insert into order_ratings (order_id, food_score) values ('{O}', 3)", PRE,
                final=f"(select row_to_json(r) from (select kitchen_id, rider_id from order_ratings where order_id = '{O}') r) as stored")
        self.assertEqual(r["stored"], {"kitchen_id": K, "rider_id": RIDER}, r)

    def test_deleting_the_order_removes_its_log(self):   # account delete removes orders; the purge keeps the order, its stars and its log
        r = go(final="(select confdeltype from pg_constraint where conrelid = 'order_rating_changes'::regclass and contype = 'f') as d")
        self.assertEqual(r["d"], "c", r)

    def test_nobody_reads_the_log_by_hand_and_only_the_service_role_saves(self):
        for role in ("anon", "authenticated"):
            for stmt in ("select count(*) from order_rating_changes", f"select rate_order_v3('{O}', '{CUST}', 'food', 5)"):
                r = sql("begin; " + "; ".join(PRE + SETUP + [f"set local role {role}", stmt]) + "; rollback;")
                self.assertIn("permission denied", str(r), (role, stmt))



def mine(uid, field, score):   # story #1680: the app saves as the signed-in user; the database reads who from the token
    return who(uid) + [q(f"rate_my_order_v1('{O}', '{field}', {score})"), "reset role"]


def read(uid):
    return who(uid) + [q(f"my_order_rating_v1('{O}')"), "reset role"]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class RateMine(unittest.TestCase):
    def test_the_signed_in_customer_saves_a_star_and_reads_it_back(self):
        r = go(DELIVERED, mine(CUST, "food", 4), mine(CUST, "rider", 5), read(CUST))
        self.assertEqual(r["rs"][:2], [{"ok": True}, {"ok": True}], r)
        self.assertEqual(r["rs"][2], {"food": 4, "rider": 5, "has_rider": True}, r)
        self.assertEqual(r["log"][0][3], CUST, r)

    def test_nothing_saved_reads_empty_scores(self):
        r = go(DELIVERED, read(CUST))
        self.assertEqual(r["rs"][0], {"food": None, "rider": None, "has_rider": True}, r)

    def test_another_signed_in_customer_can_neither_save_nor_read(self):
        r = go(DELIVERED, mine(CUST, "food", 4), mine(OTHER, "food", 1), read(OTHER))
        self.assertEqual((r["rs"][1]["error"], r["rs"][2]), ("order_not_found", None), r)
        self.assertEqual(r["stored"]["food_score"], 4, r)

    def test_anon_without_a_token_cannot_call_either(self):
        for stmt in (f"select rate_my_order_v1('{O}', 'food', 5)", f"select my_order_rating_v1('{O}')"):
            r = sql("begin; " + "; ".join(PRE + SETUP + ["set local role anon", stmt]) + "; rollback;")
            self.assertIn("permission denied", str(r), stmt)


if __name__ == "__main__":
    unittest.main()
