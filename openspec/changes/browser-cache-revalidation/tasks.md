# Tasks — browser cache revalidation

## 1. Establish the current state

- [ ] 1.1 Record the exact `browser_ttl` of every rule in the zone's `http_request_cache_settings` ruleset that matches `psalter.gsdlabs.dev`, with its rule id and expression. There are seven; `/precent/*/sing/` already has `cache: false` and `browser_ttl: bypass` and must not be touched.
- [ ] 1.2 Record what the origin actually sends for a T2 document (`Cache-Control`, `ETag`, `x-nextjs-cache`). The origin's header is what the browser *would* follow if the rule did not override it.

## 2. Establish which setting actually works

- [ ] 2.1 Test each candidate `browser_ttl` against one low-traffic production rule (`/explore/messianic`), taking a snapshot of the rule first and restoring it afterwards: `{"default": 0, "mode": "override_origin"}`, `{"mode": "bypass"}`, `{"mode": "respect_origin"}`.
- [ ] 2.2 For each candidate, record the `Cache-Control` the browser receives, and whether the browser then serves the document from its own disk cache on a second load.
- [ ] 2.3 Reject any candidate that leaves the browser able to serve a document it has not revalidated. In particular, check whether `stale-while-revalidate` survives: the origin sends `stale-while-revalidate=604800`, and a stale-while-revalidate window would let the browser serve pre-deploy HTML for seven days without asking.
- [ ] 2.4 Reject any candidate that forces a full body download on every navigation, if a revalidating candidate is available — a conditional request that the edge answers with a 304 is much cheaper than re-downloading the document on a phone.

## 3. Apply it

- [ ] 3.1 Set the chosen `browser_ttl` on all seven psalter rules. Leave `edge_ttl` exactly as it is.
- [ ] 3.2 Leave the `/precent/*/sing/` rule exactly as it is.
- [ ] 3.3 Leave every rule that does not match `psalter.gsdlabs.dev` exactly as it is. Record the before-and-after state of the whole ruleset so this is checkable.

## 4. Verify

- [ ] 4.1 Load a T2 page in Chromium, then load it again. The second load must be revalidated against the server, not served from the browser's disk cache.
- [ ] 4.2 Prove the failure mode is gone: serve the previous build's real `study.html`, and show that a browser which asks the server for it gets the current build instead of the one it cached.
- [ ] 4.3 Check the other hostnames on the zone still respond normally (kidai, umami, www, debates, prc, pi).
- [ ] 4.4 Confirm the edge still holds the document: `cf-cache-status` is `HIT` on a repeat request, and the edge TTL is unchanged.

## 5. Document

- [ ] 5.1 `docs/research/cache-tactics.md` §2.4 — record that the browser revalidates, and why the edge TTL and the browser TTL are governed by different mechanisms.
- [ ] 5.2 `docs/research/cache-tactics.md` §6 — correct the "Cloudflare HTML caching" bullet, which still reads as though the edge cache had no invalidation path.
- [ ] 5.3 `AGENTS.md` — the deployment section lists two things the purge does not fix; this closes one of them.

## 6. Ship

- [ ] 6.1 Open a GitHub issue for the browser-cache half, referencing issue #151.
- [ ] 6.2 `openspec validate --strict` passes for this change.
- [ ] 6.3 Record the before-and-after rule state, the experiment results and the verification in the pull request or the issue.
