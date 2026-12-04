#!/usr/bin/env bash
# Runs all migrations and pgTAP tests against a throwaway local Postgres (no Docker).
# Usage: scripts/db/test-local.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
PORT="${PGPORT_TEST:-54329}"
DATA="$(mktemp -d)"
LOG="$DATA/pg.log"
export PGHOST=127.0.0.1 PGPORT="$PORT" PGUSER=postgres PGDATABASE=postgres


RUNAS=""
if [ "$(id -u)" = "0" ]; then chown -R postgres "$DATA"; RUNAS="sudo -u postgres"; command -v sudo >/dev/null || RUNAS="su postgres -c"; fi
run() { if [ -z "$RUNAS" ]; then "$@"; elif [ "$RUNAS" = "su postgres -c" ]; then su postgres -c "$*"; else sudo -u postgres "$@"; fi; }
cleanup() { run "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

run "$PGBIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
run "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp" -l "$LOG" -w start >/dev/null

psql -q -v ON_ERROR_STOP=1 -f "$ROOT/scripts/db/supabase_auth_stub.sql"
psql -q -v ON_ERROR_STOP=1 -c "create extension if not exists pgtap;"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrate: $(basename "$f")"
  psql -q -v ON_ERROR_STOP=1 -f "$f"
done
pg_prove --ext .sql -r "$ROOT/supabase/tests/database"
"$ROOT/scripts/db/race-test.sh"
