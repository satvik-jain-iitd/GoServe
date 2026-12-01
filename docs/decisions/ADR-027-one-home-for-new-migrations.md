# ADR-027: One home for new migrations, and a frozen base layer

## Status

Proposed 1 Dec 2026 (story #1863, PR #1873). The check that enforces it ships in #1873.

## Date

2026-12-01.

## Context

The database has two migration folders.

- `app/supabase/migrations` holds 53 files, `0001` to `0054` (`0010` never existed). They built the first database. The last one (`0054_retire_join_session.sql`) came on 7 Nov 2026.
- `supabase/migrations` holds every file since 27 Oct 2026, named by time (`20261027120000_menu_v2.sql` and on). The Supabase CLI and its `config.toml` live next to it.

`scripts/release_db.py` and `scripts/prod_backend_v2.py` read both folders: the base first, then the rest. No one wrote down which folder a new file belongs in. One file (`0054`) went into the base folder after the new folder had started.

Story #1863 builds an empty database in CI from every migration. It found that the base folder must run first: `20261027120000_menu_v2.sql` needs `menu_items`, which `0001` makes.

## Decision

1. Every new migration goes in `supabase/migrations`, named `YYYYMMDDHHMMSS_words.sql`.
2. `app/supabase/migrations` is frozen at `0001` to `0054`. Nothing is added, changed or deleted there. Its files are history: they ran on dev and on prod.
3. The replay order is the base folder, then `supabase/migrations`, each sorted by name. By name, `0001` sorts before `2026...`, so one sorted list of both folders gives the right order. This is the order `release_db.py`, `prod_backend_v2.py` and the CI DB job use.
4. An applied migration is never edited, in either folder. When an old file cannot replay on an empty database, the fix is a replay-only step in `scripts/db_replay/before_<file name>`. Only the CI DB job runs it; dev and prod never do. Today there is one: `before_0022_kitchen_rules.sql`. It gives the `0002` seed kitchen the pin it had on prod before `0022` ran.
5. `scripts/test_migration_folders.py` fails when a file is added to the frozen folder, or when a new file in `supabase/migrations` has a name that is not a timestamp.

## Consequences

- A new person, or a new session, knows where a migration goes. CI says so if they get it wrong.
- The base folder stays where it is. Moving it would change the paths that `release_db.py`, `prod_backend_v2.py`, `migration_drift.py` and many tests read, for no gain.
- dev has no `supabase_migrations.schema_migrations` table: its migrations were applied by hand. The CI database is built only from the files, never from what dev holds.
- Undo: delete `scripts/test_migration_folders.py`. Nothing else depends on this decision.

## Alternatives not taken

- Move the base files into `supabase/migrations`. This changes many script and test paths, and the base files would then sit beside the CLI as if the CLI had applied them.
- Squash everything into one baseline from a prod schema dump. That needs the prod database password, and it hides the history that the replay now checks.
