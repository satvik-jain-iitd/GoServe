# The AI part's database files

Not in `supabase/migrations/` on purpose (the owner's word, 23 Dec 2026): a release must not carry them to production before he says so. The app works without them: a read that finds no function shows nothing.

`sh scripts/ai_sql.sh <postgres address>` lays them on a server, in the right order, and can run twice:

1. `docs/ai-plan/sql/`: the files of the native repo, unchanged (`goserve-native`, branch `ai/brain`, commit `de5782e`). They are on the test server already. Three of them are left out here, because this app has the same functions, wider: `F6/*` and `A5/003`.
2. `supabase/ai/*.sql`: `090` makes both parts fit (a picture rule, the delete rules), `100` and up is what the web app needs on top. New.

Tests: `scripts/test_ai_web.py`, `scripts/test_ai_later.py`. They run only on a database that has these files.

Two things in these files reach into what the web app owns, on purpose: `170` lays `orders_zone_guard` again with one more condition (an order for later passes a full kitchen), and the `orders` function calls `place_order_later_v1` when an order carries a time. Without these files no app offers a time, so that door is never knocked on.
