# Tasks

## 1. The purge script

- [x] 1.1 Create `scripts/purge-edge-cache.sh` — bash, executable, `set -euo pipefail`. It reads `PSALTER_CF_CACHE_PURGE_TOKEN` from the environment; if unset it prints a message naming the variable and exits non-zero. It calls `POST /zones/6c322a054d869df9450e4c99e8d4d4a8/purge_cache` with the body `{"prefixes":["psalter.gsdlabs.dev/"]}` and an `Authorization: Bearer` header. It parses the response for `"success":true` and prints only the outcome — never the token. Verify: run it with the token in the environment and confirm it reports success; confirm the printed output and the process's own command line contain no part of the token value.

- [x] 1.2 Pass the Authorization header to `curl` on **standard input** (`curl --config -`), not as a `-H` argument, so the token never enters the process's argument vector. Verify: start the purge against a non-routable address in the background, and while it runs check `ps -o args= -p <pid>` — the output must not contain the token. Record the observed output in the PR.

- [x] 1.3 Make the script's failure path explicit: on a non-2xx HTTP status or a `"success":false` body, print what failed, print the command that purges by hand, and exit non-zero. Verify: point the script at a deliberately wrong zone id and confirm it exits non-zero, names the failure, and still prints no part of the token. The wrong zone id is supplied by editing the constant temporarily, or by a test-only environment override — say which in the PR.

- [x] 1.4 Give the script a `--help` flag that documents the two API constraints that cost a retry each — the prefix must not carry a URI scheme (code 1119), and `purge_everything` cannot be combined with `files`/`tags`/`hosts`/`prefixes` (code 1092) — so the next person does not rediscover them. Verify: run it with `--help` and confirm both constraints are stated, including `tags` among the mutually exclusive keys.

## 2. Wiring the purge into the deploy

- [x] 2.1 Source the credential into the deploy script's environment the same way `scripts/start-with-db-wait.sh` does — source `/home/services/.env.production` then the project `.env`, with `set -a`, wrapped so a malformed file cannot kill the deploy under `set -e`. The order matters and must match the server's: shared secrets first, project `.env` second, so project-local values override shared ones. Verify: `bash -n scripts/deploy.sh` passes, and the token is exported in the deploy shell without appearing in any output.

- [x] 2.2 After `pm2 restart psalter` and the health check, assert that the origin is serving the newly built build: fetch `http://localhost:3005/api/build-version` and compare its `buildId` to the `BUILD_ID` of the slot just built. If they differ, abort the deploy with a message saying the new build is not live, and **do not purge**. Verify: read the final script end to end and confirm the comparison is against the newly built slot's `BUILD_ID` and not a hard-coded value.

- [x] 2.3 Call `scripts/purge-edge-cache.sh` from `scripts/deploy.sh` after that assertion, and propagate its exit status so a failed purge fails the deploy. Move the deploy's success message (`deployed BUILD_ID=...`) to **after** the purge, so a deploy that failed to purge never prints a success line. Update the `[1/3]`/`[2/3]`/`[3/3]` step labels to include the new steps. Verify: read the final script end to end and confirm the purge call comes after the restart, after the health check and after the build-id assertion, and that the success message is the last thing printed.

- [x] 2.4 Make the deploy's own health check able to fail: `curl` without `-f` exits 0 on a 500, so add `-f` (or an explicit status check) to the existing `curl -s -o /dev/null -w 'local HTTP %{http_code}\n' http://localhost:3005/`. Verify: point the check at a URL that returns 500 and confirm it exits non-zero.

- [x] 2.5 On a purge failure, the deploy's message must state that the new build is live but the edge cache is stale, and name the manual command (`bash scripts/purge-edge-cache.sh`). Verify: the string appears in the script, and the command it names is the script itself.

## 3. Verification against the live site

- [x] 3.1 Confirm the credential is present in the environment the deploy runs in — `PSALTER_CF_CACHE_PURGE_TOKEN` in `/home/services/.env.production` on the production host — and that the value in that file matches the one in Doppler. Compare hashes, never the values. Verify: the two sha256 hashes are equal.

- [x] 3.2 Run the purge script by hand against the production zone and confirm the edge cache is emptied for the psalter hostname. Verify: after the purge, `cf-cache-status` for a previously cached T2 path reports `MISS` rather than `HIT`.

- [x] 3.3 Confirm the purge is scoped to the psalter hostname and touches nothing else on the zone. No other hostname on `gsdlabs.dev` is edge-cached for HTML, so there is no `HIT` control to observe; instead, assert the scope at the source: the purge request body names only `psalter.gsdlabs.dev/`, and the zone's other hostnames continue to respond normally after the purge. Verify: read the request body the script sends and confirm it contains exactly one prefix, the psalter one; and confirm `kidai.gsdlabs.dev` and `umami.gsdlabs.dev` still return their normal responses afterwards.

- [x] 3.4 Prove the fix end to end by deploying and checking the edge: prime the edge with a T2 page, deploy, then confirm the page renders (not the "Could not load this psalm" error boundary) and that no `ChunkLoadError` appears in the browser console. Verify: the study page's rendered text matches the beta preview's for the same psalm, and the console error count is zero.

  **Verified against the canonical hostname, 2026-12-13.** The edge was
  primed with `/psalms/9/study` at `cf-cache-status: HIT`, serving
  `data-build-id="BTE99_vARwT8t2Rmy-J_3"`. A production deploy then ran and
  its log shows the purge step succeeding against `psalter.cprc.co.uk/`,
  producing a new build `so5XvyCCHtCe9OOWvO0zu`. The first fetch after the
  purge reported `cf-cache-status: MISS` and served the **new** build id —
  the primed HTML was gone from the edge.

  In a real browser the study page renders with the correct title, contains
  no "Could not load this psalm", and the rendered text matches the beta
  preview's for the same psalm exactly (normalised whitespace). The console
  error count is zero, and no response 400s.

- [x] 3.5 Prove the ordering claim, not just the purge. Confirm that a purge performed **before** the server restart would re-cache the old build: with the server still on the old slot, purge, then request a T2 page and check that the edge's cached copy still references the old build's chunks. Verify: the edge's cached HTML for that path names a chunk that is absent from the new build, which is the state the ordering rule exists to prevent.

## 4. Documentation

- [x] 4.1 Update `AGENTS.md`'s deployment section to say that a deploy purges the Cloudflare edge cache, and why: the edge caches T2 HTML for a year and it references content-hashed JS chunks that a slot swap replaces. Record that the purge runs after the restart and after the build-id assertion, and why that order matters. Verify: the section names the purge and the ordering reason.

- [x] 4.2 Update `docs/research/cache-tactics.md` to record the deploy-time purge as part of the invalidation contract for edge-cached T2 routes, alongside the `s-maxage` decision it already documents. The purge belongs in the **§2.4 invalidation contract** (the binding list of what invalidates a cached page) and in **§7 acceptance checks** — not in a new "Cloudflare HTML caching" section, which does not exist. The phrase appears once in the file, as a bolded bullet inside **§6 "What is *not* in scope (and why)"**, and that bullet is the one to amend. Verify: §2.4 and §7 both mention the deploy-time purge, and the §6 bullet no longer claims the edge is not cached for HTML.

- [x] 4.3 Correct the `PSALTER_CF_CACHE_PURGE_TOKEN` row in `box-infra`'s `secrets-index.md`. It exists already; its current text says the token is "Not on the VPS yet" and that the purge step "is still unimplemented". Both are now wrong: the token is on the production host and its hash matches Doppler. Record its scope (Cache Purge permission group only, one zone) and the fact that it cannot modify the zone — DNS, settings, cache rules and token management are all refused — while noting that Cloudflare grants an implicit zone read alongside a zone-scoped purge permission. Verify: the row no longer claims the token is absent, and names the scope.

## Workflow follow-up

- Not part of this change, tracked separately in psalter issue #151: the edge cache holds T2 HTML for up to a year with no way to invalidate it when the *content* changes rather than the code. A psalm's study page edited in the database stays stale at the edge. That is a content-freshness question, not a deploy-correctness one, and it is not solved here.
- Not part of this change: a rollback of the app does not roll back the edge. Rolling back leaves the edge pointing at chunks the rolled-back build does not have. The manual purge is the available mitigation today.
- Not part of this change, tracked as the `deploy/browser-cache-revalidation` change: the browser holds the same pre-deploy HTML, because the cache rule sets `browser_ttl` to a year and `override_origin` overwrites the origin's own `must-revalidate`. The edge purge does not reach the browser cache.

## Retargeted by `psalter-canonical-domain`

The psalter's canonical hostname moved from `psalter.gsdlabs.dev` to
`psalter.cprc.co.uk` (2026-12-13). The purge's target follows it: the script
now posts to the `cprc.co.uk` zone (`ca30892f5443fae70f0f86e75639af8f`) with
the body `{"prefixes":["psalter.cprc.co.uk/"]}`, and reads the credential
`PSALTER_CF_CPRC_CACHE_PURGE_TOKEN`. The credential minted for the
`gsdlabs.dev` zone (`PSALTER_CF_CACHE_PURGE_TOKEN`) cannot purge the new
zone and is no longer used by the script.

The tasks above are left as written: they record what was done for the
`gsdlabs.dev` zone at the time, and the `psalter-canonical-domain` change
records the retarget.
