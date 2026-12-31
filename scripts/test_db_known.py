# Story #1863: the DB job's gate. Known failures are listed with an issue; a new failure fails, and a listed test that now passes fails too (the list only shrinks).
# Run: python3 -m unittest scripts/test_db_known.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import db_known

LOG = """test_a (test_x.X.test_a) ... ok
test_b (test_x.X.test_b) ... FAIL
test_c (test_x.X.test_c) ... ERROR
test_d (test_x.X.test_d) ... skipped 'no cron'

======================================================================
FAIL: test_b (test_x.X.test_b)
----------------------------------------------------------------------
AssertionError: 1 != 2

======================================================================
ERROR: test_c (test_x.X.test_c)
----------------------------------------------------------------------
KeyError: 'x'

----------------------------------------------------------------------
Ran 4 tests in 0.1s

FAILED (failures=1, errors=1, skipped=1)
"""
# Story 2052: a test that prints while it runs. unittest writes its result at the end of what the test printed, on a later line (CI run 53035683722).
LOUD = """test_a (test_x.X.test_a) ... ok
test_e (test_x.X.test_e) ... /x/check.py:22: ResourceWarning: unclosed file <_io.TextIOWrapper name='a.ts'>
  s = open(f).read()
ResourceWarning: Enable tracemalloc to get the object allocation traceback
FAIL

======================================================================
FAIL: test_e (test_x.X.test_e)
----------------------------------------------------------------------
AssertionError: Lists differ

----------------------------------------------------------------------
Ran 2 tests in 0.1s

FAILED (failures=1)
"""
GOOD = "test_a (test_x.X.test_a) ... ok\ntest_d (test_x.X.test_d) ... skipped 'no cron'\n\n----------------------------------------------------------------------\nRan 2 tests in 0.1s\n\nOK (skipped=1)\n"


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

    def test_a_failure_whose_result_stands_on_a_later_line_is_named(self):
        self.assertEqual(db_known.check(LOUD, {}, floor=2), ["new failure: test_x.X.test_e"])
        self.assertEqual(db_known.check(LOUD, db_known.parse_list("test_x.X.test_e | #1 | needs-fixture\n"), floor=2), [])

    def test_a_failure_said_twice_is_one_failure(self):   # LOG says each on its own line and again in the summary
        self.assertEqual(db_known.check(LOG, {}, floor=4), ["new failure: test_x.X.test_b", "new failure: test_x.X.test_c"])

    def test_a_good_run_is_fine(self):
        self.assertEqual(db_known.check(GOOD, {}, floor=2), [])

    def test_the_runner_s_own_count_must_agree_with_the_failures_named(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | stale\n")
        more = LOG.replace("failures=1, errors=1", "failures=2, errors=1")
        self.assertEqual(db_known.check(more, known, floor=4), ["the runner says 2 failures and 1 errors, the log names 1 and 1: a failure is hidden"])
        hidden = LOG.replace("======================================================================\nERROR: test_c (test_x.X.test_c)", "").replace("test_c (test_x.X.test_c) ... ERROR", "test_c (test_x.X.test_c) ... ")
        self.assertEqual(db_known.check(hidden, db_known.parse_list("test_x.X.test_b | #1 | stale\n"), floor=4), ["the runner says 1 failures and 1 errors, the log names 1 and 0: a failure is hidden"])
        self.assertEqual(db_known.check(GOOD.replace("OK (skipped=1)", "FAILED (failures=1)"), {}, floor=2), ["the runner says 1 failures and 0 errors, the log names 0 and 0: a failure is hidden"])
        self.assertEqual(db_known.check(LOUD.replace("FAILED (failures=1)", "OK"), db_known.parse_list("test_x.X.test_e | #1 | stale\n"), floor=2), ["the runner says 0 failures and 0 errors, the log names 1 and 0: a failure is hidden"])

    def test_a_log_that_is_cut_off_or_cannot_be_read_fails(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | stale\n")
        self.assertEqual(db_known.check(LOG.split("FAILED (")[0], known, floor=4), ["no last line 'OK' or 'FAILED (...)': the log is cut off"])
        self.assertEqual(db_known.check(LOG.replace("FAILED (failures=1, errors=1, skipped=1)", "FAILED (many)"), known, floor=4), ["cannot read the last line: FAILED (many)"])
        self.assertEqual(db_known.check(LOG.replace("FAIL: test_b (test_x.X.test_b)", "FAIL: test_b"), known, floor=4), ["cannot read this failure line: FAIL: test_b"])
        self.assertEqual(db_known.check(LOG + "\nRan 9 tests in 0.1s\n\nOK\n", known, floor=4), ["2 'Ran N tests' lines: one run is read, not two"])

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
