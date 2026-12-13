#!/usr/bin/env bash
#
# Purge the Cloudflare edge cache for the psalter hostname.
#
# WHY THIS EXISTS
#   The Cloudflare cache rule for the psalter's T2 route families (now on
#   the cprc.co.uk zone) sets
#   `edge_ttl` to a year with `mode: override_origin`, so the edge holds the
#   HTML for a year no matter what the origin sends. That HTML references its
#   JavaScript chunks by content hash, and a deploy replaces the build slot,
#   so the chunks it names no longer exist. A visitor whose page was cached
#   before the deploy is then served HTML whose chunks 404, the client throws
#   ChunkLoadError, and the page renders the error boundary instead of the
#   psalm.
#
#   This script empties that cache. `scripts/deploy.sh` calls it after the
#   server is restarted on the new build.
#
# USAGE
#   PSALTER_CF_CPRC_CACHE_PURGE_TOKEN=<token> bash scripts/purge-edge-cache.sh
#
#   On the production host the token is in the shared environment file, so:
#     set -a; . /home/services/.env.production; set +a
#     bash scripts/purge-edge-cache.sh
#
# CREDENTIAL HANDLING
#   The token is read from the environment and never from a file, never echoed,
#   and never placed on a command line. The Authorization header is passed to
#   curl on standard input via `curl --config -`, because `curl -H "..."`
#   would put the token in curl's argument vector, where any user on the host
#   can read it with `ps`.
#
#   The request body is not a secret, so it stays on the command line.
#
# API CONSTRAINTS (each of these cost a live retry to discover)
#   * The prefix must NOT carry a URI scheme. "https://psalter.cprc.co.uk/"
#     is rejected with code 1119 ("URI scheme provided in prefix ... URI
#     schemes must not be provided"). "psalter.cprc.co.uk/" is accepted.
#   * "purge_everything" cannot be combined with "files", "tags", "hosts" or
#     "prefixes" - the request is rejected with code 1092 ("Request cannot
#     contain \"purge_everything\" and any of \"files\", \"tags\", \"hosts\" or
#     \"prefixes\""). Do not send "purge_everything" at all, not even false.

set -euo pipefail

# The zone this script purges. It is a constant, and it MUST match the zone the
# token is scoped to: the script's zone and its credential's zone have to
# agree, and hard-coding one keeps that obvious.
#
# This is the CPRC zone, which owns the psalter's canonical hostname
# `psalter.cprc.co.uk`. It was the `gsdlabs.dev` zone while the psalter was
# served on `psalter.gsdlabs.dev`.
ZONE_ID='ca30892f5443fae70f0f86e75639af8f'

# The hostname prefix to purge. Scoped to psalter on purpose: purging the
# whole zone would drop the cache for every other project on it, and this
# zone also carries the congregation's mail and hosting.
CACHE_PREFIX='psalter.cprc.co.uk/'

API_URL="https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/purge_cache"

usage() {
  cat <<'HELP'
Purge the Cloudflare edge cache for the psalter hostname.

Usage:
  PSALTER_CF_CPRC_CACHE_PURGE_TOKEN=<token> bash scripts/purge-edge-cache.sh
  bash scripts/purge-edge-cache.sh --help

What it does:
  POST /zones/<zone>/purge_cache  with  {"prefixes":["psalter.cprc.co.uk/"]}

  Only the psalter hostname is purged. The zone's other hostnames are not
  touched - and this zone also carries the congregation's mail and hosting.
  "purge_everything" is never used.

Environment:
  PSALTER_CF_CPRC_CACHE_PURGE_TOKEN
                                Required. A Cloudflare API token whose only
                                permission group is Cache Purge, scoped to the
                                cprc.co.uk zone. It is never printed, and it
                                is passed to curl on stdin rather than on the
                                command line.

Exit status:
  0  the cache was purged
  1  the purge failed, or the token was missing

To purge by hand on the production host:
  set -a; . /home/services/.env.production; set +a
  bash scripts/purge-edge-cache.sh

API constraints worth knowing:
  * The prefix must not carry a URI scheme - "https://psalter.cprc.co.uk/"
    is rejected with code 1119.
  * "purge_everything" cannot be combined with "files", "tags", "hosts" or
    "prefixes" - the request is rejected with code 1092. Do not send
    "purge_everything" at all, not even false.
HELP
}

case "${1:-}" in
  --help|-h)
    usage
    exit 0
    ;;
  '')
    ;;
  *)
    echo "purge-edge-cache.sh: unknown argument '$1'" >&2
    echo "Try 'bash scripts/purge-edge-cache.sh --help'." >&2
    exit 1
    ;;
esac

TOKEN="${PSALTER_CF_CPRC_CACHE_PURGE_TOKEN:-}"
if [ -z "$TOKEN" ]; then
  echo "purge-edge-cache.sh: PSALTER_CF_CPRC_CACHE_PURGE_TOKEN is not set." >&2
  echo "  It must hold a Cloudflare API token with the Cache Purge permission" >&2
  echo "  for the cprc.co.uk zone. See --help." >&2
  exit 1
fi

# The request body. Not a secret, so it is passed on the command line.
REQUEST_BODY="{\"prefixes\":[\"${CACHE_PREFIX}\"]}"

# The Authorization header goes to curl on stdin. `curl --config -` reads its
# config from standard input, so the token never appears in any process's
# argument vector - only `curl --config -` is visible in `ps`.
#
# `printf` here is the bash builtin, so the token never reaches an argv either.
# (Verified against production on 2026-12-06: after a live purge, no entry in
# /proc/*/cmdline contained the token.)
#
# curl's -w writes the status code after a newline; the body is everything
# before it.
#
# The pipeline is guarded rather than bare: under `set -e` a failing curl
# would abort the script with curl's own exit code (6, 7, 28, ...) and none of
# the message below, and the documented exit status for a failed purge is 1.
if ! response="$(
  printf 'header = "Authorization: Bearer %s"\nheader = "Content-Type: application/json"\n' "$TOKEN" \
    | curl --config - \
        --silent --show-error \
        --request POST \
        --data "$REQUEST_BODY" \
        --write-out '\n%{http_code}' \
        "$API_URL"
)"; then
  echo "purge-edge-cache.sh: the Cloudflare API could not be reached." >&2
  echo "  The new build is live, but the edge cache may still hold pre-deploy HTML." >&2
  echo "  Purge it by hand with:" >&2
  echo "    bash scripts/purge-edge-cache.sh" >&2
  exit 1
fi

http_status="${response##*$'\n'}"
body="${response%$'\n'*}"

if [ -z "$http_status" ] || [ -z "$body" ]; then
  echo "purge-edge-cache.sh: the Cloudflare API returned no response." >&2
  echo "  The new build is live, but the edge cache may still hold pre-deploy HTML." >&2
  echo "  Purge it by hand with:" >&2
  echo "    bash scripts/purge-edge-cache.sh" >&2
  exit 1
fi

# A non-2xx status means the request itself was refused. A 2xx status with
# success:false means the API accepted the request and refused the operation.
if [ "${http_status:0:1}" != '2' ]; then
  echo "purge-edge-cache.sh: the Cloudflare API returned HTTP ${http_status}." >&2
  echo "  Response: ${body}" >&2
  echo "  The new build is live, but the edge cache may still hold pre-deploy HTML." >&2
  echo "  Purge it by hand with:" >&2
  echo "    bash scripts/purge-edge-cache.sh" >&2
  exit 1
fi

case "$body" in
  *'"success":true'*)
    echo "purged the Cloudflare edge cache for ${CACHE_PREFIX}"
    exit 0
    ;;
  *)
    echo "purge-edge-cache.sh: the Cloudflare API did not report success." >&2
    echo "  Response: ${body}" >&2
    echo "  The new build is live, but the edge cache may still hold pre-deploy HTML." >&2
    echo "  Purge it by hand with:" >&2
    echo "    bash scripts/purge-edge-cache.sh" >&2
    exit 1
    ;;
esac
