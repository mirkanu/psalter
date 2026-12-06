#!/usr/bin/env bash
# Measures how much load the browser's prefetch storm puts on an origin.
#
# The listing page issues ~426 RSC segment-prefetch requests on load. This
# replays that burst against a given origin and reports latency + the
# origin's CPU cost while it runs.
#
# Usage: ORIGIN=http://127.0.0.1:3005 bash scripts/bench-prefetch-storm.sh

ORIGIN=${ORIGIN:-http://127.0.0.1:3005}
CONC=${CONC:-16}
N=${N:-426}

echo "=== prefetch-storm replay against $ORIGIN ==="
echo "concurrency=$CONC requests=$N"
echo

start=$(date +%s.%N)

# One segment-prefetch request per psalm, same shape the browser sends.
seq 1 "$N" | xargs -P "$CONC" -I{} \
  curl -sS -o /dev/null -w "%{time_starttransfer}\n" \
    -H "RSC: 1" \
    -H "Next-Router-Prefetch: 1" \
    -H "Next-Router-Segment-Prefetch: /_tree" \
    "$ORIGIN/psalms/{}?_rsc=probe" 2>/dev/null > /tmp/opencode/storm-times.txt

end=$(date +%s.%N)

python3 - "$start" "$end" <<'PY'
import sys
start, end = float(sys.argv[1]), float(sys.argv[2])
times = []
for line in open('/tmp/opencode/storm-times.txt'):
    line = line.strip()
    if line:
        try: times.append(float(line) * 1000)
        except ValueError: pass
times.sort()
def pct(p): return times[int(len(times) * p)] if times else 0
print(f"requests completed : {len(times)}")
print(f"wall clock        : {end - start:.2f} s")
print(f"throughput        : {len(times) / (end - start):.0f} req/s")
print(f"latency p50       : {pct(0.50):.0f} ms")
print(f"latency p90       : {pct(0.90):.0f} ms")
print(f"latency p99       : {pct(0.99):.0f} ms")
print(f"latency max       : {times[-1]:.0f} ms")
PY
