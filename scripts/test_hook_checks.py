# Issue #1975, item 2 (owner, 6 Dec 2026): the local pre-push hook runs the kit's default checks without pr-size. CI's Guard job counts files by
# GoServe rule 12 (100 code files, tests not counted); the kit's pr-size counts 50 with tests, so one branch was "too big" on one and fine on the other.
# The list lives in .pre-commit-config.yaml (args of check-local-push). This test reads the kit's default list from check_local.sh, so a check the
# kit adds later turns this red instead of being dropped without a word.
# Run: python3 -m unittest scripts/test_hook_checks.py (needs the knowledge/shipquick_latest submodule; CI's Guard job has no submodule and skips).
import os, re, unittest
import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KIT = os.path.join(ROOT, "knowledge/shipquick_latest/scripts/check_local.sh")


def kit_default():
    m = re.search(r"^\[ \$# -eq 0 \] && checks=\(([^)]*)\)", open(KIT).read(), re.M)
    return m.group(1).split()


def our_args():
    cfg = yaml.safe_load(open(os.path.join(ROOT, ".pre-commit-config.yaml")))
    for repo in cfg["repos"]:
        for hook in repo.get("hooks", []):
            if hook["id"] == "check-local-push":
                return hook.get("args")
    raise AssertionError("no check-local-push hook")


@unittest.skipUnless(os.path.exists(KIT), "the ShipQuick submodule is not checked out")
class HookChecks(unittest.TestCase):
    def test_the_push_hook_runs_the_kit_default_list_without_pr_size(self):
        self.assertEqual(our_args(), [c for c in kit_default() if c != "pr-size"])


if __name__ == "__main__":
    unittest.main()
