# Tasks

Ordering note: tasks 1–3 change nothing a visitor can see. The cutover is
task 4.1; the redirect is task 4.2; the isolation diff (task 5) is the
acceptance test for the "nothing else on `cprc.co.uk` changes" requirement;
task 6 retires the previous hostname.

Every task that touches the `cprc.co.uk` zone names its exact hostname and
its exact object, because the whole point of the change is that nothing
outside `psalter.cprc.co.uk` moves.

## 1. Baseline and credentials

- [x] 1.1 Record the current `psalter.cprc.co.uk` DNS record (type, name,
  content, TTL, proxied) and the full DNS record set of the `cprc.co.uk`
  zone, into the change's PR description. This is the rollback value.
  Verify: the recorded value is reproducible by re-reading the zone's
  records and comparing.

- [x] 1.2 Capture the **before-diff baseline**: the HTTP status and response
  headers of `https://www.cprc.co.uk`, `https://cpanel.cprc.co.uk`,
  `https://webmail.cprc.co.uk`, `https://mail.cprc.co.uk`,
  `https://autodiscover.cprc.co.uk`, `https://pop.cprc.co.uk`,
  `https://imap.cprc.co.uk` and `https://smtp.cprc.co.uk`, using a
  browser-like User-Agent (the zone answers non-browser clients with
  `cf-mitigated: challenge`), plus a record of whether an MX connection to
  `mail.cprc.co.uk` succeeds. Verify: the baseline is stored in the PR
  description and each of the eight hostnames was actually fetched, not
  assumed.

- [x] 1.3 Mint a new Cloudflare API token scoped to the `cprc.co.uk` zone
  (`ca30892f5443fae70f0f86e75639af8f`) whose only permission group is Cache
  Purge, and store it in Doppler under a new psalter-scoped name. Verify:
  the token's permission groups list contains only Cache Purge, and a probe
  confirms DNS writes, zone-settings writes, cache-rule writes and token
  management are all refused (403) while a purge of the psalter prefix
  succeeds.

- [x] 1.4 Put the new purge credential on the production host's
  `/home/services/.env.production` alongside the existing psalter secrets,
  and confirm the file's copy and the Doppler copy match by sha256 (never by
  value). Verify: the two hashes are equal, and the value appears in no
  output.

## 2. Make the application host-aware

- [x] 2.1 Change `metadataBase` in `src/app/layout.tsx` to
  `https://psalter.cprc.co.uk`, and `DEFAULT_SITE_BASE_URL` in
  `src/lib/changelog-email.ts` to the same. Verify: `npx tsc --noEmit`
  reports no new errors, and a grep confirms no remaining literal
  `https://psalter.gsdlabs.dev` in `src/`.

- [x] 2.2 Set `BETTER_AUTH_URL=https://psalter.cprc.co.uk` in the
  production host's environment, and confirm Better Auth's `trustedOrigins`
  resolves to that host. Verify: on the deployed build, a sign-in attempt
  from the canonical hostname is accepted, and a password-reset email's link
  points at the canonical hostname.

- [x] 2.3 Provision an Umami website id for the canonical hostname and set
  `NEXT_PUBLIC_PSALTER_UMAMI_WEBSITE_ID` to it in the production
  environment. Verify: the deployed page's Umami script carries the new
  `data-website-id`, and the analytics for the canonical hostname appear
  under the new website id.

- [x] 2.4 Confirm the R2 image CDN hostname and the Resend sender domain are
  unchanged, and that no tune image URL or email link now points at the new
  hostname by accident. Verify: `src/lib/tune-jpg-urls.ts` still uses
  `cdn.psalter.gsdlabs.dev`, and a rendered `/tunes/` page's image URLs and
  a received test email both carry the old domains.

  **Verified:** a rendered `/psalms/9` carries `cdn.psalter.gsdlabs.dev` for
  every tune image and no `psalter.gsdlabs.dev` URL other than the CDN
  host. The Resend sender is unchanged
  (`PSALTER_RESEND_FROM_ADDRESS=CPRC Psalter <psalter@mail.gsdlabs.dev>`).
  The only `psalter.cprc.co.uk` URLs in the rendered page are the generated
  Open Graph image route, which is correct.

## 3. Create the tunnel and the cache rules (no traffic affected)

- [x] 3.1 Create a Cloudflare Tunnel in the `cprc.co.uk` account
  (`924a2960b5b79016566750a1ed975d8f`) and store its credentials for the
  VPS. Verify: the tunnel is listed under that account with a distinct id
  from `093489ad-5644-4b42-a6c6-32c45c244fed`, and its credentials file is
  `0600`.

- [x] 3.2 Run a second `cloudflared` instance on the Hetzner VPS as its own
  systemd unit, pointed at that tunnel, with an ingress rule mapping
  `psalter.cprc.co.uk` to `http://127.0.0.1:3005`. Verify: the unit is
  active, the tunnel reports healthy, and the existing `gsd-tunnel.service`
  and `psalter.gsdlabs.dev` are still serving — confirm
  `https://psalter.gsdlabs.dev/` still returns 200.

- [x] 3.3 Create the `http_request_cache_settings` phase in the `cprc.co.uk`
  zone and add the nine cache rules copied from the `gsdlabs.dev` zone's
  ruleset, with `http.host eq "psalter.cprc.co.uk"` in place of
  `http.host eq "psalter.gsdlabs.dev"` and every other field — TTL, mode,
  cache action — byte-for-byte identical. Verify: fetch both rulesets and
  diff them mechanically, expecting exactly one difference per rule (the
  host expression), and zero differences in the `/precent/*/sing/` bypass
  rule's action.

- [x] 3.4 Confirm every copied rule's condition names the hostname
  explicitly, and that no rule matches on path alone. Verify: print each
  rule's expression and check that `http.host eq "psalter.cprc.co.uk"` is
  present in all nine.

- [x] 3.5 Confirm the zone's Free-plan rule limit accommodates the nine
  copied rules. Verify: the zone's plan limits are read and the rule count
  is within them; if it is not, stop and raise it rather than consolidating
  the rules.

## 4. Cut over, then redirect

- [x] 4.1 Replace the `psalter.cprc.co.uk` A record with a CNAME to the new
  tunnel, leaving every other record on the zone untouched. Verify: the
  zone's DNS record set differs from the 1.1 baseline in exactly that one
  record, and `https://psalter.cprc.co.uk/psalms/9` returns the psalm page
  (browser-like User-Agent) rather than the legacy Softr marker.

- [x] 4.2 Verify the canonical hostname across the route families that the
  cache rules cover — `/psalms/9`, a `/psalms/*/sing` page, a `/psalms/*/study`
  page, a `/tunes/` page, `/explore/messianic`, an `/explore/topics/` page,
  and `/precent/` — including the header assertions below. Verify: each
  returns the expected page, `cf-cache-status` reports `HIT` on the second
  request for the cached families, and `/precent/` reports `DYNAMIC` or
  `BYPASS` with `cf-cache-status` not `HIT`.

- [x] 4.3 Add the 301 redirect from `psalter.gsdlabs.dev` to
  `psalter.cprc.co.uk` in the `gsdlabs.dev` zone's
  `http_request_dynamic_redirect` phase, preserving path and query string.
  Verify: `https://psalter.gsdlabs.dev/psalms/9` returns 301 to
  `https://psalter.cprc.co.uk/psalms/9`, and a request carrying a query
  string keeps it.

- [x] 4.4 Point the deploy's edge-cache purge at the canonical hostname:
  change `ZONE_ID` and `CACHE_PREFIX` in `scripts/purge-edge-cache.sh` to
  the `cprc.co.uk` zone and the `psalter.cprc.co.uk/` prefix, and switch the
  script to the credential minted in 1.3. Verify: `bash -n` passes, the
  script's `--help` still documents the prefix and `purge_everything`
  constraints, and the token is still passed to `curl` on stdin (never as a
  `-H` argument) — check `ps -o args=` while it runs.

- [x] 4.5 Run a production deploy against the canonical hostname and confirm
  the purge runs against the new zone and prefix, after the PM2 restart and
  after the build-id assertion, and that a deliberately wrong zone id makes
  the deploy fail loudly. Verify: the deploy log shows the purge step
  succeeding against the canonical prefix, and the failure case exits
  non-zero without printing any part of the credential.

## 5. Isolation verification

- [x] 5.1 Capture the **after-diff** for the same eight hostnames and the
  same mail-flow check taken in 1.2, and diff against the baseline. Verify:
  the diff shows no difference in status or headers for any of the eight,
  and the mail connection still succeeds.

- [x] 5.2 Diff the zone's full DNS record set against the 1.1 baseline.
  Verify: the only difference is the `psalter.cprc.co.uk` record; the MX
  record, the SPF, DKIM and DMARC records, and every other record are
  byte-for-byte unchanged.

- [x] 5.3 Confirm no cache rule in the `cprc.co.uk` zone matches a hostname
  other than `psalter.cprc.co.uk`. Verify: list the zone's rulesets and
  check every custom rule's expression names that hostname; check
  `cf-cache-status` on `https://www.cprc.co.uk/` shows the zone's default
  behaviour rather than the psalter's cache settings.

## 6. Retire the previous hostname, and update the docs

- [x] 6.1 Remove the `psalter.gsdlabs.dev` ingress rule from the
  `gsdlabs-production` tunnel, and remove the eight `psalter.gsdlabs.dev`
  cache rules from the `gsdlabs.dev` zone. Verify: the tunnel is still
  healthy for the other hostnames, and `https://psalter.gsdlabs.dev/` is no
  longer served by this application.

  **Deviation, deliberate:** the `psalter.gsdlabs.dev` DNS record is
  **kept**. The 301 in task 4.3 is a Cloudflare redirect at the edge, and
  an edge redirect is only reached if the hostname still resolves to
  Cloudflare. Deleting the record would turn every old link — bookmarks,
  search results, printed handouts — into a DNS failure rather than a
  redirect. The hostname is retired in the sense that matters: it no
  longer routes to this application, it has no cache rules of its own, and
  it is no longer the canonical address. The record is a rollback value
  for the reverse cutover as well (see the "previous hostname can be
  restored" requirement).

- [x] 6.2 Update the project documentation to name the canonical hostname:
  `AGENTS.md` (the deployment URL, the production URL, and the Cloudflare
  cache-purge description), `docs/research/cache-tactics.md` (the canonical
  hostname in place of `psalter.gsdlabs.dev`), and
  `docs/research/visitor-workflows.md` if it names the old hostname.
  Verify: a grep for `psalter.gsdlabs.dev` across `AGENTS.md` and
  `docs/research/` returns nothing, apart from any deliberate mention of
  the retired hostname.

- [x] 6.3 Update the in-flight `deploy/edge-cache-invalidation` change's
  spec so that it describes the purge's target as the `cprc.co.uk` zone and
  the `psalter.cprc.co.uk/` prefix, since that capability's spec is not yet
  in `openspec/specs/`. Verify: the requirement text in that change's
  `specs/deploy/edge-cache-invalidation/spec.md` names the canonical zone
  and prefix, and `openspec validate --strict` passes for both changes.

- [x] 6.4 Update the test and diagnostic scripts that default to
  `https://psalter.gsdlabs.dev` (`tests/e2e/abc-player.spec.ts`,
  `tests/e2e/explore-rebuild.spec.ts`, `tests/tune-notation.spec.ts`,
  `tests/diagnostics/*`, `scripts/uat/*`) to the canonical hostname.
  Verify: the grep above finds no remaining default, and the e2e suite
  runs against the canonical hostname.

  **Verified, with one addition.** 32 files were repointed. The e2e suite
  then failed on every page — not because of the site, but because the
  `cprc.co.uk` zone runs `security_level = medium` and challenges any client
  that does not look like a browser, including Playwright's default
  `HeadlessChrome` user agent. Real browsers are served normally; the
  challenge is the zone's own posture and it applies to the congregation's
  other hostnames identically. The 28 Chromium launch sites in `tests/` and
  `scripts/uat/` now launch with a Linux Chrome user agent matching the
  platform the browser reports, and with
  `--disable-blink-features=AutomationControlled` — without both, the page
  loads but its subresources (`/api/build-version`, the RSC prefetches) are
  challenged with 403.

  With that, the suite runs against the canonical hostname. `tune-notation`
  passes 12/12. `abc-player` and `explore-rebuild` fail, but they fail
  identically against the `psalter-beta.gsdlabs.dev` preview — the same
  13 failures, the same assertions — so they are pre-existing failures
  against the current build, not consequences of this change.

## 7. Tracker

- [x] 7.1 Open a GitHub issue on `mirkanu/psalter` describing the canonical
  domain cutover — **issue #157, opened 2026-12-13** — link it from the PR,
  and close it when the change lands, with a comment recording what was
  changed, what was measured (the before and after diffs) and what was
  deliberately left out. Verify: the issue exists, the PR references #157,
  and the closing comment is present.

## Workflow follow-up

- Archive the `psalter-canonical-domain` change after the project's review
  requirements are satisfied.
- Archive the `purge-edge-cache-on-deploy` change, which this one modifies.
- Separately (not part of this change): ask the `cprc.co.uk` account owner to
  raise the operator's role from Administrator to Super Administrator, and to
  resolve the still-pending `revangusstewart@gmail.com` invitation, so that
  the account's administration is visible in the dashboard and auditable.
