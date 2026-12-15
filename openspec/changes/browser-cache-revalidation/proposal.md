# Proposal

## Why

Issue #151 fixed the **edge** half of the deploy problem: after a deploy, the Cloudflare edge no longer serves pre-deploy HTML, because `scripts/deploy.sh` purges it once the origin is serving the new build.

The **browser** half is still open, and it is the half a visitor actually experiences.

The Cloudflare cache rule for the psalter's T2 route families sets both `edge_ttl` and `browser_ttl` to a year with `mode: override_origin`. The edge TTL is now covered by the deploy purge. The browser TTL is not: the visitor's own browser holds the pre-deploy HTML for a year, and serves it straight from disk cache without asking anyone. The document references its JavaScript chunks by content hash; a deploy replaces those chunks; the old chunk URLs 404; the client throws `ChunkLoadError`; and the visitor gets the error boundary instead of the psalm.

This is not hypothetical. It was observed live on 2026-12-06 during the PR #149 deploy: serving the previous build's real `study.html` to Chromium produced a `ChunkLoadError` and left `lastSeenBuildId` null.

The existing `BuildVersionGuard` does **not** cover it. The guard compares the build id the client bundle reports against the one the server reports — but the client bundle never runs, because the chunk that would run it is one of the 404s. The guard is downstream of the failure it would have to detect.

## What Changes

- The Cloudflare cache rule for the psalter's T2 route families stops telling the browser to hold those documents for a year. The browser revalidates the document before using a cached copy, so a cached document can never outlive the build that produced it.
- The **edge** TTL is not changed by this. The edge's year-long TTL is covered by the deploy-time purge (issue #151), and shortening it would trade away the warm path for nothing.

This is a Cloudflare configuration change, not an application change. The application already sends the right headers; the cache rule was overriding them.

## Capabilities

### New Capabilities
- `deployment/browser-cache-revalidation`: the browser does not serve a cached copy of a psalter document that predates the build currently live on the server.

### Modified Capabilities

None.

## Impact

- **The Cloudflare cache ruleset** for the `gsdlabs.dev` zone — the seven rules that match `psalter.gsdlabs.dev` on the T2 route families (`/explore/messianic`, `/tunes/`, `/explore/authors/`, `/explore/topics/`, `/explore/naves/`, `/psalms/*/study`, `/psalms/*/sing`). Their `browser_ttl` changes; their `edge_ttl` does not.
- **`docs/research/cache-tactics.md`** — §6's "Cloudflare HTML caching" bullet and §2.4's invalidation contract both need to record that the browser's copy is revalidated, and why.
- **`AGENTS.md`** — the deployment section notes two things the purge does not fix; this closes one of them.
- **No application code changes.** The origin already sends `Cache-Control: public, s-maxage=31536000, stale-while-revalidate=604800` — a shared-cache header with no `max-age`, which is Next.js's intent: the CDN caches it, the browser revalidates it. The cache rule's `browser_ttl` was overriding that intent.

## Out of scope

- **The edge TTL for content changes.** A psalm's study page edited in the database stays stale at the edge for up to a year, until the next deploy. That is a separate question and it is not about deploys.
- **The precenting view.** `/precent/*/sing/` already has `cache: false` and `browser_ttl: bypass` — it is per-user and must not be cached at all.
- **The other projects on the zone.** The ruleset is shared; only the seven psalter rules are touched.
