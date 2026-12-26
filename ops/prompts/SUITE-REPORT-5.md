# Suite report 5 (city only, second time)
Date and time: 2026-12-26 14:45:36 IST
Commit tested: eb6f23e4 (HEAD, origin/build/locked-design, build/locked-design) docs(test): suite report 4, database and city

## Every step
| part | step | code | seconds | result |
| --- | --- | --- | --- | --- |
| city | stands | 0 | 51 | PASSED |
| city | days | 1 | 1688 | FAILED |
| city | calls | 0 | 7 | PASSED |
| city | rush | 0 | 248 | PASSED |

## City stories: the numbers and every name
```text
  3 failed
  47 passed (28.1m)
```

```text
    tests/city/after-the-meal.spec.ts:5:1 › a bad meal is told with a photo, a person can read it, and nobody else; then he goes and takes it with him 
    tests/city/rider-day.spec.ts:49:1 › the owner cancels while he rides to the kitchen, and once while the food is with him: his page says where the food goes 
    tests/city/two-at-once.spec.ts:74:1 › the cook says no: the customer reads why, nothing rings on, nothing is owed 
```

## The first error of each failed city story
```text
109:  1) tests/city/after-the-meal.spec.ts:5:1 › a bad meal is told with a photo, a person can read it, and nobody else; then he goes and takes it with him 
110-
111-    TypeError: fetch failed
112-    [cause]: Error: read ECONNRESET
113-
114-    Error Context: test-results/city/after-the-meal-a-bad-meal--f1f67--goes-and-takes-it-with-him/error-context.md
115-
116-    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
117-    test-results/city/after-the-meal-a-bad-meal--f1f67--goes-and-takes-it-with-him/trace.zip
118-    Usage:
119-
120-        npx playwright show-trace test-results/city/after-the-meal-a-bad-meal--f1f67--goes-and-takes-it-with-him/trace.zip
121-
--
124:  2) tests/city/rider-day.spec.ts:49:1 › the owner cancels while he rides to the kitchen, and once while the food is with him: his page says where the food goes 
125-
126-    Error: Command failed: psql postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres -XqAt -v ON_ERROR_STOP=1 -c set client_min_messages = warning -c insert into riders (user_id, name, phone, online) values ('undefined', 'Rahul', '9876532225', false)
127-    ERROR:  invalid input syntax for type uuid: "undefined"
128-    LINE 1: ...nto riders (user_id, name, phone, online) values ('undefined...
129-                                                                 ^
130-
131-
132-       at world.ts:14
133-
134-      12 | /** Asks the database itself, past every rule: only a test may. */
135-      13 | export function db<T = Record<string, unknown>>(query: string): T[] {
136-    > 14 |   const out = execFileSync("psql", [PG, "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", "set client_min_messages = warning", "-c", query.trim().toLowerCase().startsWith("select") ? `select coalesce(json_agg(x), '[]') from (${query}) x` : query], { encoding: "utf8", maxBuffer: 1 << 26 });
--
149:  3) tests/city/two-at-once.spec.ts:74:1 › the cook says no: the customer reads why, nothing rings on, nothing is owed 
150-
151-    Error: expect(locator).toBeVisible() failed
152-
153-    Locator: getByRole('heading', { name: 'Order placed' })
154-    Expected: visible
155-    Timeout: 20000ms
156-    Error: element(s) not found
157-
158-    Call log:
159-      - Expect "toBeVisible" getByRole('heading', { name: 'Order placed' }) with timeout 20000ms
160-      - waiting for getByRole('heading', { name: 'Order placed' })
161-
```

## Did I change any file of the project?
No.

```text
(no output from git status --short)
```
