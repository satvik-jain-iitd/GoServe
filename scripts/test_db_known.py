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
        self.assertEqual(db_known.check(hidden, db_known.parse_list("test_x.X.test_b | #1 | stale\n"), floor=4), ["no result can be read for: test_x.X.test_c", "the runner says 1 failures and 1 errors, the log names 1 and 0: a failure is hidden"])
        self.assertEqual(db_known.check(GOOD.replace("OK (skipped=1)", "FAILED (failures=1, skipped=1)"), {}, floor=2), ["the runner says 1 failures and 0 errors, the log names 0 and 0: a failure is hidden"])
        self.assertEqual(db_known.check(LOUD.replace("FAILED (failures=1)", "OK"), db_known.parse_list("test_x.X.test_e | #1 | stale\n"), floor=2), ["the runner says 0 failures and 0 errors, the log names 1 and 0: a failure is hidden"])

    def test_a_log_that_is_cut_off_or_cannot_be_read_fails(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | stale\n")
        self.assertEqual(db_known.check(LOG.split("FAILED (")[0], known, floor=4), ["no last line 'OK' or 'FAILED (...)': the log is cut off"])
        self.assertEqual(db_known.check(LOG.replace("FAILED (failures=1, errors=1, skipped=1)", "FAILED (many)"), known, floor=4), ["cannot read the last line: FAILED (many)"])
        self.assertEqual(db_known.check(LOG.replace("FAIL: test_b (test_x.X.test_b)", "FAIL: test_b"), known, floor=4), ["cannot read this failure line: FAIL: test_b"])
        self.assertEqual(db_known.check(LOG + "\nRan 9 tests in 0.1s\n\nOK\n", known, floor=4), ["2 'Ran N tests' lines: one run is read, not two"])

    # GS-WEB-043: what the first correction still let through
    RULE = "-" * 70

    def run_of(self, results, last, ran=None):
        return "\n".join(results) + f"\n\n{self.RULE}\nRan {len(results) if ran is None else ran} tests in 0.1s\n\n{last}\n"

    def test_a_test_that_passes_against_expectation_fails_the_gate(self):
        log = self.run_of(["test_a (test_x.X.test_a) ... ok", "test_u (test_x.X.test_u) ... unexpected success"], "FAILED (unexpected successes=1)")
        self.assertEqual(db_known.check(log, {}, floor=2), ["unexpected success: test_x.X.test_u"])
        self.assertEqual(db_known.check(log, db_known.parse_list("test_x.X.test_u | #1 | stale\n"), floor=2), ["unexpected success: test_x.X.test_u", "passes now, remove its line: test_x.X.test_u"])
        self.assertEqual(db_known.check(log.replace("FAILED (unexpected successes=1)", "OK"), {}, floor=2), ["the runner says 0 unexpected successes, the log has 1", "unexpected success: test_x.X.test_u"])

    def test_an_expected_failure_is_fine_when_the_runner_counts_it(self):
        two = ["test_a (test_x.X.test_a) ... ok", "test_f (test_x.X.test_f) ... expected failure"]
        self.assertEqual(db_known.check(self.run_of(two, "OK (expected failures=1)"), {}, floor=2), [])
        self.assertEqual(db_known.check(self.run_of(two, "OK"), {}, floor=2), ["the runner says 0 expected failures, the log has 1"])

    def test_a_last_line_that_says_nothing_true_fails(self):
        one = ["test_a (test_x.X.test_a) ... ok", "test_d (test_x.X.test_d) ... skipped 'no cron'"]
        for last in ("FAILED (skipped=1)", "OK (nonsense)", "OK (failures=1)", "FAILED", "FAILED (failures=0)", "OK (skipped=1, skipped=1)", "OK (skipped=one)", "FAILED (failures=1, bugs=2)", "OK (skipped=1) and more"):
            self.assertEqual(db_known.check(self.run_of(one, last), {}, floor=2), [f"cannot read the last line: {last}"], last)
        self.assertEqual(db_known.check(self.run_of(one, "OK"), {}, floor=2), ["the runner says 0 skipped, the log has 1"])
        self.assertEqual(db_known.check(self.run_of(one, "OK (skipped=2)"), {}, floor=2), ["the runner says 2 skipped, the log has 1"])

    def test_words_the_tests_print_after_the_last_line_are_not_the_last_line(self):   # CI, 1 Jan 2027: the pipe gives the tests' own prints after the runner's last line
        one = ["test_a (test_x.X.test_a) ... ok", "test_d (test_x.X.test_d) ... skipped 'no cron'"]
        self.assertEqual(db_known.check(self.run_of(one, "OK (skipped=1)\nChecks passed: {'dishes': 10}\nDry run. Nothing written."), {}, floor=2), [])
        self.assertEqual(db_known.check(self.run_of(one, "OK (nonsense)\nOK (skipped=1)"), {}, floor=2), ["cannot read the last line: OK (nonsense)"])

    def test_every_test_the_runner_ran_must_have_its_result_in_the_log(self):
        self.assertEqual(db_known.check(self.run_of(["test_a (test_x.X.test_a) ... ok"], "OK", ran=1000), {}, floor=1000), ["the runner ran 1000 tests, the log has 1 results: the log is not whole"])
        self.assertEqual(db_known.check(self.run_of(["test_a (test_x.X.test_a) ... ok", "test_b (test_x.X.test_b) ... ok"], "OK", ran=1), {}, floor=1), ["the runner ran 1 tests, the log has 2 results: the log is not whole"])
        self.assertEqual(db_known.check(self.run_of(["test_a (test_x.X.test_a) ... ok", "test_a (test_x.X.test_a) ... ok"], "OK"), {}, floor=2), ["named twice in the results: test_x.X.test_a"])
        for odd in ("test_w (test_x.X.test_w) ... passed", "test_w (test_x.X.test_w) ... ", "test_w (test_x.X.test_w) ... ok?", "test_w (test_x.X.test_w) ... FAILED", "test_w (test_x.X.test_w)"):
            self.assertEqual(db_known.check(self.run_of(["test_a (test_x.X.test_a) ... ok", odd], "OK"), {}, floor=2), ["no result can be read for: test_x.X.test_w"], odd)

    def test_a_name_and_its_result_may_stand_on_two_lines(self):   # a test with a first line of words: unittest prints the name, then those words and the result
        log = self.run_of(["test_a (test_x.X.test_a)\nThe words of the drawings ... ok", "test_n (test_x.X.test_n)\nIt fails loudly ... /x/y.py:3: ResourceWarning: unclosed file\n  open(f)\nok"], "OK")
        self.assertEqual(db_known.check(log, {}, floor=2), [])

    def test_the_summaries_and_the_results_must_tell_one_story(self):
        known = db_known.parse_list("test_x.X.test_b | #1 | stale\ntest_x.X.test_c | #2 | stale\n")
        twice = LOG.replace("AssertionError: 1 != 2\n", "AssertionError: 1 != 2\n\n======================================================================\nFAIL: test_b (test_x.X.test_b)\n----------------------------------------------------------------------\nAssertionError: 1 != 2\n").replace("failures=1, errors=1", "failures=2, errors=1")
        self.assertEqual(db_known.check(twice, known, floor=4), ["named twice in the failure summaries: test_x.X.test_b"])
        parts = twice.replace("FAIL: test_b (test_x.X.test_b)\n", "FAIL: test_b (test_x.X.test_b) (i=1)\n", 1).replace("FAIL: test_b (test_x.X.test_b)\n-", "FAIL: test_b (test_x.X.test_b) (i=2)\n-")
        parts = parts.replace("test_b (test_x.X.test_b) ... FAIL", "test_b (test_x.X.test_b) ... \n  test_b (test_x.X.test_b) (i=1) ... FAIL\n  test_b (test_x.X.test_b) (i=2) ... FAIL")
        self.assertEqual(db_known.check(parts, known, floor=4), [])   # two parts of one test fail (Python 3.12 prints them so): two summaries, one test
        self.assertEqual(db_known.check(LOG.replace("test_a (test_x.X.test_a) ... ok", "test_a (test_x.X.test_a) ... FAIL"), known, floor=4), ["failed, with no failure summary: test_x.X.test_a", "new failure: test_x.X.test_a"])
        self.assertEqual(db_known.check(LOG.replace("test_b (test_x.X.test_b) ... FAIL", "test_b (test_x.X.test_b) ... ok"), known, floor=4), ["the summary says FAIL, the result says ok: test_x.X.test_b"])
        self.assertEqual(db_known.check(LOG.replace("ERROR: test_c (test_x.X.test_c)", "ERROR: setUpClass (test_x.Y)").replace("test_c (test_x.X.test_c) ... ERROR", "setUpClass (test_x.Y) ... ERROR\ntest_c (test_x.X.test_c) ... ok"), db_known.parse_list("test_x.X.test_b | #1 | stale\n"), floor=4), ["new failure: test_x.Y"])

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
