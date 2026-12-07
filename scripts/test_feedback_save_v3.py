# Story #2004 (epic #2002): feedback_save_v3. A customer's note is at most 500 letters, a staff note stays at 2000. A note carries its own id
# (note_id) from the phone; the same id sent again by the same person returns the first row's id and saves nothing new. v2 is unchanged.
# Every check ends in ROLLBACK (dev stays clean). The migration runs inside each check (written to run twice).
# Run: set -a; . ~/Desktop/Secrets/02_databases.env; set +a; python3 -m unittest scripts/test_feedback_save_v3.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql
from test_feedback_save import A, B, K, SETUP, as_user

HERE = os.path.dirname(os.path.abspath(__file__))
MIGS = [os.path.join(HERE, "..", "supabase", "migrations", f) for f in ("20261121100000_feedback_save.sql", "20261207140000_feedback_save_v3.sql")]
PRE = [open(m).read() for m in MIGS if os.path.exists(m)]
N1, N2 = "11111111-2222-4333-8444-555555555551", "11111111-2222-4333-8444-555555555552"
RES = ["create temp table res (i serial, r jsonb)", "grant all on res to public", "grant all on res_i_seq to public"]


def v3(uid, role="customer", text="'made up words'", note="null"):
    n = "null" if note == "null" else f"'{note}'"
    return as_user(uid, f"insert into res (r) select feedback_save_v3('{role}', 'you', null, 'other', {text}, '{{}}'::jsonb, {n})")


def run(*stmts, final="select jsonb_agg(r order by i) as rs from res"):
    r = sql("begin; " + "; ".join(PRE + SETUP + RES + list(stmts) + [final]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class FeedbackSaveV3(unittest.TestCase):
    def test_a_customer_note_is_at_most_500_letters(self):
        r = run(v3(A, text="repeat('x', 500)"), v3(A, text="repeat('x', 501)"))
        self.assertEqual((r["rs"][0]["ok"], r["rs"][1]["error"]), (True, "text_too_long"), r)
        self.assertIn("500", r["rs"][1]["message"], r)

    def test_a_staff_note_stays_at_2000(self):
        r = run(v3(K, role="kitchen", text="repeat('x', 2000)"), v3(K, role="kitchen", text="repeat('x', 2001)"))
        self.assertEqual((r["rs"][0]["ok"], r["rs"][1]["error"]), (True, "text_too_long"), r)

    def test_the_same_note_sent_twice_saves_one_row_and_returns_the_first_id(self):
        r = run(v3(A, note=N1), v3(A, note=N1),
                final=f"select jsonb_agg(r order by i) as rs, (select count(*) from feedback where session_id = '{A}') as n from res")
        self.assertEqual((r["rs"][0]["ok"], r["rs"][1]["ok"], r["n"]), (True, True, 1), r)
        self.assertEqual(r["rs"][0]["id"], r["rs"][1]["id"], r)

    def test_two_people_with_the_same_note_id_each_get_their_own_row(self):
        r = run(v3(A, note=N2), v3(B, note=N2),
                final=f"select jsonb_agg(r order by i) as rs, (select count(*) from feedback where note_id = '{N2}') as n from res")
        self.assertEqual([x["ok"] for x in r["rs"]] + [r["n"]], [True, True, 2], r)
        self.assertNotEqual(r["rs"][0]["id"], r["rs"][1]["id"], r)

    def test_a_note_with_no_note_id_still_saves(self):
        r = run(v3(A), v3(A), final=f"select jsonb_agg(r order by i) as rs, (select count(*) from feedback where session_id = '{A}') as n from res")
        self.assertEqual([x["ok"] for x in r["rs"]] + [r["n"]], [True, True, 2], r)

    def test_a_repeat_does_not_count_against_the_hourly_limit(self):
        stmts = [v3(A, note=N1) for _ in range(12)]
        r = run(*stmts)
        self.assertTrue(all(x["ok"] for x in r["rs"]), r)

    def test_v2_is_unchanged(self):
        r = run(as_user(A, "insert into res (r) select feedback_save_v2('customer', 'you', null, 'other', repeat('x', 2000), '{}'::jsonb)"))
        self.assertTrue(r["rs"][0]["ok"], r)

    def test_anon_cannot_call_v3(self):
        r = sql("begin; " + "; ".join(PRE + SETUP + ["set local role anon", "select feedback_save_v3('customer', 'you', null, 'other', 'x', '{}'::jsonb, null)"]) + "; rollback;")
        self.assertIn("permission denied", str(r))


if __name__ == "__main__":
    unittest.main()
