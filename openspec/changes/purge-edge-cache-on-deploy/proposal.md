# Proposal

## Why

Every production deploy breaks every page Cloudflare has cached at the edge. The site's T2 path globs (`/psalms/:id/study`, `/tunes/:slug`, `/explore/{authors,topics,naves,messianic}`) emit `s-maxage=31536000`, so the edge holds HTML for a year — and that HTML references its JS chunks by content hash. A deploy replaces the build slot, so those chunks no longer exist in the live slot, the chunk request 404s, the client throws `ChunkLoadError`, and the page renders the error boundary instead of the psalm.

This was observed live on 2026-12-06 during the deploy of PR #149: `/psalms/23/study` rendered "Could not load this psalm. Try again." The stale edge entry had `age: 20766` (cached before the deploy) and referenced a chunk that existed only in the old `.next` slot.

## What Changes

- `scripts/deploy.sh` purges the Cloudflare edge cache for `psalter.gsdlabs.dev/` after the server is restarted on the new build, so the edge cannot serve HTML that points into the build slot that is no longer live.
- The purge uses `PSALTER_CF_CACHE_PURGE_TOKEN`, a credential whose only permission group is **Cache Purge** on the `gsdlabs.dev` zone. It is already in Doppler and already on the production host's `/home/services/.env.production`.
- The purge runs **after** the server restart. The server reads its build slot from `data/live-dist-dir` at process start, so it keeps serving the previous build until PM2 restarts it — purging earlier would let the edge re-cache the previous build's HTML, which is the bug being fixed.
- The purge is **fail-loud**: if it fails, the deploy fails. A deploy that silently leaves a stale edge cache is worse than one that stops and says so, because the site would be up while serving an error boundary to every visitor whose page was cached.
- The purge is **prefix-scoped** to the psalter hostname. `purge_everything` on the `gsdlabs.dev` zone would drop the cache for every other hostname on it.
- The purge is **verifiable against the running build**, not just a request that returned 200: before purging, the deploy asserts that the origin reports the newly built `BUILD_ID`.

No user-visible behaviour changes. The only difference is that edge-cached pages keep working across a deploy instead of breaking.

## Capabilities

### New Capabilities
- `deploy/edge-cache-invalidation`: the production deploy must leave the Cloudflare edge cache for the psalter hostname consistent with the build slot that is live, so no visitor is served HTML that references chunks the live build does not contain.

### Modified Capabilities

None. This project has no existing specs; `openspec/specs/` is empty.

## Out of scope

- **The browser cache.** The Cloudflare cache rule for these routes sets `browser_ttl` to a year, which the origin never asked for, so a returning visitor's browser can hold the same pre-deploy HTML. The edge purge does not reach it. This is tracked separately as the `deploy/browser-cache-revalidation` change; the behaviour it must achieve is recorded there, not here.
- **Content freshness.** The edge holds T2 HTML for up to a year, so a psalm's study content edited in the database stays stale at the edge until a purge. That is a content-freshness question, not a deploy-correctness one, and it is recorded in psalter issue #151.
- **A rollback mechanism for the edge.** Rolling the app back leaves the edge pointing at chunks the rolled-back build does not have. The manual purge is the mitigation.

## Impact

- **`scripts/deploy.sh`** — gains a purge step after the server restart, a build-id assertion before it, and the failure handling for it.
- **A new script** for the purge itself, so the deploy script stays readable and the purge can be run by hand when something has gone wrong.
- **`PSALTER_CF_CACHE_PURGE_TOKEN`** — a credential whose only permission group is Cache Purge on one zone. It cannot modify the zone: DNS writes, zone settings writes, cache-rule writes and token management are all refused (verified live). Cloudflare grants zone *read* implicitly alongside a zone-scoped Cache Purge permission, so the token can read zone metadata it cannot change.
- **The Cloudflare zone `gsdlabs.dev`** — its cache for the psalter hostname is purged at the end of each deploy. Nothing else on the zone is touched.
- **No change to the app**, its routes, or its data.
