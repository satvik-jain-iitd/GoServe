# Story #1863: the DB job's gate. Known failures are listed with an issue; a new failure fails, and a listed test that now passes fails too (the list only shrinks).
# Run: python3 -m unittest scripts/test_db_known.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import db_known

LOG = """test_a (test_x.X.test_a) ... ok
test_b (test_x.X.test_b) ... FAIL
test_c (test_x.X.test_c) ... ERROR
test_d (test_x.X.test_d) ... skipped 'no cron'

Ran 4 tests in 0.1s
"""


class DbKnown(unittest.TestCase):
    def test_a_listed_failure_is_fine(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | suspected-bug\n")
        self.assertEqual(db_known.check(LOG, known, floor=4), [])

    def test_a_new_failure_is_named(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\n")
        self.assertEqual(db_known.check(LOG, known, floor=4), ["new failure: test_x.X.test_c"])

    def test_a_listed_test_that_now_passes_must_leave_the_list(self):
        known = db_known.parse_list("test_x.X.test_a | #1 | stale\ntest_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | stale\n")
        self.assertEqual(db_known.check(LOG, known, floor=4), ["passes now, remove its line: test_x.X.test_a"])

    def test_a_run_that_ran_nothing_or_too_little_fails(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | stale\n")
        self.assertEqual(db_known.check("ImportError: no psycopg\n", known, floor=4), ["no 'Ran N tests' line: the tests did not run"])
        self.assertEqual(db_known.check(LOG, known, floor=1000), ["only 4 tests ran, the floor is 1000"])

    def test_a_listed_test_that_is_missing_or_skipped_must_leave_the_list(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | stale\ntest_x.X.test_d | #3 | stale\ntest_x.X.gone | #4 | stale\n")
        self.assertEqual(db_known.check(LOG, known, floor=4), ["did not run (renamed or deleted), remove its line: test_x.X.gone", "skipped, remove its line: test_x.X.test_d"])

    def test_every_line_needs_an_issue_and_a_known_kind(self):
        for bad in ("test_x.X.test_b | | stale", "test_x.X.test_b | #1 | flaky", "test_x.X.test_b"):
            with self.assertRaises(ValueError, msg=bad):
                db_known.parse_list(bad + "\n")

    def test_comments_and_blank_lines_are_ignored(self):
        self.assertEqual(db_known.parse_list("# head\n\ntest_x.X.test_b | #1 | needs-fixture\n"), {"test_x.X.test_b": ("#1", "needs-fixture")})

    def test_the_real_list_parses(self):
        db_known.parse_list(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "db_known_failures.txt")).read())


if __name__ == "__main__":
    unittest.main()
