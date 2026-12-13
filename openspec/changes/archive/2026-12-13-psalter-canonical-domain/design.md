# Design

## Context

See `proposal.md` — Why.

The mechanics that shape the approach, all verified live on 2026-12-11 and
2026-12-13:

- **Two Cloudflare accounts are involved.** `cprc.co.uk` (zone
  `ca30892f5443fae70f0f86e75639af8f`) is in account
  `924a2960b5b79016566750a1ed975d8f` ("Angusnmarystewart@tiscali.co.uk's
  Account"). The tunnel, the R2 bucket, the `gsdlabs.dev` zone and the deploy
  credentials are in account `04bc84539b1073de92780f3c7568d273`. The
  operator holds an **accepted *Administrator*** membership in the first
  account — not Super Administrator — which grants full account access and
  subscription editing, but not membership management or the billing profile.
  Verified: DNS create/update/delete on the zone succeeds, zone settings
  writes succeed, cache-rule writes succeed, and the account's members,
  roles, tunnels and workers-script listings are readable.

- **The old site is a proxied A record.** `psalter.cprc.co.uk` → `35.158.87.123`
  (an EC2 in eu-central-1), proxied, serving the Softr site. The live
  `psalter.gsdlabs.dev` resolves to Cloudflare's edge and reaches the Hetzner
  VPS through the `gsdlabs-production` tunnel (`093489ad-5644-4b42-a6c6-32c45c244fed`),
  whose ingress maps `psalter.gsdlabs.dev` to `http://127.0.0.1:3005`.

- **The tunnel runs on the VPS as `gsd-tunnel.service`**, running
  `cloudflared --config /home/claude/.cloudflare-tunnel/config.yml tunnel run`
  as the `claude` user, with a `credentials-file` beside it. The config is
  `0600` and owned by `claude`.

- **The cache rules live in the `gsdlabs.dev` zone**, in the
  `http_request_cache_settings` phase, as nine custom rules. Eight set
  `edge_ttl` and `browser_ttl` to 31536000 with `mode: override_origin`, for
  `/tunes/`, `/explore/authors/`, `/explore/topics/`, `/explore/naves/`,
  `/explore/messianic`, `/psalms/*/study`, `/psalms/*/sing`; the ninth
  bypasses the cache entirely for `/precent/*/sing/` ("per-user mutable
  data — never edge-cache"). Every one of the nine is conditioned on
  `http.host eq "psalter.gsdlabs.dev"`. The `cprc.co.uk` zone has **no**
  `http_request_cache_settings` entrypoint at all.

- **The purge script is a constant-pair.** `scripts/purge-edge-cache.sh`
  hard-codes `ZONE_ID='6c322a054d869df9450e4c99e8d4d4a8'` and
  `CACHE_PREFIX='psalter.gsdlabs.dev/'`, and its credential
  (`PSALTER_CF_CACHE_PURGE_TOKEN`) is scoped to the `gsdlabs.dev` zone. The
  script's zone and its credential's zone must agree, which is why both are
  constants in the same file.

- **The application is host-aware in three places.** `metadataBase` in
  `src/app/layout.tsx` is `https://psalter.gsdlabs.dev`;
  `DEFAULT_SITE_BASE_URL` in `src/lib/changelog-email.ts` is the same;
  Better Auth's `baseURL` and its single-entry `trustedOrigins` list come
  from `BETTER_AUTH_URL`. The Umami script is loaded from `n.gsdlabs.dev`
  with `data-website-id` from `NEXT_PUBLIC_PSALTER_UMAMI_WEBSITE_ID`, so the
  website id is what ties analytics to a hostname. R2 images are served from
  `cdn.psalter.gsdlabs.dev` (a separate custom domain on the `gsdlabs.dev`
  zone) and the Resend sender is `psalter@mail.gsdlabs.dev`; neither moves.

- **`cprc.co.uk` is a Free-plan zone** with Cloudflare's managed WAF rules
  and Argo smart routing in trial. Its edge currently answers non-browser
  clients with a managed challenge (`cf-mitigated: challenge`, HTTP 403), so
  verification of the new hostname has to use a browser-like request.

## Goals / Non-Goals

**Goals:**
- Serve the psalter at `psalter.cprc.co.uk` from the existing production
  origin, with no change to any other hostname on `cprc.co.uk`.
- Reproduce the current edge caching behaviour on the canonical hostname,
  including the per-user bypass rule.
- Keep the deploy's edge-cache purge working, now against the zone that
  serves the canonical hostname.
- Leave a documented, one-command rollback to the legacy DNS record.
- Retire `psalter.gsdlabs.dev` once the canonical hostname is proven.

**Non-Goals:**
- Redesigning the caching posture. The year-long `edge_ttl` is a recorded
  decision (`docs/research/cache-tactics.md`); this change moves the rules.
- Changing the `cprc.co.uk` account's membership, billing or roles.
- Touching the R2 bucket, the `cdn.psalter.gsdlabs.dev` custom domain, the
  Resend sending domain, or the mail records on `cprc.co.uk`.
- Changing the application's routes, rendering, data, or deploy process
  beyond making it host-aware.

## Decisions

### A second tunnel in the `cprc.co.uk` account, hosted on the same VPS

**Chosen:** create a Cloudflare Tunnel in account `924a2960…` (which owns
`cprc.co.uk`), run a second `cloudflared` instance on the Hetzner VPS for it,
and point the zone's DNS record at that tunnel. The tunnel's ingress has a
single hostname, `psalter.cprc.co.uk` → `http://127.0.0.1:3005` — the same
upstream as the existing `gsdlabs-production` tunnel's psalter entry.

**Rationale:** it satisfies both of the operator's constraints directly. The
DNS record lives in the zone's own account, so it is an ordinary
same-account CNAME to the tunnel and no cross-account CNAME restriction
applies (error 1014). The origin is unchanged, so the application's
behaviour, ISR and tag revalidation are untouched. TLS is terminated by the
zone's own edge certificate, so nothing is installed on the origin and no
certificate has to be renewed.

**Alternative considered:** CNAME the zone's record at the existing
`gsdlabs-production` tunnel. Rejected — that is a cross-account CNAME to a
tunnel in another account, which Cloudflare refuses (error 1014) without
CNAME setup on the target zone, which is an Enterprise feature. It is also
the wrong shape: the tunnel's ingress lives in the other account, so the
other account's DNS would have to carry a record for a hostname in this one.

**Alternative considered:** a Worker on `psalter.cprc.co.uk` in the
`cprc.co.uk` account proxying to `psalter.gsdlabs.dev`. Rejected as the
primary: it keeps the caching rules in the `gsdlabs.dev` zone literally
unchanged, but it puts a proxy hop in front of every request, requires the
previous hostname to stay alive (so `psalter.gsdlabs.dev` cannot be retired),
and consumes Worker quota on a Free-plan account. Retained as the fallback
if a tunnel cannot be created in the `cprc.co.uk` account.

**Alternative considered:** point the record straight at the VPS's public
address. Rejected — it moves TLS termination and certificate renewal onto
the origin and exposes the origin's address directly, and it breaks if the
VPS's address changes.

**Alternative considered:** ask the account owner to transfer the
`cprc.co.uk` zone into the `gsdlabs.dev` account. Rejected — it needs the
Super Administrator (Mary's own `anmstewart@gmail.com` account), and the
operator asked not to involve her.

### The cache rules are copied with the host condition rewritten

**Chosen:** create the `http_request_cache_settings` phase in the
`cprc.co.uk` zone and add the nine rules, each with
`http.host eq "psalter.cprc.co.uk"` in place of
`http.host eq "psalter.gsdlabs.dev"`, with the TTL and cache action copied
byte-for-byte.

**Rationale:** the rules are zone-scoped *and* host-conditioned, so they do
not follow a hostname. Copying them is the only way the canonical hostname
gets identical behaviour. The host condition is what makes the copy safe:
without it, a rule conditioned on `contains "/psalms/"` would also match
`www.cprc.co.uk/psalms/…` and `cpanel.cprc.co.uk/psalms/…` on the same zone.
The `/precent/*/sing/` bypass rule is copied with the same care — it is the
one that keeps mutable per-user data out of the edge cache, and its absence
would be a correctness bug rather than a performance one.

**Alternative considered:** one catch-all rule for the canonical hostname.
Rejected — the TTLs differ per route family, and the precenting bypass would
be lost.

**Alternative considered:** point the canonical hostname at the `gsdlabs.dev`
zone's rules by CNAME. Rejected — cache rules are bound to a zone; a
hostname in another zone gets that zone's rules.

### The purge moves zone, and its credential is re-minted for that zone

**Chosen:** `scripts/purge-edge-cache.sh` changes its `ZONE_ID` constant to
the `cprc.co.uk` zone and its `CACHE_PREFIX` to `psalter.cprc.co.uk/`; a new
least-privilege Cloudflare API token, scoped to that zone with the **Cache
Purge** permission group only, replaces `PSALTER_CF_CACHE_PURGE_TOKEN` for
this zone's purposes.

**Rationale:** the script's zone constant and its credential's zone must
agree, and the existing token is scoped to `gsdlabs.dev`, so it cannot purge
the `cprc.co.uk` zone at all. The purge stays prefix-scoped and never
`purge_everything`, because the zone also carries the congregation's mail
and hosting. The ordering (purge after the PM2 restart, after the build-id
assertion), the fail-loud behaviour and the stdin-passed Authorization
header are unchanged — the in-flight `deploy/edge-cache-invalidation` change
owns those, and this change only moves the target.

**Alternative considered:** keep one script and purge both prefixes in one
request. Rejected — the two zones are in different accounts and would need
two credentials and two requests, and the `gsdlabs.dev` prefix has no reason
to be purged once the previous hostname is retired.

**Alternative considered:** purge with the operator's global API key.
Rejected — it is account-wide on both accounts and would make the purge the
one part of the deploy that can modify a zone.

### The application becomes host-aware in exactly three places

**Chosen:** `metadataBase` and `DEFAULT_SITE_BASE_URL` become
`https://psalter.cprc.co.uk`; `BETTER_AUTH_URL` on the production host
becomes `https://psalter.cprc.co.uk`; a fresh Umami website id for the new
hostname is set in `NEXT_PUBLIC_PSALTER_UMAMI_WEBSITE_ID`.

**Rationale:** `metadataBase` drives canonical and Open Graph URLs;
`BETTER_AUTH_URL` drives Better Auth's `baseURL` and its `trustedOrigins`
list, which is a single entry — with the old hostname in it, sign-in and
password-reset links from the canonical hostname would be rejected as an
untrusted origin. `DEFAULT_SITE_BASE_URL` is the fallback for the
changelog broadcast email's links. The R2 image CDN and the Resend sender
domain stay as they are, so nothing in the tune pages changes.

**Alternative considered:** make the base URL an environment variable read at
runtime. Rejected for now — `metadataBase` is read at module scope in the
root layout and the codebase's convention is to keep the build-time host in
source; a variable adds a failure mode (an unset variable producing an
invalid `metadataBase`) for no benefit while the two hostnames are being
retired.

### The previous hostname becomes a redirect, then is removed

**Chosen:** in the `gsdlabs.dev` zone's `http_request_dynamic_redirect`
phase, add a 301 from `psalter.gsdlabs.dev` to `psalter.cprc.co.uk`
preserving the path and query string. Once the canonical hostname is proven
and the deploy has been run against it, remove the `psalter.gsdlabs.dev`
entry from the tunnel ingress and the `gsdlabs.dev` DNS record.

**Rationale:** the redirect is the cheapest way to keep existing links,
bookmarks and search results working while the new hostname settles. It can
be added before the DNS cutover and removed after it, so there is no window
in which both hostnames serve content without explanation.

### Verification is a before/after diff, not a claim

**Chosen:** before any change, capture the responses of the other hostnames
on `cprc.co.uk` (`www`, `cpanel`, `webmail`, `mail`, `autodiscover`, `pop`,
`imap`, `smtp`) and the zone's DNS record set, together with a mail-flow
check. After the change, capture the same and diff them. The diff is the
acceptance test for the isolation requirement.

**Rationale:** the isolation requirement is about what did *not* change, and
the only honest way to demonstrate that is to compare. It also catches the
failure mode the operator is most worried about — a cache rule that matched
more than the psalter subdomain — because such a rule shows up as a
difference in another hostname's response headers.

## Risks / Trade-offs

- **A cache rule written without the host condition changes the behaviour of
  other hostnames on `cprc.co.uk`.** → Mitigation: every copied rule carries
  `http.host eq "psalter.cprc.co.uk"`; the diff described above is the
  check; the rules are created one at a time with a read-back of the
  ruleset after each.
- **The `cprc.co.uk` zone's managed WAF sits in front of the psalter
  routes.** It is the congregation's existing posture for the whole zone and
  is not changed here, but it does mean the psalter is now subject to a
  managed challenge that `psalter.gsdlabs.dev` was not (that zone's
  managed rules are also present but the psalter hostname answers browsers
  normally today; the `cprc.co.uk` zone answers non-browser clients with
  `cf-mitigated: challenge`). → Mitigation: verify with browser-like
  requests before the cutover and after; if the challenge interferes, raise
  it as a separate change against the zone's WAF posture rather than
  weakening it silently.
- **A second `cloudflared` process on the VPS is one more thing that can
  stop.** → Mitigation: a separate systemd unit, so the existing tunnel is
  unaffected by a failure of the new one; the canonical hostname's tunnel
  carries a single ingress rule, so a failure there takes the psalter down
  rather than degrading it.
- **The operator's account membership in `cprc.co.uk` shows no permissions
  in the Cloudflare dashboard** (the membership is accepted with the
  *Administrator* role, but `GET /user` reports zero effective permissions
  for that account). API access works; the dashboard does not reflect it. →
  Mitigation: this change does not depend on the dashboard. Raising the
  operator's role with the account owner is a separate, non-blocking
  request; if it is never resolved, the change still stands.
- **The legacy site becomes unreachable at `psalter.cprc.co.uk` as soon as
  DNS moves.** → Mitigation: the legacy A record value is recorded before
  the change and the DNS TTL is lowered in advance, so the cutover can be
  reversed without recreating anything.
- **Two cache-rule sets exist for the same application during the
  transition** (the `gsdlabs.dev` set until the previous hostname is
  retired, the `cprc.co.uk` set from the cutover). → Mitigation: the
  `gsdlabs.dev` set is removed as part of retiring the previous hostname;
  the removal is a task, not an optional extra.

## Migration Plan

1. **Prepare (no traffic affected).** Record the legacy `psalter.cprc.co.uk`
   A record value and lower its TTL. Capture the before-diff of the other
   hostnames and the zone's DNS record set. Mint the new Cache Purge
   credential for the `cprc.co.uk` zone and store it in Doppler and on the
   production host. Make the application host-aware and set the new
   `BETTER_AUTH_URL` and Umami website id on the production host.
2. **Create the tunnel.** Create the tunnel in the `cprc.co.uk` account,
   install and start a second `cloudflared` unit on the VPS with that
   tunnel's credentials, add the `psalter.cprc.co.uk` → `http://127.0.0.1:3005`
   ingress rule, and verify the tunnel reports healthy.
3. **Create the cache rules.** Create the `http_request_cache_settings`
   phase in the `cprc.co.uk` zone and add the nine rules with the host
   condition rewritten. Read the ruleset back and compare it rule-by-rule
   against the `gsdlabs.dev` ruleset.
4. **Cut over.** Replace the `psalter.cprc.co.uk` A record with the CNAME to
   the new tunnel. Verify the canonical hostname serves the application,
   with browser-like requests, across a representative sample of route
   families (`/psalms/9`, a `/psalms/*/sing` page, a `/tunes/` page, an
   `/explore/` page, `/precent/`).
5. **Redirect the previous hostname.** Add the 301 in the `gsdlabs.dev`
   zone. Run a production deploy against the canonical hostname so the
   purge path is exercised against the new zone and prefix.
6. **Verify isolation.** Capture the after-diff of the other hostnames and
   the zone's DNS record set; confirm the only differences are the
   `psalter.cprc.co.uk` record and the new ruleset.
7. **Retire the previous hostname.** Remove the `psalter.gsdlabs.dev`
   ingress rule and DNS record, and the now-unused `gsdlabs.dev` cache
   rules. Update the project documentation (`AGENTS.md`, `docs/research/*`)
   to name the canonical hostname.

**Rollback.** Restore the recorded A record for `psalter.cprc.co.uk` (and
raise its TTL back). The tunnel, the second `cloudflared` unit and the
copied cache rules are inert once the record is restored, so they can be
left in place or removed afterwards. Rollback does not need the previous
hostname to be re-created, because the previous hostname keeps serving
throughout steps 2–5.

## Open Questions

- Which Umami website id the canonical hostname should use, and whether the
  existing id can be pointed at the new hostname or a new one is needed.
  Answerable in the Umami console without changing the approach.
- Whether the `cprc.co.uk` zone's managed challenge will need a narrowly
  scoped exception for the psalter hostname. Answerable by observing the
  zone's WAF posture; it would be a separate change either way.
- Whether the `cprc.co.uk` zone's Free-plan limits (cache rules per zone)
  accommodate the nine copied rules. Answerable from the zone's plan
  limits; if they do not, the rules would have to be consolidated, which
  would be a new decision.
