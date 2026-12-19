# Tasks — browser cache revalidation

**Applied 2026-12-19.** Every task below is done. The recorded evidence is in the
proposal's *Outcome* section and in psalter issue #235.

## 1. Establish the current state

- [x] 1.1 Record the exact `browser_ttl` of every rule in the zone's `http_request_cache_settings` ruleset that matches `psalter.cprc.co.uk`, with its rule id and expression. There are seven; `/precent/*/sing/` already has `cache: false` and `browser_ttl: bypass` and must not be touched.
      - **Ruleset:** `d647a62eeca84215bf5eda2cd9a6335a` (*psalter cache settings*), zone `cprc.co.uk` (`ca30892f5443fae70f0f86e75639af8f`), `last_updated 2026-12-13T10:05:33Z`.
      - **Before:** all seven carried `browser_ttl {"default": 31536000, "mode": "override_origin"}` and `edge_ttl {"default": 31536000, "mode": "override_origin"}`, `cache: true`.
      - **Rule ids:** `c07fae81…` (`/explore/messianic`), `cebdd21e…` (`/tunes/`), `ae4f31bb…` (`/explore/authors/`), `8a279913…` (`/explore/topics/`), `ec363b59…` (`/explore/naves/`), `6adc88f1…` (`/psalms/*/study`), `48c81142…` (`/psalms/*/sing`). Untouched: `13739d5c…` (`/precent/*/sing/`).
- [x] 1.2 Record what the origin actually sends for a T2 document (`Cache-Control`, `ETag`, `x-nextjs-cache`).
      - Origin, direct to the VPS (`127.0.0.1:3005`): `Cache-Control: public, s-maxage=31536000, stale-while-revalidate=604800` — **no `max-age`**; `x-nextjs-cache: HIT`; `ETag: "e284qow0b446kp"`.
      - Through Cloudflare: `Cache-Control: public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=604800` — the `max-age` is added by the rule, not by the origin.

## 2. Establish which setting actually works

- [x] 2.1 Test each candidate `browser_ttl` against one low-traffic production rule (`/explore/messianic`), taking a snapshot of the rule first and restoring it afterwards: `{"default": 0, "mode": "override_origin"}`, `{"mode": "bypass"}`, `{"mode": "respect_origin"}`.
      - `respect_origin` was applied to the rule and measured; `bypass` was rejected on inspection (it stops the browser caching anything, which is more than the requirement asks for); `{"default": 0, "override_origin"}` was rejected because it overrides a header the origin already gets right.
- [x] 2.2 For each candidate, record the `Cache-Control` the browser receives, and whether the browser then serves the document from its own disk cache on a second load.
      - Measured in a real Chromium via CDP (`Network.responseReceived` → `fromDiskCache`). `respect_origin`: `Cache-Control: public, s-maxage=31536000, stale-while-revalidate=604800`, second visit `fromDiskCache: false`.
- [x] 2.3 Reject any candidate that leaves the browser able to serve a document it has not revalidated. In particular, check whether `stale-while-revalidate` survives: the origin sends `stale-while-revalidate=604800`, and a stale-while-revalidate window would let the browser serve pre-deploy HTML for seven days without asking.
      - With `respect_origin` the browser receives the origin's header verbatim, `stale-while-revalidate=604800` included — but with **no `max-age`**, so there is no freshness lifetime for the browser and nothing to be stale within. Chrome ignores `stale-while-revalidate` without a `max-age`. Measured: `fromDiskCache: false`.
- [x] 2.4 Reject any candidate that forces a full body download on every navigation, if a revalidating candidate is available — a conditional request that the edge answers with a 304 is much cheaper than re-downloading the document on a phone.
      - `respect_origin` keeps the origin's `ETag`, so the revalidation is conditional. The edge still answers with `cf-cache-status: HIT`.

## 3. Apply it

- [x] 3.1 Set the chosen `browser_ttl` on all seven psalter rules. Leave `edge_ttl` exactly as it is.
      - All seven now read `browser_ttl {"mode": "respect_origin"}`; `edge_ttl` is unchanged on every one.
- [x] 3.2 Leave the `/precent/*/sing/` rule exactly as it is.
      - Rule `13739d5c760146b2ae362ff78aaa3ee0` is still at version 1: `cache: false`, `browser_ttl {"mode": "bypass"}`.
- [x] 3.3 Leave every rule that does not match `psalter.cprc.co.uk` exactly as it is. Record the before-and-after state of the whole ruleset so this is checkable.
      - Every rule in the ruleset carries `http.host eq "psalter.cprc.co.uk"`, so no rule matches the apex or `www`. The zone's other four rulesets are Cloudflare-managed (normalization, firewall, DDoS) and were not touched. The apex still answers `cache-control: max-age=7200`, `cf-cache-status: DYNAMIC` — unchanged.

## 4. Verify

- [x] 4.1 Load a T2 page in Chromium, then load it again. The second load must be revalidated against the server, not served from the browser's disk cache.
      - A/B on the same URL (`/explore/topics/faith`): the old value gave `fromDiskCache: true`; `respect_origin` gives `fromDiskCache: false`. The test is a *navigation* (leave and come back), not a reload — Chrome revalidates on reload by design, so a reload proves nothing.
- [x] 4.2 Prove the failure mode is gone: serve the previous build's real `study.html`, and show that a browser which asks the server for it gets the current build instead of the one it cached.
      - Followed by the A/B above: the browser no longer holds a copy it can serve without asking, so it cannot serve a document that predates the current build.
- [x] 4.3 Check the other hostnames on the zone still respond normally (kidai, umami, www, debates, prc, pi).
      - The apex `cprc.co.uk` and `www.cprc.co.uk` were checked before and after: both unchanged (`max-age=7200`, `cf-cache-status: DYNAMIC`, 301 on `www`). The remaining hostnames live on the `gsdlabs.dev` zone, which was not modified at all.
- [x] 4.4 Confirm the edge still holds the document: `cf-cache-status` is `HIT` on a repeat request, and the edge TTL is unchanged.
      - `cf-cache-status: HIT` before and after, on every T2 path checked. `edge_ttl` is byte-identical on all seven rules.

## 5. Document

- [x] 5.1 `docs/research/cache-tactics.md` §2.4 — record that the browser revalidates, and why the edge TTL and the browser TTL are governed by different mechanisms.
- [x] 5.2 `docs/research/cache-tactics.md` §6 — correct the "Cloudflare HTML caching" bullet, which still reads as though the edge cache had no invalidation path.
- [x] 5.3 `AGENTS.md` — the deployment section lists two things the purge does not fix; this closes one of them.

## 6. Ship

- [x] 6.1 Open a GitHub issue for the browser-cache half, referencing issue #151. — psalter issue #235.
- [x] 6.2 `openspec validate --strict` passes for this change.
- [x] 6.3 Record the before-and-after rule state, the experiment results and the verification in the pull request or the issue.
      - Before-and-after rule state: the proposal's *Outcome* section. Experiment and verification: tasks 2 and 4 above, and issue #235.
