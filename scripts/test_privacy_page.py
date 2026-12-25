"""Story #302: the privacy page names every personal item the database keeps, and lists nothing the database does not keep.
Since 25 Dec 2026 (CR-0155, CR-0189) the page is written by the build from app/src/legal: the short page (pages.ts) and the full text (texts.ts). This test reads their words.
Run: python3 scripts/test_privacy_page.py"""
import re, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ((ROOT / "app/src/legal/pages.ts").read_text() + (ROOT / "app/src/legal/texts.ts").read_text()).lower().replace("’", "'")
SQL = "\n".join(p.read_text() for p in sorted((ROOT / "app/supabase/migrations").glob("*.sql")))
SQL_LOWER = re.sub(r"--[^\n]*", "", SQL.lower())   # comments out

# (table, column) -> the words the page must contain for it. A new personal column must be added here, or the test below fails.
KEPT = {
    ("orders", "address"): "your addresses",
    ("orders", "customer_name"): "your number and name",
    ("orders", "customer_phone"): "your number and name",
    ("orders", "pin_code"): "your addresses",
    ("customers", "name"): "your number and name",
    ("customers", "phone"): "your number and name",
    ("customers", "address"): "your addresses",
    ("customers", "pin_code"): "your addresses",
    ("riders", "name"): "if you ride with us",
    ("riders", "phone"): "if you ride with us",
    ("riders", "lat"): "where you are",
    ("riders", "lng"): "where you are",
    ("rider_pings", "lat"): "30 days",
    ("rider_pings", "lng"): "30 days",
    ("push_subscriptions", "endpoint"): "your phone's address for alerts",
}
PERSONAL_NAMES = {"name", "phone", "address", "email", "lat", "lng", "pin_code", "customer_name", "customer_phone", "endpoint"}
NOT_PERSONAL = {"kitchens", "menu_items", "pin_points", "dish_photos", "zone_state", "params"}   # kitchen and map data, no person


def columns():
    cols = set()
    for t, body in re.findall(r"create table (?:if not exists )?(\w+)\s*\((.*?)\);", SQL_LOWER, re.S):
        for line in re.split(r",\s*(?![^()]*\))", body):
            m = re.match(r"\s*(\w+)\s+\w+", line)
            if m: cols.add((t, m.group(1)))
    for t, body in re.findall(r"alter table (\w+)\s+(add column.*?);", SQL_LOWER, re.S):
        for c in re.findall(r"add column (?:if not exists )?(\w+)", body): cols.add((t, c))
    return cols


class Privacy(unittest.TestCase):
    def test_every_listed_item_is_in_the_schema(self):
        have = columns()
        for item in KEPT:
            self.assertIn(item, have, f"{item} is on the privacy list but the schema has no such column")

    def test_no_personal_column_is_missing_from_the_list(self):
        for t, c in sorted(columns()):
            if c in PERSONAL_NAMES and t not in NOT_PERSONAL:
                self.assertIn((t, c), KEPT, f"{t}.{c} looks personal and is not on the privacy list")

    def test_the_page_says_it_in_plain_words(self):
        for item, words in KEPT.items():
            self.assertIn(words, PAGE, f"the page does not say '{words}' (for {item})")

    def test_the_page_says_where_the_location_goes(self):   # story #673: Use my location is used once, to find the address
        for words in ("only when you tap use my location", "not kept", "openstreetmap"):
            self.assertIn(words, PAGE)

    def test_the_page_says_how_to_delete_in_the_app_and_without_it(self):   # story #771: Google Play wants a web link and an in-app path
        self.assertIn('id="choices"', PAGE)
        for words in ("in the app: you, then delete my account.", "no app any more?", "we do it within 7 days", "bills: 8 financial years", "eight financial years"):
            self.assertIn(words, PAGE)
        for old in ("draft", "lawyer-checked", "avinturetech@gmail.com"):
            self.assertNotIn(old, PAGE)

    def test_the_page_says_who_to_write_to_and_where_to_complain(self):
        for words in ("support@justgoserve.com", "our grievance officer", "data protection board of india"):
            self.assertIn(words, PAGE)

    def test_the_page_is_linked_from_the_app(self):
        self.assertIn('href="/privacy/"', (ROOT / "app/src/screens/AccountScreen.tsx").read_text())


if __name__ == "__main__":
    unittest.main()
