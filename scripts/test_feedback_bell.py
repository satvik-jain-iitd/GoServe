# Story #2005 (epic #2002): a new Help us improve note rings Telegram. n8n (GS MAIN 35) takes the customer notes not yet told,
# sends each, and marks only the sent ones as told. The migration marks every note that is already there as told, so the
# first tick does not ring for old feedback. Staff reports never ring.
# Every check ends in ROLLBACK (dev stays clean). The migration runs inside each check (written to run twice).
# Run: set -a; . ~/Desktop/Secrets/02_databases.env; set +a; python3 -m unittest scripts/test_feedback_bell.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql

HERE = os.path.dirname(os.path.abspath(__file__))
MIG = open(os.path.join(HERE, "..", "supabase", "migrations", "20261210120000_feedback_bell.sql")).read() if os.path.exists(
    os.path.join(HERE, "..", "supabase", "migrations", "20261210120000_feedback_bell.sql")) else "select 1"


def note(text, role="customer", ago="0 minutes"):
    doing = "other" if role == "customer" else "cooking"
    return (f"insert into feedback (session_id, role, screen, doing, text, context, created_at) "
            f"values ('s-test', '{role}', 'you', '{doing}', '{text}', '{{\"build\": \"b-1\"}}'::jsonb, now() - interval '{ago}')")


def run(before, after, final):
    r = sql("begin; " + "; ".join(list(before) + [MIG] + list(after) + [final]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class FeedbackBell(unittest.TestCase):
    def test_the_migration_marks_every_old_note_as_told(self):
        r = run([note("old one", ago="3 days"), note("old staff", role="kitchen")], [],
                "select count(*) filter (where told_at is null) as untold, count(*) as total from feedback")
        self.assertEqual(r["untold"], 0, r)

    def test_take_gives_untold_customer_notes_oldest_first_with_the_build_and_no_staff_report(self):
        r = run([], [note("second", ago="1 minute"), note("first", ago="2 minutes"), note("a kitchen report", role="kitchen")],
                "select feedback_bell_take(20) as t")
        rows = r["t"]["rows"]
        self.assertEqual([x["text"] for x in rows], ["first", "second"], r)
        self.assertEqual(rows[0]["build"], "b-1", r)
        self.assertEqual(sorted(rows[0].keys()), ["build", "doing", "id", "order_id", "role", "screen", "text"], r)   # no session, no phone

    def test_take_is_capped(self):
        r = run([], [note(f"n{i}", ago=f"{i} minutes") for i in range(5)], "select jsonb_array_length(feedback_bell_take(3)->'rows') as n")
        self.assertEqual(r["n"], 3, r)

    def test_told_marks_only_the_ids_given_and_a_second_take_skips_them(self):
        r = run([], [note("a", ago="2 minutes"), note("b", ago="1 minute"),
                     "create temp table t1 as select feedback_bell_take(20) as t",
                     "create temp table m as select feedback_bell_told(array[(select (t->'rows'->0->>'id')::uuid from t1)]) as m"],
                "select (select m from m) as marked, feedback_bell_take(20) as again")
        self.assertEqual(r["marked"]["marked"], 1, r)
        self.assertEqual([x["text"] for x in r["again"]["rows"]], ["b"], r)

    def test_told_twice_marks_nothing_new(self):
        r = run([], [note("a"), "create temp table t1 as select feedback_bell_take(20) as t",
                     "create temp table m1 as select feedback_bell_told(array[(select (t->'rows'->0->>'id')::uuid from t1)]) as m"],
                "select feedback_bell_told(array[(select (t->'rows'->0->>'id')::uuid from t1)]) as m")
        self.assertEqual(r["m"]["marked"], 0, r)

    def test_only_the_service_role_may_call_them(self):
        r = run([], [], "select has_function_privilege('anon', 'feedback_bell_take(integer)', 'execute') as anon_take, "
                        "has_function_privilege('authenticated', 'feedback_bell_told(uuid[])', 'execute') as user_told, "
                        "has_function_privilege('service_role', 'feedback_bell_take(integer)', 'execute') as svc")
        self.assertEqual((r["anon_take"], r["user_told"], r["svc"]), (False, False, True), r)


if __name__ == "__main__":
    unittest.main()
