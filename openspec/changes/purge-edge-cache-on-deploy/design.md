# Design

## Context

See `proposal.md` — Why.

The mechanics that shape the approach, all verified live on 2026-12-06:

- **The edge caches HTML for a year.** The Cloudflare cache rule for the T2 families sets `edge_ttl` to `31536000` with `mode: override_origin`, so the edge holds the response for a year regardless of what the origin says. The origin's own header for `/psalms/:id/study` is `public, s-maxage=31536000, stale-while-revalidate=604800`.

- **HTML references its JS chunks by content hash.** Turbopack hashes each chunk into its filename (`04ntysiwuy5p1.js`). Every deploy changes those hashes, because the source changed. Measured: the previous build's `study.html` referenced 21 chunk URLs, and **all 21** were absent from the live build after the swap.

- **The build slot is swapped, then the server restarts.** `scripts/deploy.sh` builds into the slot that is not live, writes the new slot to `data/live-dist-dir`, then runs `pm2 restart psalter`. `scripts/start-with-db-wait.sh` reads `data/live-dist-dir` **at process start** and exports it as `PSALTER_DIST_DIR`. So the running server keeps serving the previous build for the whole gap between the slot swap and the restart.

- **The origin can report which build it is serving.** `/api/build-version` returns `{ "buildId": ... }` read from the live slot's `BUILD_ID` file (`src/lib/build-id.ts`), and is served with `Cache-Control: private, max-age=0, must-revalidate` so it is never itself cached. It needs no authentication. This is what makes a runtime "is the new build live?" check possible.

- **The credential exists and is already in place.** `PSALTER_CF_CACHE_PURGE_TOKEN` — a Cloudflare API token whose only permission group is **Cache Purge** (`com.cloudflare.api.account.zone_cache_purge`), scoped to the `gsdlabs.dev` zone (`6c322a054d869df9450e4c99e8d4d4a8`). It is in Doppler (project `pi-gsdlabs-dev`, config `dev`) and on the production host in `/home/services/.env.production`. Verified: DNS reads and writes, zone settings writes, cache-rule reads and writes, and token management are all **refused** (403); only the purge succeeds.

- **The VPS has `python3`, `node`, `jq` and `curl`.** No `python` (2).

## Goals / Non-Goals

**Goals:**
- A deploy leaves no edge entry that predates it.
- The purge cannot happen against an origin that is still serving the old build.
- A failed purge is visible, and points at the manual command.
- The purge cannot affect any other hostname on the zone.
- The credential value never reaches a log, a transcript, or the process list.
- The purge can be run on its own, without a build.

**Non-Goals:**
- Changing the caching posture itself. The year-long `s-maxage` is a deliberate decision recorded in `docs/research/cache-tactics.md` §"Things deliberately not cached"; this change does not revisit it.
- The browser cache. See `proposal.md` — Out of scope.
- Purging the whole zone.
- Adding a rollback mechanism for the edge. See Risks.
- Any change to the application, its routes, or its data.

## Decisions

### The purge runs after the PM2 restart, and only after the new build is confirmed live

**Chosen:** purge after `pm2 restart psalter`, after a health check, and after a check that `/api/build-version` reports the newly built `BUILD_ID`.

**Rationale:** the server's build slot is read at process start, so the origin keeps serving the previous build until the restart. A purge placed before the restart would empty the edge and then let the next visitor's request re-cache the *previous* build's HTML — the exact stale-entry problem, just created later and left in place. Purging after the restart means the next request re-caches the *new* build's HTML.

The build-id check is what makes this ordering safe rather than merely likely. A restart that silently failed, or a `pm2 restart` that returned before the server was listening on the new slot, would otherwise be purged against an origin still serving the old build — the purge would then actively *create* the stale entry it was meant to remove. `/api/build-version` reports the build the running server actually has open, so it is the direct answer to that question. `next.config.ts` and `src/lib/build-id.ts` both read the slot through `PSALTER_DIST_DIR`, so the endpoint and the served HTML cannot disagree.

**Alternative considered:** check the health endpoint only (`curl -s -o /dev/null -w '%{http_code}'`). Rejected — it proves the origin answers, not that it is serving the *new* build, and `curl` without `-f` exits 0 on a 500, so it cannot fail the deploy either. The build-id check answers the question that actually matters.

**Alternative considered:** purge inside `start-with-db-wait.sh`, before `exec npm run start`. Rejected — that couples the server's startup to a network call to a third party, and a slow or failing Cloudflare API would then delay or block the server's startup.

**Alternative considered:** purge before the swap as well. Rejected — the pre-purge does nothing useful (the origin still serves the old build, so it is re-cached immediately) and widens the window in which the edge is empty and the origin is on the old build.

### A separate script for the purge, called from `deploy.sh`

**Chosen:** `scripts/purge-edge-cache.sh`, called by `scripts/deploy.sh` after the restart.

**Rationale:** the purge is needed in two situations — as a deploy step, and by hand when something has gone wrong. A standalone script serves both; inlining the logic in `deploy.sh` would make the manual path a copy of a block of shell inside a 130-line script. It also keeps the deploy script readable: the deploy script's job is to swap a slot and restart a process.

**Alternative considered:** inline it in `deploy.sh` only. Rejected — no manual path, and the spec requires one.

### The script is bash + `curl`, reading the token from the environment

**Chosen:** bash, using `curl` against the Cloudflare API, with the token taken from `PSALTER_CF_CACHE_PURGE_TOKEN` in the environment.

**Rationale:** the deploy script is bash and the whole `scripts/` directory is bash or node; matching it means no new toolchain. `curl` is present on the VPS and in every environment the script will run in.

**Alternative considered:** node/TypeScript, to match `src/`. Rejected — the script is not part of the Next.js bundle, `next build` type-checks `scripts/` (so a TS script is a build-time liability for no benefit), and the deploy path on the VPS is already bash.

**Alternative considered:** python3. Rejected — bash + curl is one less dependency than python3 + urllib, and the response parsing is a single boolean.

### The token is passed to `curl` on stdin, never on the command line

**Chosen:** the Authorization header is fed to `curl --config -` on standard input, so the token never appears in `curl`'s argument vector.

**Rationale:** `curl -H "Authorization: Bearer $TOKEN"` puts the token in the process's `argv`, where any user on the host can read it with `ps`. Measured on this box:

```
$ curl -s -o /dev/null --max-time 30 -H "Authorization: Bearer SECRET" http://10.255.255.1/ &
$ ps -o args= -p <pid>
curl -s -o /dev/null --max-time 30 -H Authorization: Bearer SECRET http://10.255.255.1/
```

With the header on stdin, the same `ps` shows only:

```
$ printf 'header = "Authorization: Bearer %s"\n' "$TOKEN" | curl -s -o /dev/null --config - &
$ ps -o args= -p <pid>
curl -s -o /dev/null --config -
```

The request body is not a secret, so it can stay on the command line; only the header moves.

**Alternative considered:** `curl -H @file` with the header in a file. Rejected — that writes the secret to disk, which is worse than leaving it in the environment.

### The script fails loudly and names the manual command

**Chosen:** on any failure the script prints what went wrong, names the command that purges by hand, and exits non-zero. `deploy.sh` propagates that exit status, and the deploy's success message is printed only after the purge has succeeded.

**Rationale:** the failure mode is invisible from the outside — the site is up, the pages are edge-cached from before the deploy, and every one of those visitors gets an error boundary. A deploy that exits 0 with that state is a lie. The manual command is printed because the most likely reason for the failure is a transient network problem, and re-running one command is the right response.

**Alternative considered:** warn and continue. Rejected — a deploy that leaves the site broken at the edge must not report success.

### The purge is prefix-scoped to the psalter hostname

**Chosen:** `purge_cache` with `{"prefixes": ["psalter.gsdlabs.dev/"]}` against the `gsdlabs.dev` zone.

**Rationale:** the prefix form targets one hostname. Three API details, all verified live, because each cost a retry:

- The prefix must **not** carry a URI scheme. `https://psalter.gsdlabs.dev/` is rejected with code 1119 ("URI scheme provided in prefix ... URI schemes must not be provided"). `psalter.gsdlabs.dev/` is accepted.
- `purge_everything` and `files`/`tags`/`hosts`/`prefixes` are mutually exclusive. Sending `purge_everything: false` alongside `prefixes` is rejected with code 1092, whose message names all four mutually exclusive keys.
- The request must not set `purge_everything` at all, even to `false`.

**Alternative considered:** `{"hosts": ["psalter.gsdlabs.dev"]}`. Rejected — the prefix form is already verified working with this exact token, and prefix scoping is what the ticket specifies.

**Alternative considered:** `purge_everything`. Rejected — it would drop the cache for every other hostname on the zone.

### The zone id is a constant in the script, with the token

**Chosen:** the zone id `6c322a054d869df9450e4c99e8d4d4a8` is a constant in the script.

**Rationale:** the token is already scoped to exactly that zone, so a second value that could drift from it adds a way to be wrong. The script's zone and its credential's zone must agree; hard-coding one keeps that obvious. The hostname is also a constant, for the same reason.

**Alternative considered:** look the zone up by name at runtime (`GET /zones?name=gsdlabs.dev`). Rejected — it is a second API call, a second failure mode, and a second place for the zone to be wrong, in exchange for avoiding a constant.

### The credential is read from the environment, never from a file or a command line

**Chosen:** the script requires `PSALTER_CF_CACHE_PURGE_TOKEN` in the environment and fails with a clear message if it is absent.

**Rationale:** the global contract is explicit — a credential is never read out of a file, echoed, or put on a command line, because every one of those lands it in a transcript. The environment is the one path that does not. On the production host the value arrives because `/home/services/.env.production` is sourced with `set -a`, exactly as `scripts/start-with-db-wait.sh` does; the deploy script must do the same sourcing, because it runs the purge in its own shell rather than inside the server's.

**Alternative considered:** the script reads `/home/services/.env.production` itself and greps the value out. Rejected — that is exactly "read a credential out of a file", and the grep would put it in the script's own process table.

### The credential's grant is stated as what it can and cannot do, not as a permission name

**Chosen:** the requirement is that the credential can purge and cannot modify anything.

**Rationale:** the token's permission group list is exactly `Cache Purge`, but Cloudflare grants a zone-scoped token an implicit read on that zone alongside it — `GET /zones/{id}` and `GET /zones` succeed with this token. That is Cloudflare's model, not a choice made here, and a fresh token minted with the same single permission group behaves identically. What matters operationally is the write surface, and that is genuinely empty: DNS read, DNS write, zone settings write, cache-rule read, cache-rule write and token management are all refused. The requirement is therefore written as "cannot modify", which is true and verifiable, rather than "grants no other permission", which is not.

**Alternative considered:** require a credential that grants literally one permission and nothing else. Rejected — Cloudflare's own API does not offer that for a zone-scoped purge token, so the requirement would be unsatisfiable.

## Risks / Trade-offs

- **A deploy now depends on a third-party API being reachable.** → The purge runs *after* the build, the restart and the build-id check, so the deploy has already succeeded by the time it can fail. The site is live and correct at the origin when the purge fails; only the edge is stale, and the failure prints the manual command. The blast radius of a Cloudflare outage is "the edge serves stale HTML until someone re-runs one command", not "the deploy does not happen".

- **The purge is a cache-buster, not a guarantee.** → Between the restart and the purge there is a short window in which the edge can still serve pre-deploy HTML. It is short (the purge runs immediately after the health check and the build-id check) and self-correcting on the next request once the purge lands. The alternative — purging before the restart — has the same window *and* can re-cache the old build, which is strictly worse.

- **A rollback does not roll back the edge.** → The two slots alternate, so the previous build's files stay on disk, but the edge holds HTML referencing the *current* build's chunks. Rolling the app back leaves the edge pointing at chunks the rolled-back build does not have. This is not fixed here; it is stated because it is a real consequence of the design. The mitigation available today is to purge by hand after a rollback, which the standalone script provides.

- **The purge needs a credential the deploy path did not previously require.** → `PSALTER_CF_CACHE_PURGE_TOKEN` must be present in the environment of whatever runs `deploy.sh`. It is already on the production host. If it is missing, the script fails with a message naming the variable rather than silently skipping — a silently skipped purge is the bug this change exists to fix.

- **The year-long `s-maxage` is still a year long.** → This change makes the edge consistent after a deploy; it does not make the edge fresh when content changes. A psalm's study page edited in the database stays stale at the edge for up to a year. That is a content-freshness question, separate from deploy correctness, and it is recorded in psalter issue #151 rather than solved here.

- **The browser cache still holds the same pre-deploy HTML.** → The cache rule sets `browser_ttl` to a year, which the origin never asked for, so a returning visitor's browser can hold the same stale HTML and hit the same dead chunks. The edge purge does not reach it. Tracked as the `deploy/browser-cache-revalidation` change; the fix is to stop the browser caching these documents for a year, which the origin's own `must-revalidate` on some routes already does — but the cache rule's `override_origin` browser TTL overwrites it, so the rule itself has to change.
