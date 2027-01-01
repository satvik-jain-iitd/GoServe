"""The owner's report must never say Yes for something that was not checked. Run: python3 -m unittest scripts/test_suite_report.py"""
import json, os, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import suite_report as R

FLOOR = {"App logic": 2, "Database rules": 2, "Four apps at once": 1, "The locked design": 1}
t = lambda part, file, name, how="passed": {"part": part, "file": file, "name": name, "how": how, "why": ""}
GOOD = [t("App logic", "src/lib/orders.test.ts", "a"), t("App logic", "src/lib/bill.test.ts", "b"), t("Database rules", "test_cash_book", "c"), t("Database rules", "test_safe_doors", "d"), t("Database rules", "test_rider", "r"),
        t("Database rules", "test_kitchen", "k"), t("Database rules", "test_order_ends", "e"), t("Four apps at once", "one-order.spec.ts", "one order"), t("The locked design", "locked/menu.spec.ts", "f"), t("Android app", "in.goserve.customer.BridgeTest", "g"), t("App logic", "src/lib/zebra.test.ts", "z")]
answer = lambda j, key: next(q["answer"] for q in j["questions"] if q["key"] == key)


class Report(unittest.TestCase):
    def test_all_good_is_ready(self):
        j = R.judge(GOOD, [], FLOOR)
        self.assertTrue(j["ready"], j)

    def test_one_failed_test_is_a_no_under_its_question_and_no_release(self):
        j = R.judge(GOOD + [t("Database rules", "test_refunds", "x", "failed")], [], FLOOR)
        self.assertEqual((j["ready"], answer(j, "money"), answer(j, "rider")), (False, "No", "Yes"))

    def test_a_part_that_did_not_run_or_ran_too_few_is_never_a_yes(self):
        without = [x for x in GOOD if x["part"] != "Four apps at once"]
        j = R.judge(without, [], FLOOR)
        self.assertEqual((j["ready"], answer(j, "order"), answer(j, "bad")), (False, "Not checked", "Not checked"))
        self.assertIn("Four apps at once: did not run", j["missing"])
        j = R.judge(GOOD, [], {**FLOOR, "The locked design": 128})
        self.assertEqual((j["ready"], answer(j, "look")), (False, "Not checked"))

    def test_a_skipped_test_does_not_count_as_run(self):
        j = R.judge([x for x in GOOD if x["part"] != "Four apps at once"] + [t("Four apps at once", "one-order.spec.ts", "one order", "skipped")], [], FLOOR)
        self.assertFalse(j["ready"])

    def test_a_step_that_broke_stops_the_release_even_when_every_test_that_ran_is_green(self):
        self.assertFalse(R.judge(GOOD, [{"part": "db", "step": "calls", "code": 1, "sec": 3}], FLOOR)["ready"])

    def test_a_test_with_no_place_is_shown_and_counts(self):
        j = R.judge(GOOD + [t("App logic", "src/lib/zebra.test.ts", "stripes", "failed")], [], FLOOR)
        self.assertEqual((answer(j, "rest"), j["ready"]), ("No", False))

    def test_it_reads_what_the_tools_write(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d)
            (f / "unit.vitest.json").write_text(json.dumps({"testResults": [{"name": "/x/app/src/lib/bill.test.ts", "status": "failed", "assertionResults": [{"title": "adds up", "fullName": "bill adds up", "status": "failed", "failureMessages": ["expected 1"]}, {"title": "ok", "status": "passed"}]}]}))
            (f / "functions.junit.xml").write_text('<testsuites><testsuite name="a"><testcase name="S1 pays" classname="./payments/index.test.ts"/><testcase name="S2" classname="./payments/index.test.ts"><failure message="no">x</failure></testcase></testsuite></testsuites>')
            (f / "db-tests.log").write_text("test_a (test_cash.Cash.test_a)\nThe first ... ok\ntest_b (test_cash.Cash.test_b) ... FAIL\ntest_c (test_cash.Cash.test_c) ... skipped 'needs a key'\ntest_d (test_cash.Cash.test_d) ... noise\nok\n\n" + "=" * 70 + "\nFAIL: test_b (test_cash.Cash.test_b)\n" + "-" * 70 + "\nTraceback\nAssertionError: 1 != 2\n\n" + "-" * 70 + "\nRan 4 tests in 1s\n")
            (f / "city.playwright.json").write_text(json.dumps({"suites": [{"file": "one-order.spec.ts", "specs": [{"title": "one order", "tests": [{"status": "flaky", "results": []}]}], "suites": []}], "errors": []}))
            got = {(x["part"], x["name"]): x["how"] for x in R.read(f)}
            self.assertEqual(got, {("App logic", "bill adds up"): "failed", ("App logic", "ok"): "passed", ("Server functions", "S1 pays"): "passed", ("Server functions", "S2"): "failed", ("Database rules", "test_a"): "passed",
                                   ("Database rules", "test_b"): "failed", ("Database rules", "test_c"): "skipped", ("Database rules", "test_d"): "passed", ("Four apps at once", "one order"): "second"})
            self.assertEqual([x["why"] for x in R.read(f) if x["name"] == "test_b"], ["AssertionError: 1 != 2"])

    def test_a_run_that_broke_off_is_a_failure(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "db-tests.log").write_text("test_a (test_cash.Cash.test_a) ... ok\n"); (Path(d) / "city.playwright.json").write_text("{")
            self.assertEqual([x["how"] for x in R.read(Path(d))], ["passed", "failed", "failed"])

    def test_the_words_are_for_a_person(self):
        self.assertEqual(R.words("test_a_dead_phone_is_not_tried_again"), "A dead phone is not tried again")
        self.assertEqual(R.words("S7 the fields share one style (story 1977)"), "The fields share one style")


if __name__ == "__main__":
    unittest.main()
