# Issue #1975, item 4: scripts/ci_local.py runs every job of ci.yml and backend.yml by its own command. Every run step of the two workflows must be
# named in its STEPS table (run here, or skipped with a reason), and the table names no step the workflows dropped: a new or renamed CI step turns
# this red instead of being left out of "local green". Nothing is run by this test.
# Run: python3 -m unittest scripts/test_ci_local.py
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ci_local


class CiLocal(unittest.TestCase):
    def test_every_workflow_run_step_is_named_and_none_is_stale(self):
        new, gone = ci_local.check_names(ci_local.steps())
        self.assertEqual((new, gone), ([], []))

    def test_a_new_step_in_a_workflow_is_caught(self):
        found = ci_local.steps() + [("ci.yml", "guard", "A step added later", ".", "true", {}, "")]
        new, _ = ci_local.check_names(found)
        self.assertEqual(new, [("ci.yml", "guard", "A step added later")])

    def test_every_skip_says_why_and_the_db_job_is_named_as_not_runnable_here(self):
        for key, why in ci_local.STEPS.items():
            self.assertTrue(why is None or why.strip(), key)
        self.assertTrue(all(ci_local.STEPS[k].startswith(ci_local.MAC) for k in ci_local.STEPS if k[1] == "db" and "Summary" not in k[2]))

    def test_report_only_jobs_run_nightly_or_by_hand_not_on_every_push(self):
        # Issue #1978 (owner, 6 Dec 2026): Boards and Regression are report-only and red on dev too, so nobody reads them on a push.
        import yaml
        ci = yaml.safe_load(open(os.path.join(ci_local.ROOT, ".github/workflows/ci.yml")))
        self.assertEqual({"boards", "regression"} & ci["jobs"].keys(), set())
        rep = yaml.safe_load(open(os.path.join(ci_local.ROOT, ".github/workflows/reports.yml")))
        self.assertEqual(sorted(rep[True].keys()), ["schedule", "workflow_dispatch"])   # yaml reads the key `on` as True
        self.assertEqual(sorted(rep["jobs"].keys()), ["boards", "regression"])

    def test_every_expression_in_a_run_step_is_known(self):
        ex = ci_local.expressions(("1", "t"))
        for wf, job, name, folder, text, env, cond in ci_local.steps():
            if ci_local.STEPS[(wf, job, name)] is None:
                ci_local.fill(text, ex)
                ci_local.fill(folder, ex)
                for v in env.values():
                    ci_local.fill(str(v), ex)


if __name__ == "__main__":
    unittest.main()
