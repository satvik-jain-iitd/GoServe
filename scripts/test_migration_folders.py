# Story #1863, ADR-027: supabase/migrations is the one home of every new migration. app/supabase/migrations is the frozen base layer
# (0001 to 0054); it replays first, then supabase/migrations. A new file in the frozen folder fails here.
# Run: python3 -m unittest scripts/test_migration_folders.py
import os, re, unittest

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FROZEN = os.path.join(ROOT, "app", "supabase", "migrations")
HOME = os.path.join(ROOT, "supabase", "migrations")


class MigrationFolders(unittest.TestCase):
    def test_the_frozen_folder_holds_only_0001_to_0054(self):
        names = sorted(n for n in os.listdir(FROZEN) if n.endswith(".sql"))
        want = [f"{i:04d}" for i in range(1, 55) if i != 10]   # 0010 never existed
        self.assertEqual([n[:4] for n in names], want, "a new migration goes in supabase/migrations (ADR-027)")

    def test_every_new_migration_has_a_timestamp_name_that_sorts_after_the_frozen_layer(self):
        for n in os.listdir(HOME):
            if n.endswith(".sql"):
                self.assertRegex(n, r"^20\d{12}_[a-z0-9_]+\.sql$", n)


if __name__ == "__main__":
    unittest.main()
