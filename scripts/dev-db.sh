#!/usr/bin/env bash
# Local PostgreSQL for development: cluster in ./.pgdata, port 5432, databases `labournet` and `labournet_test`.
#
#   scripts/dev-db.sh           # init (first run) and start
#   scripts/dev-db.sh stop      # stop the server
#   scripts/dev-db.sh status
#
# Works with any PostgreSQL 14+ install. Set PG_BIN if the binaries are not on PATH
# (default: /usr/lib/postgresql/16/bin when it exists). When run as root (containers), the server
# runs as the `postgres` OS user, because postgres refuses to start as root.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGDATA="${PGDATA:-$ROOT/.pgdata}"
PORT="${PGPORT:-5432}"
PG_BIN="${PG_BIN:-}"
if [ -z "$PG_BIN" ] && [ -d /usr/lib/postgresql/16/bin ]; then PG_BIN=/usr/lib/postgresql/16/bin; fi
bin() { if [ -n "$PG_BIN" ]; then echo "$PG_BIN/$1"; else echo "$1"; fi; }

as_pg() {
  if [ "$(id -u)" = "0" ]; then
    # `runuser` needs the data dir to be reachable by the postgres user.
    runuser -u postgres -- "$@"
  else
    "$@"
  fi
}

cmd="${1:-start}"

if [ "$cmd" = "stop" ]; then
  as_pg "$(bin pg_ctl)" -D "$PGDATA" stop -m fast || true
  exit 0
fi
if [ "$cmd" = "status" ]; then
  as_pg "$(bin pg_ctl)" -D "$PGDATA" status || true
  exit 0
fi

if [ ! -f "$PGDATA/PG_VERSION" ]; then
  echo "Initialising cluster in $PGDATA"
  mkdir -p "$PGDATA"
  if [ "$(id -u)" = "0" ]; then
    chown postgres:postgres "$PGDATA"
    # The postgres user must be able to traverse the parent directories.
    d="$PGDATA"; while [ "$d" != "/" ]; do chmod o+x "$d" 2>/dev/null || true; d="$(dirname "$d")"; done
  fi
  as_pg "$(bin initdb)" -D "$PGDATA" -U postgres --auth=trust --encoding=UTF8 --locale=C.UTF-8 >/dev/null
fi

if ! as_pg "$(bin pg_isready)" -q -h 127.0.0.1 -p "$PORT"; then
  echo "Starting PostgreSQL on port $PORT"
  as_pg "$(bin pg_ctl)" -D "$PGDATA" -o "-p $PORT -k /tmp -c listen_addresses=127.0.0.1" \
    -l "$PGDATA/server.log" -w start >/dev/null
fi

for db in labournet labournet_test; do
  exists="$(as_pg "$(bin psql)" -h 127.0.0.1 -p "$PORT" -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$db'")"
  if [ "$exists" != "1" ]; then
    as_pg "$(bin psql)" -h 127.0.0.1 -p "$PORT" -U postgres -qc "CREATE DATABASE $db"
    echo "Created database $db"
  fi
done
echo "PostgreSQL ready: postgresql://postgres:postgres@127.0.0.1:$PORT/labournet"
