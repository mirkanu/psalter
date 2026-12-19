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
- `deploy/browser-cache-revalidation`: the browser does not serve a cached copy of a psalter document that predates the build currently live on the server. (The capability path was `deployment/…` when this change was written on 2026-12-06; it was moved under `deploy/` on 2026-12-19 to sit beside the `deploy/edge-cache-invalidation` spec it complements — the edge half of the same problem.)

### Modified Capabilities

None.

## Impact

- **The Cloudflare cache ruleset** for the **`cprc.co.uk` zone** — ruleset `d647a62eeca84215bf5eda2cd9a6335a`, named *psalter cache settings* — the seven rules that match `psalter.cprc.co.uk` on the T2 route families (`/explore/messianic`, `/tunes/`, `/explore/authors/`, `/explore/topics/`, `/explore/naves/`, `/psalms/*/study`, `/psalms/*/sing`). Their `browser_ttl` changes; their `edge_ttl` does not.
  - **This proposal originally named the `gsdlabs.dev` zone, and that was out of date.** The psalter's canonical hostname moved to `psalter.cprc.co.uk` on 2026-12-13, and the rules moved with it: the `cprc.co.uk` ruleset's `last_updated` is `2026-12-13T10:05:33Z`, the hour of the cutover. The `gsdlabs.dev` zone's only zone-level cache-settings ruleset belongs to another tenant (`Cache HTML pages on debates.gsdlabs.dev`), so the psalter's preview on `psalter-beta.gsdlabs.dev` carries no year-long browser caching and needs no change.
- **`docs/research/cache-tactics.md`** — §6's "Cloudflare HTML caching" bullet and §2.4's invalidation contract both need to record that the browser's copy is revalidated, and why.
- **`AGENTS.md`** — the deployment section notes two things the purge does not fix; this closes one of them.
- **No application code changes.** The origin already sends `Cache-Control: public, s-maxage=31536000, stale-while-revalidate=604800` — a shared-cache header with no `max-age`, which is Next.js's intent: the CDN caches it, the browser revalidates it. The cache rule's `browser_ttl` was overriding that intent.

## Outcome

**The change was applied on 2026-12-19.** The seven psalter rules now carry
`browser_ttl: {"mode": "respect_origin"}` instead of
`{"default": 31536000, "mode": "override_origin"}`. `edge_ttl` is untouched on every
rule, `cache` is untouched, and the eighth rule — `/precent/*/sing/`, `cache: false`,
`browser_ttl: bypass` — was not modified.

**Why `respect_origin` and not the alternatives.** Three candidates were available:
`{"mode": "bypass"}` (the browser caches nothing at all), `{"default": 0,
"mode": "override_origin"}` (a zero freshness lifetime, so every navigation
revalidates), and `{"mode": "respect_origin"}` (the browser follows the origin's own
header). The origin's header is already correct — `s-maxage` for the shared cache, no
`max-age` for the browser — so `respect_origin` gives exactly the intended behaviour
and nothing more: the browser has no freshness lifetime of its own, and revalidates.

**What was measured, on the live site, in a real Chromium** (`Network.responseReceived`
reports `fromDiskCache` directly):

| | `Cache-Control` the browser receives | Second visit, after navigating away |
|---|---|---|
| **Before** — `browser_ttl: override_origin 31536000` | `public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=604800` | **`fromDiskCache: true`** — the browser served the year-old document without asking the server |
| **After** — `browser_ttl: respect_origin` | `public, s-maxage=31536000, stale-while-revalidate=604800` | **`fromDiskCache: false`** — the browser revalidated, and the copy it used is the current build's |

The A/B was run on the same URL (`/explore/topics/faith`) by setting the old value
back, measuring, and setting the new value again — so the difference is the rule and
nothing else.

**The edge kept its warm path throughout:** `cf-cache-status: HIT` before and after,
and `edge_ttl` is byte-identical on all seven rules.

**The other hostname on the zone was not touched.** Every rule in the ruleset —
including the precenting one — carries `http.host eq "psalter.cprc.co.uk"`, so no
rule matches the apex `cprc.co.uk` or `www.cprc.co.uk`. The apex's own response
(`cache-control: max-age=7200`, `cf-cache-status: DYNAMIC`) is unchanged.

**Credential:** the change was made with `PSALTER_CF_CPRC_CACHE_RULES_TOKEN`, a
Cloudflare API token holding **Cache Settings Read + Write** on the `cprc.co.uk` zone
only — minted 2026-12-19 for exactly this purpose. The credential that existed before
it, `PSALTER_CF_CPRC_CACHE_PURGE_TOKEN`, holds **Cache Purge** only and cannot read
the ruleset at all (`GET /zones/{id}/rulesets` → 401).

## Out of scope

- **The edge TTL for content changes.** A psalm's study page edited in the database stays stale at the edge for up to a year, until the next deploy. That is a separate question and it is not about deploys.
- **The precenting view.** `/precent/*/sing/` already has `cache: false` and `browser_ttl: bypass` — it is per-user and must not be cached at all.
- **The other projects on the zone.** The ruleset is shared; only the seven psalter rules are touched.
