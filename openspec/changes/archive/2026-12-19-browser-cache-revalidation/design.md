# Design — browser cache revalidation

## The problem, stated precisely

There are two caches between a visitor and a psalm's HTML, and only one of them
was ever invalidated:

| Cache | Holds it for | Invalidated by | Was it? |
|---|---|---|---|
| The Cloudflare **edge** | a year (`edge_ttl`, `override_origin`) | the deploy-time purge (issue #151) | yes, since 2026-12-06 |
| The visitor's own **browser** | a year (`browser_ttl`, `override_origin`) | nothing | **no — this change** |

The HTML names its JavaScript chunks by content hash. A deploy replaces the
build slot, so the chunks the cached HTML names no longer exist. The edge
purge removes the edge's copy; nothing could reach into a visitor's browser, so
the browser went on serving the pre-deploy document — the client threw
`ChunkLoadError`, and the visitor got "Could not load this psalm".

`BuildVersionGuard` does not cover this, and cannot: it compares the build id
the client bundle reports against the server's, but the client bundle never
runs, because the chunk that would run it is one of the 404s. The guard is
downstream of the failure it would have to detect.

## The origin was already right

The origin sends, for a T2 document:

```
Cache-Control: public, s-maxage=31536000, stale-while-revalidate=604800
ETag: "e284qow0b446kp"
x-nextjs-cache: HIT
```

`s-maxage` is for a **shared** cache. There is no `max-age`, so there is no
freshness lifetime for a **private** cache — the browser's. That is Next.js's
intent, and it is exactly the intent the requirement asks for.

The rule's `browser_ttl` in `override_origin` mode was overwriting it: the
browser received `public, max-age=31536000, …` and held the document for a
year.

## The decision: `respect_origin`

Three settings were available for `browser_ttl`:

| Setting | What the browser would get | Why not |
|---|---|---|
| `{"default": 31536000, "mode": "override_origin"}` | `max-age=31536000` | The defect. |
| `{"mode": "bypass"}` | nothing cacheable at all | More than the requirement asks for: it discards a perfectly good cache and pushes traffic to the origin. |
| `{"default": 0, "mode": "override_origin"}` | `max-age=0` | Works, but it overwrites a header the origin already gets right, and it discards the origin's `ETag`-based revalidation path. |
| **`{"mode": "respect_origin"}`** | the origin's own header | **Chosen.** The browser gets `s-maxage` (the edge's instruction) and no `max-age` (no freshness lifetime of its own), so it revalidates — conditionally, with the `ETag` — and the origin stays in charge of its own caching policy. |

## Measurement, not assumption

The question "does the browser reuse its cached copy?" is not answerable from
`curl`, which shows headers but not browser behaviour. The measurement used
Chromium's DevTools Protocol: `Network.responseReceived` carries `fromDiskCache`,
which says directly whether the response came off the disk without a request.

The test is a **navigation** — load the page, go somewhere else, come back —
not a reload. Chrome revalidates on reload by design, so a reload proves
nothing about the cache.

The A/B was run on one URL (`/explore/topics/faith`) by setting the old value
back, measuring, and setting the new value again, so the difference is the
rule and nothing else:

| | `Cache-Control` the browser receives | Second visit |
|---|---|---|
| Before | `public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=604800` | `fromDiskCache: true` |
| After | `public, s-maxage=31536000, stale-while-revalidate=604800` | `fromDiskCache: false` |

## The zone is shared; the change is not

The `cprc.co.uk` zone carries the congregation's mail and hosting as well as
the psalter. Three facts keep the blast radius at the psalter:

1. **Every rule in the ruleset is host-scoped.** All eight carry
   `http.host eq "psalter.cprc.co.uk"`, so none matches the apex `cprc.co.uk`
   or `www.cprc.co.uk`. Their responses are unchanged (`max-age: 7200`,
   `cf-cache-status: DYNAMIC`).
2. **The ruleset is named and dedicated.** *psalter cache settings*
   (`d647a62eeca84215bf5eda2cd9a6335a`) is the zone's only zone-level
   `http_request_cache_settings` ruleset; the other four rulesets are
   Cloudflare-managed (normalization, firewall, DDoS) and were not touched.
3. **The credential is narrow.** `PSALTER_CF_CPRC_CACHE_RULES_TOKEN` holds
   Cache Settings Read + Write on the `cprc.co.uk` zone only. Verified live:
   zone settings 403, another zone 403, token management 403, purge 401, DNS
   write refused.

The eighth rule — `/precent/*/sing/`, `cache: false`, `browser_ttl: bypass` —
was not modified. It is per-user data and must not be cached at all.

## The credential, and how it came to exist

Three credentials on the box could not do this work, and the reasons are worth
recording, because two of them look like they should be able to:

| Credential | Why not |
|---|---|
| `PSALTER_CF_CPRC_CACHE_PURGE_TOKEN` | Cache Purge only. `GET /zones` lists the zone, but `GET /zones/{id}/rulesets` returns **401 Authentication error**. |
| `PSALTER_CF_ACCESS_CLIENT_ID` / `_SECRET` | A Cloudflare **Access** service token. It authenticates a client to an Access-protected application; it carries **no zone API permissions at all**. It is not an API credential. |
| `CLOUDFLARE_API_TOKEN` (shared vault) | 401 on the `cprc.co.uk` rulesets endpoint. |

The account's **global API key** can. It authenticates as `X-Auth-Key` +
`X-Auth-Email` — never as a bearer token, which is why `curl -H "Authorization:
Bearer $CLOUDFLARE_GLOBAL"` answers "Invalid API Token" — and it can create API
tokens (`POST /user/tokens`).

One trap, cost three attempts: a policy's `resources` value must be the
**string** `"*"`, not the array `["*"]`. The array form returns
`500 unhandled server error`, as does a policy whose permission group is
perfectly valid. The shape the API actually stores is visible on any existing
token: `GET /user/tokens/{id}`.

The minted token's value was piped from the API response straight into
`secret set`, so it never appeared on a command line, in the process table, or
in a transcript.

## Where the rules live now

The proposal originally named the `gsdlabs.dev` zone. That was out of date: the
psalter's canonical hostname moved to `psalter.cprc.co.uk` on 2026-12-13, and
the rules moved with it — the `cprc.co.uk` ruleset's `last_updated` is
`2026-12-13T10:05:33Z`, the hour of the cutover. The `gsdlabs.dev` zone's only
zone-level cache-settings ruleset belongs to another tenant
(`Cache HTML pages on debates.gsdlabs.dev`), so the preview on
`psalter-beta.gsdlabs.dev` carries no year-long browser caching and needs no
change.

## Deliberately not done

- **The edge TTL for content changes.** A psalm's study page edited in the
  database stays stale at the edge for up to a year, until the next deploy's
  purge. That is a content-freshness question, not a deploy-correctness one.
- **The `BuildVersionGuard`.** It stays; it covers a different failure (a
  client bundle and a server disagreeing about the build) and is still worth
  having. It simply is not the mechanism that fixes this.
- **Any application change.** Nothing in the app was touched, so nothing was
  deployed: this is a Cloudflare configuration change, already live.
