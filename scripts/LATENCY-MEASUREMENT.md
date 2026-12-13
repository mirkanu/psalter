# Latency measurement harness

These scripts exist to make the cold-start latency of `psalter.cprc.co.uk`
measurable, so a fix can be judged by before/after numbers rather than by
impression. They are the tooling behind [issue #148](https://github.com/mirkanu/psalter/issues/148).

None of them write to the database, deploy, or change configuration. The only
side effect on a live host is that a request may cause Next.js to generate an
ISR cache entry under `.next/server/app/` — the same thing a normal visitor's
click does.

## Setup

The browser probes need Playwright's Chromium:

```sh
npm install -D playwright && npx playwright install chromium
```

The shell scripts need only `curl` (and `docker` for the local-DB checks).

## The two hosts

| Variable | Default | What it is |
|---|---|---|
| `PROD` | `https://psalter.cprc.co.uk` | production, on the Hetzner VPS |
| `BETA` | `https://psalter-beta.gsdlabs.dev` | the gsd-dev preview, same code, different host |

Comparing the two is the point: the preview exists precisely because it is the
same application on a host with a healthy memory budget.

## Scripts

### `bench-latency.sh`

Side-by-side cold/warm latency across the route types. The headline numbers.

```sh
bash scripts/bench-latency.sh              # full run, includes a cold phase
IDLE=0 bash scripts/bench-latency.sh       # warm only, fast
```

### `bench-origin-cold.sh`

The origin's cold cost with no browser involved — this is what separates "the
server is slow" from "the client is slow".

```sh
ORIGIN=http://127.0.0.1:3005 bash scripts/bench-origin-cold.sh   # on the VPS
ORIGIN=http://127.0.0.1:3012 bash scripts/bench-origin-cold.sh   # on gsd-dev
```

### `bench-prefetch-storm.sh`

Replays the burst of RSC prefetch requests that loading the psalm listing
issues (426 of them), at a given origin, and reports throughput and latency
percentiles.

```sh
ORIGIN=http://127.0.0.1:3005 bash scripts/bench-prefetch-storm.sh
```

### `probe-stale-cache.mjs`

The reproduction of the reported symptom: the same click, immediately after
load and after an idle gap longer than Next's 300 s client router-cache TTL.

```sh
node scripts/probe-stale-cache.mjs https://psalter.cprc.co.uk/psalms PROD 330
```

### `probe-click-during-storm.mjs`

Measures the penalty for clicking while the prefetch storm is still in flight,
against the same click once the storm has drained.

```sh
node scripts/probe-click-during-storm.mjs https://psalter.cprc.co.uk/psalms PROD
```

### `probe-prefetch.mjs`

Counts how many RSC prefetch requests a page issues, and to which targets.

```sh
node scripts/probe-prefetch.mjs https://psalter.cprc.co.uk/psalms
```

### `probe-user-flow.mjs`

End-to-end timings for the flow a visitor actually performs: load the listing,
click into a psalm, then use the in-page prev/next navigation.

```sh
node scripts/probe-user-flow.mjs https://psalter.cprc.co.uk/psalms PROD
```

### `probe-resource-timing.mjs`

Attributes page-load time to specific resource classes (document, JS, CSS,
images) using the browser's own Resource Timing API.

```sh
node scripts/probe-resource-timing.mjs https://psalter.cprc.co.uk/psalms PROD
```

### `probe-click-trace.mjs`

Per-request trace of a single navigation, with response headers — the way to
see exactly which request a click waits on and what the server answered with.

```sh
node scripts/probe-click-trace.mjs https://psalter.cprc.co.uk/psalms PROD
```

### `probe-nav-transitions.mjs`

The A/B probe for the transitions a prefetch change affects. Deterministic:
every measurement starts from the same psalm, so "next" always means the same
link and the numbers are comparable across runs.

Reports, in one JSON line: RSC requests on listing load, RSC requests on psalm
page load, `clickToPsalmMs` (listing → click a psalm tile), `nextPsalmMs`
(psalm → next psalm nav).

```sh
node scripts/probe-nav-transitions.mjs https://psalter-beta.gsdlabs.dev/psalms BASELINE
```

To compare two builds, alternate between them round by round — the numbers
drift with the host, so a single A-then-B run measures the drift as much as
the change.

#### The tap hold, and the two arms

The tap is a **real** tap: the pointer goes down and stays down for
`--tap-hold` milliseconds (default 120) before it comes up. This is not
cosmetic. Playwright's default `click()` puts `pointerdown` and `pointerup`
microseconds apart, which is faster than any human finger and gives a
tap-imminent prefetch no time to land — a measurement taken that way reports
that the prefetch does nothing when it does.

`--arm` selects the arm, and the two arms are separated **on one build** by
blocking the prefetch's route-payload request at the network layer:

| Arm | What happens to the tap-imminent prefetch |
|---|---|
| `on` | it runs |
| `off` | its route-payload request is aborted while the pointer is down, and released the instant the click commits |

That is a fair proxy for "no tap-imminent prefetch", and it keeps both arms
on the same build, the same server and the same browser session. It is not
the *same state* as a build without the prefetch: an aborted request leaves
a failed entry in the client router cache, where a build without the
prefetch leaves no entry at all. For the measurement of record, use the
two-build harness below.

```sh
# both arms, 9 rounds each, alternating
node scripts/probe-nav-transitions.mjs https://psalter-beta.gsdlabs.dev/psalms TAP \
  --tap-hold 120 --rounds 9 --arm both
```

Each round uses a **different** tile, so no round benefits from the previous
round's cached route payload. That is what makes the "off" arm honest.

The JSON reports two numbers per arm: `tapToPsalm` (pointerdown → the psalm
page is up, which includes the visitor's own hold) and `clickToPsalm`
(pointerup → the psalm page is up, which is the navigation the prefetch can
actually move). It also reports the route-payload requests **per signal**:
`rscDuringHold` (what the prefetch issued before the click commits) and
`rscDuringTap` (the prefetch plus whatever the navigation itself needed).

#### The two-build harness (`probe-tap-prefetch-arms.mjs`)

The measurement of record for the tap-imminent prefetch. It alternates
between **two preview slots** — one built with the prefetch, one built
without it — round by round, swapping which slot the preview unit serves.
Both arms then run on the same box, the same server, the same browser and
the same page, and the only difference is whether the build contains the
primitive.

```sh
node scripts/probe-tap-prefetch-arms.mjs \
  --rounds 9 --tap-hold 120 \
  --with-slot .next-preview-a --without-slot .next-preview-b
```

#### The measured result (2026-12-13, issue #150)

Two builds, nine rounds each, alternating, 120 ms tap hold, on the beta
preview (`https://psalter-beta.gsdlabs.dev/psalms`), 390 × 844 viewport:

| | with the prefetch | without it (master build) |
|---|---|---|
| **click → psalm, median** | **66 ms** | **161 ms** |
| samples (ms) | 61, 115, 67, 33, 140, 67, 66, 46, 51 | 220, 235, 360, 134, 161, 177, 136, 140, 161 |
| route-payload requests, listing load | 0 | 0 |
| requests during the hold (the prefetch) | 2 | 0 |
| requests during the tap, total | 2 | 1 |

Reading it:

- **The navigation is 95 ms faster** (161 → 66 ms median), and it is back at
  the pre-#149 baseline of 93 ms — in fact below it.
- **The storm stays gone.** The listing load issues **0** route-payload
  requests in both arms. Nothing is prefetched until a visitor signals it.
- **The prefetch's payload is reused, not duplicated.** In the "with" arm the
  tap issues 2 requests in total, and both of them happened during the hold
  — the navigation added none. In the "without" arm the navigation issues
  1 request of its own. The 2 requests are the two segments of the full
  route payload (`kind: 'full'`), both for the tapped tile's route.
- The two arms are the *same server* on the same box; only the build
  differs. The `off` arm of `probe-nav-transitions.mjs` remains as a cheap
  cross-check, but the two-build harness is the measurement of record.

### `probe-prefetch-shape.mjs`

Breaks the prefetch storm down into its parts: how many `<Link>` elements are
on the page, how many requests the browser issues, how many are prefetches,
which route segments each one asks for, and how many distinct pages they
cover. This is how the "213 requests over 53 pages, ~4 per page" figure in
issue #148 was established.

```sh
node scripts/probe-prefetch-shape.mjs https://psalter-beta.gsdlabs.dev/psalms
```

### `probe-latency-critical-nav.mjs`

Measures only the transitions `docs/research/visitor-workflows.md` says must be
prefetched. Use it to check that a prefetch change has not left those cold.

```sh
node scripts/probe-latency-critical-nav.mjs https://psalter-beta.gsdlabs.dev/psalms
```

### `probe-smoke.mjs`

Functional check that a build is not broken: loads every public route, asserts
a 200, then clicks a psalm tile from the listing and asserts it lands on a
psalm page with real content. Also counts console errors, so a build can be
compared against the baseline for new errors rather than only for status
codes.

```sh
node scripts/probe-smoke.mjs https://psalter-beta.gsdlabs.dev BASELINE
```

## Reference numbers

Measured 2026-11-29, same code and data on both hosts:

| Measurement | prod | beta |
|---|---|---|
| origin, warm request | 10 ms | 10 ms |
| origin, first request after 330 s idle | 3735 ms | — |
| client click, warm router cache | 143 ms | 98 ms |
| client click, after 330 s idle | 2284 ms | 345 ms |
| click while prefetch storm in flight | 1132 ms | 223 ms |
| click after storm drained | 36 ms | 41 ms |
| prefetch storm (426 reqs) wall clock | 36.4 s | 10.3 s |
| prefetch storm p99 | 4562 ms | 878 ms |

Measured 2026-12-06, on the beta preview alone, with three prebuilt slots
alternated round by round to cancel drift, warm-up pass discarded, n=9 per arm
(see PR #149):

| Measurement | baseline | prefetch off | prefetch off + nav opt-in |
|---|---|---|---|
| RSC requests, listing load | 213 | 0 | 0 |
| RSC requests, psalm page load | 13 | 0 | 4 |
| click → psalm (median) | 93 ms | 119 ms | 140 ms |
| psalm → next psalm (median) | 57 ms | 66 ms | 52 ms |

## A note on the onboarding tour

The browser probes set the tour's localStorage flags so they measure latency
rather than the tour. `OnboardingTour` renders a `fixed inset-0 z-[200]
pointer-events-auto` overlay that intercepts clicks across the whole viewport,
including the psalm tiles — so on a first visit the first click on a psalm
lands on the overlay and does nothing. That is a separate defect from the
latency, but it makes the "several clicks" symptom worse for anyone who has
not seen the tour.
