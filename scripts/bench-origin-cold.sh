#!/usr/bin/env bash
# Isolates the ORIGIN-side cost of a cold request from the browser-side cost.
#
# The browser test showed a click 330 s after load takes ~2.3 s on prod while
# the same click 2 s after load takes ~0.14 s. This measures the origin alone
# over the same idle gap, so the two can be separated.
#
# Usage: bash scripts/bench-origin-cold.sh [origin-url] [idle-seconds]

ORIGIN=${ORIGIN:-http://127.0.0.1:3005}
IDLE=${IDLE:-330}
PATH_=${PATH_:-/psalms/23}

echo "=== origin cold-path bench against $ORIGIN$PATH_ ==="
echo "idle ${IDLE}s"

# Warm the origin first.
curl -sS -o /dev/null "$ORIGIN$PATH_"

echo "--- warm baseline (5 requests) ---"
for i in 1 2 3 4 5; do
  curl -sS -o /dev/null -w "  warm$i ttfb=%{time_starttransfer}s\n" "$ORIGIN$PATH_"
done

echo "--- idling ${IDLE}s ---"
sleep "$IDLE"

echo "--- first request after idle ---"
curl -sS -o /dev/null -w "  COLD ttfb=%{time_starttransfer}s\n" "$ORIGIN$PATH_"
echo "--- second ---"
curl -sS -o /dev/null -w "  warm ttfb=%{time_starttransfer}s\n" "$ORIGIN$PATH_"
echo "--- third ---"
curl -sS -o /dev/null -w "  warm ttfb=%{time_starttransfer}s\n" "$ORIGIN$PATH_"

echo "--- and the RSC payload the browser actually waits on ---"
curl -sS -o /dev/null -w "  cold RSC ttfb=%{time_starttransfer}s\n" -H "RSC: 1" "$ORIGIN$PATH_.txt"
curl -sS -o /dev/null -w "  warm RSC ttfb=%{time_starttransfer}s\n" -H "RSC: 1" "$ORIGIN$PATH_.txt"
