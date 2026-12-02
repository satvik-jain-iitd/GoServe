# Story #246, rewritten for story #1912: the README says only what is built today. It names the four apps by their live address, has the four honest sections,
# makes no promise with a date, and carries none of the lines that were removed as stale.
# Run: python3 -m unittest scripts/test_readme.py
import os, re, unittest

README = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "README.md")).read()


class Readme(unittest.TestCase):
    def test_names_the_four_apps_by_their_live_address(self):
        for path in ("/customer/", "/kitchen/", "/rider/", "/admin/"):
            self.assertTrue(f"https://goserve-app.pages.dev{path}" in README, path)

    def test_has_the_four_honest_sections(self):
        for heading in ("## Live today", "## On dev, not on production yet", "## Not built"):
            self.assertTrue(heading in README, heading)

    def test_says_all_five_changes_are_applied_on_production(self):   # after the owner's prod steps of 2 Dec 2026
        self.assertNotIn("has not been applied on production", README)
        self.assertNotIn("## On `main`, but the database step has not run on production", README)
        for m in ("orders_status_guard", "purge_money_note", "push_job_card_fields", "nearest_pin_trust", "nightly_clear"):
            self.assertIn(f"`{m}`", README.split("## On dev")[0], m)
        self.assertNotIn("not been deployed", README)
        live = README.split("## On dev")[0]
        self.assertIn("The `push` function (version 16) and the n8n `GS ERR 00` alert workflow were deployed to production on 2 Dec 2026", live)
        self.assertIn("Five database changes were applied on production on 2 Dec 2026", README)

    def test_makes_no_promise_with_a_date(self):
        self.assertIsNone(re.search(r"\bby (Sunday )?\d{0,2} ?(January|February|March|April|May|June|July|August|September|October|November|December)", README), "no 'by <date>' promise")
        self.assertIsNone(re.search(r"\b2027\b", README), "no future year")
        self.assertIsNone(re.search(r"\b(will|soon|coming|next up)\b", README, re.I), "no future promise")

    def test_carries_nothing_stale(self):
        for stale in ("CartScreen", "coming soon", "TODO", "goserve-app.pages.dev/ops/", "Track an order", "2 November", "No login", "Fourteen days", "home kitchens", "in milliseconds", "/blob/dev/docs", "live in Delhi"):
            self.assertFalse(stale in README, stale)
        self.assertIsNone(re.search(r"\bslips?\b", README), "a customer says order, not slip (#242)")


if __name__ == "__main__":
    unittest.main()
