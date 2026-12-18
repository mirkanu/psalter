#!/usr/bin/env bash
# check-db-compose.sh — assert the committed compose file's database port
# binding and env-file path.
#
# Both are load-bearing and both fail silently when they are wrong:
#
#   * A wildcard port binding publishes the database on every interface of the
#     host. Docker publishes ports ahead of ufw, so the firewall does not save
#     you. The database must be bound to loopback.
#
#   * The env file is where the container's POSTGRES_PASSWORD comes from. On a
#     non-empty volume the stored password wins, so a host that comes up with
#     the wrong env file does not fail — it comes up with the old password,
#     and the nightly backup fails silently. See issue #134.
#
# Usage: bash scripts/check-db-compose.sh [path/to/docker-compose.yml]
# Exits 0 when the file is correct, 1 otherwise.

set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FILE="${1:-docker-compose.yml}"
case "$FILE" in
  /*) ;;
  *) FILE="$REPO_ROOT/$FILE" ;;
esac

fail() {
  echo "check-db-compose: FAIL — $*" >&2
  exit 1
}

[ -f "$FILE" ] || fail "no compose file at '$FILE'"

# 1. The database port must be bound to loopback.
if ! grep -qE '^\s*-\s*"127\.0\.0\.1:5435:5432"\s*$' "$FILE"; then
  fail "the database port is not bound to loopback; expected \"127.0.0.1:5435:5432\" in $FILE"
fi

# A wildcard or bare port mapping for the database is the failure this script
# exists to catch, so it is checked independently of the loopback line.
if grep -qE '^\s*-\s*"?5435:5432"?\s*$' "$FILE"; then
  fail "the database port is published on every interface of the host"
fi

# 2. The env file must be the interpolated form, defaulting to the production
#    path — never the development box's local .env.
if ! grep -qF 'env_file: ${PSALTER_DB_ENV_FILE:-/home/services/.env.production}' "$FILE"; then
  fail "the env_file path is not '\${PSALTER_DB_ENV_FILE:-/home/services/.env.production}' in $FILE"
fi

if grep -qE '^\s*env_file:\s*\.env\s*$' "$FILE"; then
  fail "the env_file path names the development box's local .env"
fi

echo "check-db-compose: OK — loopback bind and explicit env path in $FILE"
