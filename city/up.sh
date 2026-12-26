#!/usr/bin/env bash
# The city: our whole server on this machine, so all four apps can be tried together against the real thing (24 Dec 2026).
#   city/up.sh          a fresh database with every file of this branch, then the login, the data door, the live lines, the pictures, our functions and the door in front of them all
#   city/up.sh keep     the same database as it stands, only the parts around it again
#   city/up.sh down     everything off
# Needs Docker, Node 22, Deno and psql. Nothing here ever speaks to a server of ours in the cloud: every address is this machine's.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(dirname "$HERE")"; RUN="${CITY_RUN:-/tmp/goserve-city}"; mkdir -p "$RUN"
export CITY_SECRET="super-secret-jwt-token-with-at-least-32-characters-long" CITY_RUN="$RUN"
DB="supabase_db_goserve-city"; NET="supabase_network_goserve-city"; PG="postgresql://postgres:postgres@127.0.0.1:54322/postgres"; ADMIN="postgresql://supabase_admin:postgres@127.0.0.1:54322/postgres"
DENO="${DENO:-deno}"
# Each part is started as the head of its own group, so everything it starts goes with it.
# 26 Dec 2026: a Mac has no setsid command. There Perl, which every Mac has, does the same one step. Always called with & at the end: it takes the place of that
# background shell, so the number kept in the .pid file is the part itself.
own() { if command -v setsid > /dev/null 2>&1; then exec setsid "$@"; else exec perl -e 'use POSIX; POSIX::setsid(); exec @ARGV or die "cannot start $ARGV[0]: $!"' -- "$@"; fi; }
off() { for p in gate functions; do [ -f "$RUN/$p.pid" ] && kill -- "-$(cat "$RUN/$p.pid")" 2>/dev/null || true; rm -f "$RUN/$p.pid"; done; pkill -f "$HERE/(functions.ts|gate.mjs)" || true; docker rm -f gs_rest gs_auth gs_live gs_pictures >/dev/null 2>&1 || true; }
off
if [ "${1:-}" = down ]; then docker rm -f "$DB" >/dev/null 2>&1 || true; docker volume rm "supabase_db_goserve-city" >/dev/null 2>&1 || true; echo "The city is off."; exit 0; fi

if [ "${1:-}" != keep ]; then
  mkdir -p "$RUN/db/supabase"; printf 'project_id = "goserve-city"\n[db]\nport = 54322\nmajor_version = 17\n' > "$RUN/db/supabase/config.toml"
  for other in $(docker ps --format '{{.Names}} {{.Ports}}' | grep ':54322->' | cut -d' ' -f1); do [ "$other" = "$DB" ] || { echo "Another database ($other) stands on port 54322. Stop it first."; exit 1; }; done
  (cd "$RUN/db" && npx --yes supabase@3.4.0 stop --no-backup >/dev/null 2>&1 || true; npx --yes supabase@3.4.0 db start > "$RUN/db.log" 2>&1) || { tail -5 "$RUN/db.log"; exit 1; }
  rm -rf "$RUN/files"; mkdir -p "$RUN/files"; cp "$REPO"/app/supabase/migrations/*.sql "$REPO"/supabase/migrations/*.sql "$RUN/files/"
  bad=0
  for f in "$RUN"/files/*.sql; do
    n="$(basename "$f")"; pre="$REPO/scripts/db_replay/before_$n"; [ -f "$pre" ] && psql "$PG" -Xq1 -v ON_ERROR_STOP=1 -f "$pre" >/dev/null
    psql "$PG" -Xq1 -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>"$RUN/err.txt" || { echo "FAILED $n: $(grep -m1 ERROR "$RUN/err.txt")"; bad=1; }
  done
  [ $bad = 0 ] || exit 1
  sh "$REPO/scripts/ai_sql.sh" "$PG" || exit 1   # the AI part, as it will stand on the test server
fi
HOST="$(docker inspect "$DB" --format '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}')"   # this machine, as the database sees it
# 26 Dec 2026: on a Mac, Docker runs inside its own small machine, and that address is the small machine, not the Mac. Docker gives the Mac this name instead.
# Without it the database could not reach our functions, so no alert left and every story that waits for a bell failed (25 of 50 on the owner's Mac).
[ "$(uname -s)" = "Darwin" ] && HOST="host.docker.internal"
psql "$ADMIN" -Xq -v ON_ERROR_STOP=1 >/dev/null <<SQL
-- The database's own clock stays still: a test moves time itself (tick_run), so nothing happens behind its back.
update cron.job set active = false;
delete from vault.secrets where name in ('push_notify_url', 'push_notify_secret', 'money_url', 'money_secret');
select vault.create_secret('http://$HOST:54321/functions/v1/push/notify', 'push_notify_url'), vault.create_secret('city-push-secret', 'push_notify_secret'),
       vault.create_secret('http://$HOST:54321/functions/v1/payments/tend', 'money_url'), vault.create_secret('city-money-secret', 'money_secret');
SQL
[ -s "$RUN/keys.json" ] || node "$HERE/keys.mjs" > "$RUN/keys.json"   # the same keys at the next start: they stand in the built pages
key() { node -p "JSON.parse(require('fs').readFileSync('$RUN/keys.json','utf8')).$1"; }

docker run -d --name gs_rest --network "$NET" -p 127.0.0.1:54331:3000 -e PGRST_DB_URI="postgres://authenticator:postgres@db:5432/postgres" -e PGRST_DB_SCHEMAS=public,storage -e PGRST_DB_EXTRA_SEARCH_PATH=public,extensions \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$CITY_SECRET" -e PGRST_DB_MAX_ROWS=1000 postgrest/postgrest@sha256:ffef8afee67c1496cf617f21720073295ea5cf8809e8b9b9c1adbb58853f68fe >/dev/null
docker run -d --name gs_auth --network "$NET" -p 127.0.0.1:54332:9999 -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://localhost:54321 -e GOTRUE_DB_DRIVER=postgres \
  -e GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:postgres@db:5432/postgres" -e GOTRUE_SITE_URL=http://localhost:4200 -e GOTRUE_JWT_SECRET="$CITY_SECRET" -e GOTRUE_JWT_EXP=3600 -e GOTRUE_JWT_AUD=authenticated \
  -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED=true -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_EXTERNAL_PHONE_ENABLED=true \
  -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_SMS_AUTOCONFIRM=true -e GOTRUE_RATE_LIMIT_ANONYMOUS_USERS=100000 -e GOTRUE_RATE_LIMIT_TOKEN_REFRESH=100000 -e GOTRUE_RATE_LIMIT_VERIFY=100000 -e GOTRUE_DISABLE_SIGNUP=false \
  public.ecr.aws/supabase/gotrue:v2.198.0 >/dev/null
docker run -d --name gs_live --network "$NET" -p 127.0.0.1:54333:4000 -e PORT=4000 -e DB_HOST=db -e DB_PORT=5432 -e DB_USER=supabase_admin -e DB_PASSWORD=postgres -e DB_NAME=postgres -e DB_AFTER_CONNECT_QUERY="SET search_path TO _realtime" \
  -e DB_ENC_KEY=supabaserealtime -e API_JWT_SECRET="$CITY_SECRET" -e METRICS_JWT_SECRET="$CITY_SECRET" -e SECRET_KEY_BASE=EAx3IQ/wRG1v47ZD4NE4/9RzBI8Jmil3x0yhcW4V2NHBP6c2iPIzwjofi2Ep4HIG -e ERL_AFLAGS="-proto_dist inet_tcp" \
  -e DNS_NODES="''" -e RLIMIT_NOFILE=10000 -e APP_NAME=realtime -e SEED_SELF_HOST=true -e RUN_JANITOR=true -e SELF_HOST_TENANT_NAME=realtime-dev ghcr.io/supabase/realtime:v2.177.1 >/dev/null
docker run -d --name gs_pictures --network "$NET" -p 127.0.0.1:54334:5000 -e ANON_KEY="$(key anon)" -e SERVICE_KEY="$(key service)" -e POSTGREST_URL=http://gs_rest:3000 -e PGRST_JWT_SECRET="$CITY_SECRET" -e AUTH_JWT_SECRET="$CITY_SECRET" \
  -e DATABASE_URL="postgres://supabase_storage_admin:postgres@db:5432/postgres" -e FILE_SIZE_LIMIT=52428800 -e STORAGE_BACKEND=file -e FILE_STORAGE_BACKEND_PATH=/tmp/pictures -e TENANT_ID=stub -e REGION=stub -e GLOBAL_S3_BUCKET=stub \
  -e ENABLE_IMAGE_TRANSFORMATION=false public.ecr.aws/supabase/storage-api:v1.98.8 >/dev/null

# Our functions, all in one process, with the edge of the city (city/gate.mjs) in the place of Google, the browsers' push services and Razorpay.
( cd "$REPO/supabase/functions"; own env SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY="$(key anon)" SUPABASE_SERVICE_ROLE_KEY="$(key service)" PUSH_NOTIFY_SECRET=city-push-secret MONEY_SECRET=city-money-secret \
  OTP_FIXED_CODE=123456 PAYMENTS_WEBHOOK_SECRET=city-hook-secret PUSH_PROVIDER=real FCM_SERVICE_ACCOUNT="$(key google)" VAPID_PUBLIC_KEY="$(key vapid_public)" VAPID_PRIVATE_KEY="$(key vapid_private)" VAPID_SUBJECT=mailto:city@goserve.test \
  PAYMENTS_PROVIDER=razorpay RAZORPAY_KEY_ID=rzp_test_city RAZORPAY_KEY_SECRET=city-razorpay TELEGRAM_BOT_TOKEN=city OLA_MAPS_CLIENT_ID=city OLA_MAPS_CLIENT_SECRET=city \
  nohup "$DENO" run --allow-all --no-check "$HERE/functions.ts" > "$RUN/functions.log" 2>&1 & echo $! > "$RUN/functions.pid" )
own nohup node "$HERE/gate.mjs" > "$RUN/gate.log" 2>&1 & echo $! > "$RUN/gate.pid"

for i in $(seq 1 60); do
  ok=1; for u in rest/v1/ auth/v1/health storage/v1/status realtime/v1/ready functions/v1/health; do c=$(curl -s -o /dev/null -w '%{http_code}' -H "apikey: $(key anon)" "http://127.0.0.1:54321/$u" || true); case "$c" in 200|204|404|403|503) ;; *) ok=0;; esac; done
  for p in gate functions; do kill -0 "$(cat "$RUN/$p.pid")" 2>/dev/null || { echo "$p stopped: $(tail -c 300 "$RUN/$p.log")"; exit 1; }; done   # never let an older one answer in its place
  [ $ok = 1 ] && { echo "The city stands: http://127.0.0.1:54321"; exit 0; }; sleep 1
done
echo "Not everything came up. Logs: $RUN, and docker logs gs_rest gs_auth gs_live gs_pictures"; exit 1
