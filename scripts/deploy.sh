#!/usr/bin/env bash
#
# Zero-downtime production deploy for the psalter.
#
# WHY THIS EXISTS
#   `next build` wipes and rewrites its output directory (the "distDir") from
#   scratch. When that is the same directory the running server is serving
#   from, the live server loses its route manifests and every dynamic route
#   starts returning 500 with:
#
#       InvariantError: The client reference manifest for route
#       "/precent/[id]" does not exist. This is a bug in Next.js.
#
#   A build takes ~15 minutes on this VPS, so every deploy was a ~15 minute
#   outage. That is exactly how the site went down on 2026-11-08, when a
#   production build was run against the live `.next` directory.
#
# HOW IT WORKS
#   Two dist directories are used alternately: `.next` and `.next-build`.
#
#     * The build always writes to the slot that is NOT live, so the running
#       server's files are never touched.
#     * Next preserves the `cache/` subdirectory of a distDir across builds
#       (next/dist/build/index.js excludes /^(cache|dev|lock)/ from the
#       distDir wipe), so each slot keeps a warm Turbopack cache.
#     * After a successful build the server is restarted with
#       PSALTER_DIST_DIR pointing at the newly built slot. The runtime
#       distDir then matches the one recorded in that build's
#       required-server-files.json, which is what Next.js expects.
#     * The previously live slot stays on disk as the rollback target; the
#       next deploy overwrites it.
#
# USAGE
#   bash scripts/deploy.sh
#
# PREREQUISITE
#   The change must already be committed. scripts/capture-deploy-info.ts
#   reads HEAD at build start, so building before committing stamps the
#   wrong commit into the admin footer.

set -euo pipefail
cd "$(dirname "$0")/.."

SLOT_A='.next'
SLOT_B='.next-build'
LIVE_FILE='data/live-dist-dir'

live=''
if [ -f "$LIVE_FILE" ]; then
  live="$(tr -d '[:space:]' < "$LIVE_FILE")"
fi

case "$live" in
  "$SLOT_A") build_slot="$SLOT_B" ;;
  "$SLOT_B") build_slot="$SLOT_A" ;;
  # No live-slot file yet (fresh checkout): `.next` is what the server is
  # serving today, so build into the other slot and leave it untouched.
  *)        build_slot="$SLOT_B"; live="$SLOT_A" ;;
esac

echo "=== psalter deploy ==="
echo "live slot : $live"
echo "build slot: $build_slot"
echo "HEAD      : $(git rev-parse --short HEAD) $(git log -1 --format=%s)"
echo

# Keep the previous deploy metadata so a failed build cannot leave the live
# server reporting a commit that was never deployed. `next build`'s prebuild
# hook rewrites BOTH files before the compile starts, so both are snapshotted:
#   - data/deploy-info.json       read by /api/deploy-info on every request
#   - src/generated/build-info.json  baked into the client bundle
DEPLOY_INFO='data/deploy-info.json'
CLIENT_INFO='src/generated/build-info.json'
DEPLOY_INFO_PREV='data/deploy-info.json.prev'
CLIENT_INFO_PREV='src/generated/build-info.json.prev'

snapshot_metadata() {
  [ -f "$DEPLOY_INFO" ] && cp "$DEPLOY_INFO" "$DEPLOY_INFO_PREV" || true
  [ -f "$CLIENT_INFO" ] && cp "$CLIENT_INFO" "$CLIENT_INFO_PREV" || true
}

restore_metadata() {
  [ -f "$DEPLOY_INFO_PREV" ] && mv "$DEPLOY_INFO_PREV" "$DEPLOY_INFO" || true
  [ -f "$CLIENT_INFO_PREV" ] && mv "$CLIENT_INFO_PREV" "$CLIENT_INFO" || true
}

# A build killed with SIGKILL cannot be trapped, but the .prev snapshots
# survive on disk — restore with:
#   mv data/deploy-info.json.prev data/deploy-info.json
#   mv src/generated/build-info.json.prev src/generated/build-info.json
trap 'echo; echo "interrupted — restoring deploy metadata"; restore_metadata; exit 130' INT TERM

snapshot_metadata

echo "[1/5] building into $build_slot"
# Seed the target slot's build cache from the live slot's. Next preserves the
# `cache/` subdirectory of a distDir across builds, so a seeded slot compiles
# from the same warm cache the live slot has been using.
if [ ! -d "$build_slot/cache" ] && [ -d "$live/cache" ]; then
  mkdir -p "$build_slot"
  cp -a "$live/cache" "$build_slot/cache"
fi

# …and then throw away the seeded *data* cache. Next's file-system cache keeps
# two different things under `cache/`: the compile cache (Turbopack's, worth
# keeping warm — a cold build costs minutes) and the data cache
# (`cache/fetch-cache`, which holds the rows a query returned — NOT worth
# keeping across a deploy).
#
# Without this, a database change does NOT reach the site on a redeploy, which
# is the opposite of what the project guide says. The seeded entry for
# `fetchAllTunes` survived the deploy of 2026-12-13 with the pre-backfill
# rows still in it, and the build prerendered /tunes from them: the "In PRCA
# Psalter" and "Famous Hymn" filters both returned zero results on a fresh
# deploy, exactly as they had before the backfill.
#
# So: keep the compile cache, drop the data cache. The build then reads the
# database afresh, which is what a deploy after a data change must do.
rm -rf "$build_slot/cache/fetch-cache"

# NOTE: the build runs inside `if !` on purpose. Under `set -e` a bare
# failing command aborts the script immediately, which would skip the
# metadata restore below and leave the live server reporting a commit that
# was never deployed.
if ! PSALTER_DIST_DIR="$build_slot" NEXT_TELEMETRY_DISABLED=1 npm run build; then
  echo
  echo "BUILD FAILED — the live server was not touched."
  restore_metadata
  exit 1
fi

if [ ! -f "$build_slot/BUILD_ID" ]; then
  echo
  echo "BUILD FAILED — no $build_slot/BUILD_ID. The live server was not touched."
  restore_metadata
  exit 1
fi
rm -f "$DEPLOY_INFO_PREV" "$CLIENT_INFO_PREV"

echo
echo "[2/5] switching the live slot to $build_slot"
printf '%s\n' "$build_slot" > "$LIVE_FILE"

echo
echo "[3/5] restarting pm2"
pm2 restart psalter
sleep 10

echo
echo "[4/5] checking the new build is live"
# `curl` without `-f` exits 0 even on a 500, so this check would never fail
# the deploy. `-f` makes a non-2xx response an error.
if ! curl -fsS -o /dev/null -w 'local HTTP %{http_code}\n' http://localhost:3005/; then
  echo
  echo "HEALTH CHECK FAILED — the server did not answer on :3005." >&2
  echo "The live server was not touched by the purge; the edge cache still" >&2
  echo "holds whatever it held before. Investigate before deploying again." >&2
  exit 1
fi

# Confirm the origin is actually serving the build we just made, not the one it
# was serving before the restart.
#
# This matters because the purge in the next step must not run against an
# origin that is still on the old build: the edge would then re-cache the OLD
# build's HTML, which is the exact stale-entry problem the purge exists to
# fix. /api/build-version reports the BUILD_ID of the slot the running server
# has open (src/lib/build-id.ts reads it through PSALTER_DIST_DIR), so it
# answers that question directly. It needs no auth and is never cached.
new_build_id="$(cat "$build_slot/BUILD_ID")"
# `|| true` so that a failed request reaches the explicit check below and
# prints its message, rather than aborting the script on the raw curl error.
live_build_id="$(curl -fsS http://localhost:3005/api/build-version 2>/dev/null \
  | sed -n 's/.*"buildId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' || true)"

if [ "$live_build_id" != "$new_build_id" ]; then
  echo
  echo "THE NEW BUILD IS NOT LIVE — not purging the edge cache." >&2
  echo "  built:   $new_build_id" >&2
  echo "  serving: ${live_build_id:-<none>}" >&2
  echo "The server is still on the previous build. Purging now would let the" >&2
  echo "edge re-cache the previous build's HTML, which is the bug this step" >&2
  echo "exists to prevent." >&2
  exit 1
fi
echo "serving BUILD_ID=$live_build_id"

echo
echo "[5/5] purging the Cloudflare edge cache"
# The edge caches the T2 route families for a year, and that HTML references
# its JS chunks by content hash. A slot swap replaces those chunks, so the
# edge must be emptied or it serves HTML whose chunks 404 and the visitor
# gets the error boundary instead of the psalm.
#
# scripts/purge-edge-cache.sh reads PSALTER_CF_CPRC_CACHE_PURGE_TOKEN from the
# environment and never puts it on a command line. Source the shared env file
# for it, in the same order start-with-db-wait.sh uses: shared secrets first,
# project .env second, so project-local values win.
set +eu
set -a
[ -f /home/services/.env.production ] && . /home/services/.env.production
[ -f "$PWD/.env" ] && . "$PWD/.env"
set +a
set -eu

if ! bash scripts/purge-edge-cache.sh; then
  echo
  echo "EDGE CACHE PURGE FAILED — the new build IS live, but the edge cache" >&2
  echo "may still hold pre-deploy HTML. Visitors whose pages were cached will" >&2
  echo "see the error boundary until it is purged. Purge it by hand with:" >&2
  echo "  bash scripts/purge-edge-cache.sh" >&2
  exit 1
fi

echo
echo "deployed BUILD_ID=$new_build_id from $build_slot"
