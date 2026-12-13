# Proposal

## Why

`psalter.cprc.co.uk` still points at the old Softr/Airtable site (an `A` record
to `35.158.87.123`, proxied) while the replacement we built lives on
`psalter.gsdlabs.dev`. The congregation's canonical address should serve the
site we actually maintain, and the old hostname should redirect to it.

The blocker is that `cprc.co.uk` is a Cloudflare zone in a **different
Cloudflare account** (`924a2960b5b79016566750a1ed975d8f`,
"Angusnmarystewart@tiscali.co.uk's Account") from the one that owns the
tunnel, the R2 bucket and the deploy credentials
(`04bc84539b1073de92780f3c7568d273`). Two constraints follow, and both are
hard requirements rather than preferences:

1. **Nothing at `cprc.co.uk` may change except the `psalter` subdomain.**
   The zone also carries the congregation's mail (MX, `mail.cprc.co.uk`,
   SPF, DKIM, DMARC) and hosting (`cpanel`, `webmail`, `autodiscover`,
   `pop`, `imap`, `smtp`) on Bluehost. A cache rule written by path alone
   (`contains "/psalms/"`) would also match `www.cprc.co.uk/psalms/…`; every
   rule we add must therefore carry `http.host eq "psalter.cprc.co.uk"`.
2. **The caching behaviour must be identical to what `psalter.gsdlabs.dev`
   has today.** The nine custom cache rules in the `gsdlabs.dev` zone are
   keyed on `http.host eq "psalter.gsdlabs.dev"`, so they do not follow a
   hostname — moving the site without copying them changes edge behaviour
   silently, including the rule that keeps per-user precenting sets out of
   the edge cache.

## What Changes

- **BREAKING (for the canonical address):** `psalter.cprc.co.uk` stops
  serving the old Softr site and starts serving this application, from the
  same origin as `psalter.gsdlabs.dev` (the Hetzner VPS, PM2 `psalter`,
  port 3005).
- A **second Cloudflare Tunnel is created in the account that owns
  `cprc.co.uk`**, hosted on the same Hetzner VPS, with
  `psalter.cprc.co.uk` as its only public hostname. Because the tunnel and
  the zone are in the same Cloudflare account, the DNS record is an ordinary
  same-account CNAME and no cross-account CNAME restriction applies.
- The **nine cache rules are copied verbatim** into the `cprc.co.uk` zone
  with the host condition rewritten to `psalter.cprc.co.uk`, including the
  `/precent/*/sing/` bypass rule that keeps mutable per-user data out of
  the edge cache.
- The **deploy's edge-cache purge moves zone**: `scripts/purge-edge-cache.sh`
  currently targets the `gsdlabs.dev` zone and the `psalter.gsdlabs.dev/`
  prefix. It will target the `cprc.co.uk` zone and the `psalter.cprc.co.uk/`
  prefix, and will use a new least-privilege credential scoped to that zone.
  The purge stays prefix-scoped — never `purge_everything` — because the zone
  hosts mail and hosting for the congregation.
- **`psalter.gsdlabs.dev` becomes a 301 to `psalter.cprc.co.uk`**, and is
  then removed from the tunnel's ingress and from `gsdlabs.dev` DNS.
- The application is made **host-aware where it currently is not**:
  `metadataBase` (`src/app/layout.tsx`), the default site base URL
  (`src/lib/changelog-email.ts`), and the Better Auth base URL /
  `trustedOrigins` (which come from `BETTER_AUTH_URL`) all move to
  `https://psalter.cprc.co.uk`. Without this, canonical and Open Graph URLs
  point at the old host and precentor sign-in and password-reset links break.
- The **R2 image CDN hostname does not move** (`cdn.psalter.gsdlabs.dev` is
  a separate custom domain on the `gsdlabs.dev` zone and stays where it is),
  and the Resend sending domain is untouched.
- The **analytics website id** for the new canonical host is provisioned, so
  the Umami script reports against `psalter.cprc.co.uk` rather than the old
  hostname.

**Non-Goals**

- **Nothing else on `cprc.co.uk` changes.** The apex, `www`, `cpanel`,
  `webmail`, `mail`, `autodiscover`, `pop`, `imap`, `smtp`, the MX record,
  and every SPF/DKIM/DMARC record are left exactly as they are. The
  acceptance test for this change is a before/after diff of the other
  hostnames, not a claim that nothing was touched.
- **The caching posture itself is not revisited.** The year-long `edge_ttl`
  is a deliberate decision recorded in `docs/research/cache-tactics.md`; this
  change moves the rules, it does not redesign them.
- **The `cprc.co.uk` account's own administration is not changed.** The
  operator holds an accepted *Administrator* membership in that account
  (not Super Administrator), which is enough to write DNS and to create
  cache rules there. Making the operator a Super Administrator, and the
  still-pending `revangusstewart@gmail.com` invitation, are separate
  questions for the account owner.
- **The old Softr site's data** (Airtable) is untouched. The old site
  becomes unreachable at this hostname once DNS moves; its content is
  already migrated.

## Capabilities

### New Capabilities

- `deploy/canonical-hostname`: the psalter is served at its canonical
  address `psalter.cprc.co.uk` from the production origin, with the
  previous hostname redirecting to it, with the caching behaviour of the
  canonical host identical to that of the previous one, and with no change
  to any other hostname on the `cprc.co.uk` zone.

### Modified Capabilities

None at present. The deploy's edge-cache purge is specified by the
in-flight `deploy/edge-cache-invalidation` change, which has not been
archived into `openspec/specs/` yet; a delta against it would target a
capability that does not exist. The purge's new target — the `cprc.co.uk`
zone, the `psalter.cprc.co.uk/` prefix, and a credential scoped to that
zone — is therefore specified here as requirements of the new capability,
and the in-flight change's spec is updated when it is archived (recorded as
a task).

## Impact

- **Cloudflare account `924a2960b5b79016566750a1ed975d8f`** — gains a
  tunnel, a DNS record, a cache-rules ruleset, and a cache-purge
  credential, all scoped to the `psalter.cprc.co.uk` hostname.
- **The `cprc.co.uk` zone** — gains nine cache rules and changes one DNS
  record (`psalter.cprc.co.uk`). Nothing else on it changes.
- **The Hetzner VPS** — runs a second `cloudflared` instance (a second
  systemd unit) for the new account's tunnel, with its credentials stored
  in Doppler. The same PM2 `psalter` service on port 3005 is the origin
  for both hostnames.
- **`scripts/purge-edge-cache.sh` and `scripts/deploy.sh`** — the purge
  zone, prefix and credential change.
- **`src/app/layout.tsx`, `src/lib/changelog-email.ts`, `src/lib/auth.ts`**,
  and the `BETTER_AUTH_URL` / `NEXT_PUBLIC_PSALTER_UMAMI_WEBSITE_ID`
  environment values on the production host — move to the canonical host.
- **No change to the application's routes, rendering, data or deploy
  process** beyond the host-awareness above.
