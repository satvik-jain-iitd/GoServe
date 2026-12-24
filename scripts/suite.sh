#!/usr/bin/env bash
# The full test suite (24 Dec 2026). One script, two callers: the button on GitHub (.github/workflows/release-suite.yml) and a computer.
#   scripts/suite.sh all            every part, one after the other, then the page suite-out/report.html
#   scripts/suite.sh city report    only these parts
# Never runs by itself. Needs no secret and speaks to no server of ours: every company outside is played by city/gate.mjs.
# A part that fails never stops the next one; the report decides. Needs Node 22, Deno, Docker, psql, Python 3; the shell part also Java 21 and the Android SDK.
set -uo pipefail
cd "$(dirname "$0")/.."; ROOT="$PWD"
export SUITE_OUT="${SUITE_OUT:-$ROOT/suite-out}" DENO="${DENO:-deno}"; mkdir -p "$SUITE_OUT"
PG="postgresql://postgres:postgres@127.0.0.1:54322/postgres"; SHARD="${SHARD:-1/1}"
unset SUPABASE_ACCESS_TOKEN SUPABASE_GOSERVE_DEV_URL SUPABASE_GOSERVE_DEV_ANON_KEY SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY   # the suite never holds a real key, also not on a computer that has them
# step <part> <name> <command>: keeps the log, the exit code and the seconds. A step that did not run is written down too: silence is never a yes.
step() { local p="$1" n="$2"; shift 2; local t=$SECONDS c=0; echo "== $p: $n"; ( "$@" ) > "$SUITE_OUT/$p.$n.log" 2>&1 || c=$?; tail -3 "$SUITE_OUT/$p.$n.log" | cut -c1-300
  printf '{"part":"%s","step":"%s","code":%d,"sec":%d}\n' "$p" "$n" "$c" "$((SECONDS - t))" >> "$SUITE_OUT/steps.$p.jsonl"; return 0; }
pw() { local out="$1"; shift; ( cd app && PLAYWRIGHT_JSON_OUTPUT_NAME="$SUITE_OUT/$out.playwright.json" npx playwright test --reporter=list,json "$@" ); }
app_ready() { [ -d app/node_modules ] || ( cd app && npm ci ); }
key() { node -p "JSON.parse(require('fs').readFileSync('${CITY_RUN:-/tmp/goserve-city}/keys.json', 'utf8')).$1"; }

fast() { app_ready
  step fast types bash -c 'cd app && npm run lint'
  step fast unit bash -c 'cd app && npx vitest run --reporter=default --reporter=json --outputFile.json="$SUITE_OUT/unit.vitest.json"'
  step fast functions "$DENO" test --allow-read --allow-env=ECE_KEYLOG --junit-path="$SUITE_OUT/functions.junit.xml" api supabase/functions; }

db() {   # an empty database: these tests count on it, so they come before the city's people move in
  step db city city/up.sh
  step db rows psql "$PG" -Xq1 -v ON_ERROR_STOP=1 -f scripts/db_replay/fixtures.sql
  python3 -c 'import psycopg' 2>/dev/null || pip install -q "psycopg[binary]==3.2.*"
  step db rules env GS_DB_URL="$PG" APPLIED=1 SKIP_MIG=1 python3 -m unittest discover -v -s scripts -p 'test_*.py'
  cp "$SUITE_OUT/db.rules.log" "$SUITE_OUT/db-tests.log"
  step db known python3 scripts/db_known.py "$SUITE_OUT/db-tests.log"
  step db calls python3 scripts/check_calls.py; }

city() { app_ready
  curl -s -o /dev/null http://127.0.0.1:54321/rest/v1/ || step city stands city/up.sh
  step city days pw city -c playwright.city.config.ts
  step city calls env SUPABASE_GOSERVE_DEV_URL=http://127.0.0.1:54321 SUPABASE_GOSERVE_DEV_ANON_KEY="$(key anon)" SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY="$(key service)" bash -c 'cd app && npx vitest run --config vitest.integration.config.ts --reporter=default --reporter=json --outputFile.json="$SUITE_OUT/calls.vitest.json"'
  step city rush node city/crowd/crowd.mjs "${RUSH:-40}" 3 120
  cp "${CITY_RUN:-/tmp/goserve-city}/crowd/report.json" "$SUITE_OUT/crowd.json" 2>/dev/null; return 0; }

browser() { app_ready; step browser "part-${SHARD%/*}" pw "browser-${SHARD%/*}" --grep-invert 'screens\.spec\.ts' --shard="$SHARD"; }

looks() { app_ready
  step looks locked pw locked -c playwright.locked.config.ts
  step looks offers-off pw offers-off -c playwright.nooffers.config.ts; }

shell() {   # the Android shell app, without a phone
  if [ -z "${ANDROID_HOME:-}" ]; then printf '{"part":"shell","step":"app","code":99,"sec":0}\n' >> "$SUITE_OUT/steps.shell.jsonl"; echo "== shell: not run, no Android SDK here"; return 0; fi
  step shell app bash -c 'cd ops/android/customer && ./gradlew --no-daemon testDebugUnitTest assembleDebug'
  mkdir -p "$SUITE_OUT/shell"; cp ops/android/customer/app/build/test-results/testDebugUnitTest/*.xml "$SUITE_OUT/shell/" 2>/dev/null; return 0; }

report() { python3 scripts/suite_report.py "$SUITE_OUT"; }   # report.html, summary.md, result.json; ends with 1 when the answer is "Do not release"

[ $# -gt 0 ] || { echo "usage: scripts/suite.sh all | fast db city browser looks shell report"; exit 2; }
[ "$1" = all ] && { rm -rf "$SUITE_OUT"; mkdir -p "$SUITE_OUT"; set -- fast db city browser looks shell report; }
rc=0; for part in "$@"; do case "$part" in fast|db|city|browser|looks|shell) "$part";; report) report || rc=1;; *) echo "no part called $part"; exit 2;; esac; done; exit $rc
