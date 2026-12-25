#!/bin/sh
# ai_sql.sh <postgres address>: the AI part's database files, in order (supabase/ai/README.md). Never the live server.
set -e; cd "$(dirname "$0")/.."; case "$1" in *vpuumn*|"") echo "not on this server"; exit 1;; esac
for id in F1 F2 F3 F4 F5 F6 1 2 3 4 5 6 7 8 9 10 11 12 A2 A1 A3 A4 A5 A6; do for f in docs/ai-plan/sql/$id/*.sql; do
  case "$f" in */*_prove_*) continue;; esac   # these only look, by hand
  case "$f" in */F6/*|*/A5/003_*) continue;; esac   # this app has these already, and wider (20261226100000_order_words.sql, 20261226120000_rider_day.sql): laid again they would take the rider's own yes away
  psql "$1" -Xq1 -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>/tmp/ai_sql.err || { echo "FAILED $f: $(grep -m1 ERROR /tmp/ai_sql.err)"; exit 1; }
done; done
for f in supabase/ai/*.sql; do psql "$1" -Xq1 -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>/tmp/ai_sql.err || { echo "FAILED $f: $(grep -m1 ERROR /tmp/ai_sql.err)"; exit 1; }; done
echo "the AI part stands"
