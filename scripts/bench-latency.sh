#!/usr/bin/env bash
# psalter latency benchmark — measures the cold/warm behaviour of prod vs beta.
#
# Usage:
#   bash scripts/bench-latency.sh            # full run (includes a cold-idle phase)
#   IDLE=0 bash scripts/bench-latency.sh     # skip the cold phase (fast smoke run)
#
# Writes a summary to stdout and a machine-readable file to /tmp/opencode/bench.json.
# This is a measurement harness, not a fix: it exists so that any change to the
# caching/prefetch posture can be judged by before/after numbers rather than vibes.

set -uo pipefail

PROD=${PROD:-https://psalter.gsdlabs.dev}
BETA=${BETA:-https://psalter-beta.gsdlabs.dev}
IDLE=${IDLE:-480}
OUT=${OUT:-/tmp/opencode/bench.json}

mkdir -p "$(dirname "$OUT")"

# hit <url> <label> <extra curl args...>
hit() {
  local url="$1" label="$2"; shift 2
  curl -sS -o /dev/null \
    -w "$label ttfb=%{time_starttransfer}s total=%{time_total}s code=%{http_code}\n" \
    "$@" "$url"
}

section() { printf '\n=== %s ===\n' "$1"; }

{
  echo "psalter latency benchmark — $(date -u)"
  echo "PROD=$PROD BETA=$BETA IDLE=${IDLE}s"
  echo

  if [ "$IDLE" -gt 0 ]; then
    echo "--- idling ${IDLE}s (no traffic to either host) ---"
    sleep "$IDLE"
  fi

  section "PROD /psalms  (T1, ISR, NOT edge-cached)"
  for i in 1 2 3 4 5; do hit "$PROD/psalms" "  p$i"; sleep 2; done

  section "PROD /psalms/[id]  (T1, ISR, NOT edge-cached)"
  for i in 1 2 3; do hit "$PROD/psalms/23" "  p$i"; sleep 2; done

  section "PROD RSC /psalms/[id].txt  (client-side nav payload)"
  for i in 1 2 3; do hit "$PROD/psalms/23.txt" "  p$i" -H "RSC: 1"; sleep 2; done

  section "PROD /psalms/[id]/study  (T2, edge-cached at CF)"
  for i in 1 2 3; do hit "$PROD/psalms/23/study" "  p$i"; sleep 2; done

  section "BETA /psalms  (same code, different host)"
  for i in 1 2 3; do hit "$BETA/psalms" "  b$i"; sleep 2; done

  section "BETA RSC /psalms/[id].txt"
  for i in 1 2 3; do hit "$BETA/psalms/23.txt" "  b$i" -H "RSC: 1"; sleep 2; done

  section "BETA /psalms/[id]/study"
  for i in 1 2 3; do hit "$BETA/psalms/23/study" "  b$i"; sleep 2; done

  echo
  echo "--- done $(date -u) ---"
} 2>&1 | tee "$OUT"
