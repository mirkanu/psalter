# CPRC Psalter — Project Guide

This file is the canonical project guide for the `mirkanu/psalter` repository. It is intentionally short, neutral about tooling, and replaces the previous `CLAUDE.md`. Update it via PR when project state changes.

## Project

Rebuild of **psalter.cprc.co.uk** — a Scottish Psalter website for CPRC congregation and precentors. Migrating from Airtable + Softr to Next.js 16 + PostgreSQL + abcjs notation rendering.

**Deployed at:** `psalter.cprc.co.uk` (Hetzner VPS — PM2 service `psalter` on port 3005, reached through a Cloudflare Tunnel that lives in the `cprc.co.uk` Cloudflare account; PostgreSQL in the local Docker container `psalter-db` on `localhost:5435`; Cloudflare R2 for object storage).

The congregation's own address is the canonical one. `psalter.gsdlabs.dev` is retired: it now 301s to `psalter.cprc.co.uk`, and it no longer has a tunnel ingress rule or a cache rule of its own.

## Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.2.5 (App Router, Turbopack) + React 19 |
| UI | shadcn/ui + Tailwind CSS 4 + lucide-react |
| ORM | Drizzle ORM 0.45.2 + drizzle-kit 0.31.10 |
| DB driver | postgres.js 3.4.9 |
| Database | PostgreSQL 16 (Docker container `psalter-db`, `localhost:5435` — `DATABASE_URL`) |
| Auth | Better Auth 1.6 (precentor login, admin-created accounts only) |
| Notation | abcjs 6.6.3 (client-only — `dynamic({ ssr: false })` required) |
| Storage | Cloudflare R2 (tune score sheet JPGs, bucket `gsd-psalter`) |
| Deployment | Hetzner VPS — PM2 (`scripts/start-with-db-wait.sh`, port 3005) behind the Cloudflare Tunnel; canonical domain `psalter.cprc.co.uk` |

## Backup & Recovery

- **Postgres database** is dumped daily at 03:00 UTC by a GitHub Actions workflow on [`mirkanu/psalter-db-backup`](https://github.com/mirkanu/psalter-db-backup). Workflow: `.github/workflows/backup-hetzner.yml`. Run `gh workflow run "Backup psalter DB (Hetzner)" --repo mirkanu/psalter-db-backup` to dump ad-hoc.
- **The backup secret must be `PSALTER_DB_PASSWORD`** from `/home/services/.env.production` — *not* the global `POSTGRES_PASSWORD`, which does **not** authenticate to `psalter-db`. The Postgres volume carries its own password from before the container was recreated on 2026-10-12, so the `POSTGRES_PASSWORD` env var is ignored on a non-empty volume ("volume-password-wins"). If the backup starts failing with `password authentication failed for user "postgres"`, the GitHub secret has drifted from `PSALTER_DB_PASSWORD` — update it and re-run. This broke the backup silently for 27 days; see issue #134.
- **Pre-Phase-13 uncompressed tune image originals** are preserved on R2 under the `originals/` prefix (see [`docs/notes/2026-10-12-r2-originals-backup.md`](docs/notes/2026-10-12-r2-originals-backup.md)). The Phase 13 compression replaced R2's contents — original 4032×3024 JPEGs live only at `https://cdn.psalter.gsdlabs.dev/originals/{slug}-{staff|solfege}-{n}.jpg` and in the local tarball `/home/services/psalter-backups/tunes-pre-compression-20260730.tar.gz` (sha256 `28a83a7d...`).
- **Verification scripts**: `bash scripts/verify-tunes-backup.sh` (proves the tarball restores byte-identical images), `bash scripts/verify-migration.ts` (proves the database schema/rows match).

## The database container — port and credentials

`docker-compose.yml` defines the `psalter-db` container that both hosts run.
Two things in it are load-bearing, and both are easy to break silently.

- **The port is bound to loopback only** — `ports: - "127.0.0.1:5435:5432"`.
  Docker publishes container ports *ahead* of `ufw`, so a wildcard bind
  (`5435:5432`) puts the database on the internet whatever the firewall says.
  Both hosts' consumers — PM2, the backup script, the app on the dev box —
  reach it over loopback, so the mapping is still needed; it just must not be
  published on every interface.
- **The env file is explicit** — `env_file: ${PSALTER_DB_ENV_FILE:-/home/services/.env.production}`.
  The **default is the production path**, so a host that configures nothing
  gets the right file. The **gsd-dev box sets `PSALTER_DB_ENV_FILE=.env`** —
  to its own local `.env` — and the **production host sets nothing**.

  Never point this at the dev box's `.env` in the committed file. The env file
  is where the container's environment comes from, and on a non-empty volume
  the stored password wins ("volume-password-wins"). A host that comes
  up with the wrong password does not fail — it comes up with the *old* one,
  and the nightly backup, which authenticates with `PSALTER_DB_PASSWORD` from
  `/home/services/.env.production`, then fails with `password authentication
  failed for user "postgres"`. That is issue #134, and it went unnoticed for
  27 days.

- **The password itself comes from the environment, not the env file.** The
  compose file's `environment:` block sets `POSTGRES_PASSWORD:
  ${PSALTER_DB_PASSWORD}`, so it is taken from the environment the
  `docker compose` command runs in. The env file supplies the container's
  *other* variables. So a recreation needs `PSALTER_DB_PASSWORD` exported —
  and it must be the psalter one, not the global `POSTGRES_PASSWORD` that
  `/home/services/.env.production` also carries, which does **not**
  authenticate to `psalter-db`.

**After any deliberate `docker compose up -d` on either host**, run `SELECT 1`
with `PSALTER_DB_PASSWORD` as the password, and check the port binding. The
check is the only thing that distinguishes "the container is up" from "the
container is up and usable".

`bash scripts/check-db-compose.sh` asserts the committed file's shape (the
loopback bind and the interpolated env path with the production default).

Recreating the **production** `psalter-db` container is a deliberate operator
action on the VPS, with the `SELECT 1` check above as its verification. It is
not something a code change does on its own.

**The two hosts' containers are not managed the same way.** The production one
is compose-managed (project `psalter`, volume `psalter_psalter_db_data`). The
**gsd-dev box's `psalter-db` is a plain `docker run` container** — it carries
no compose labels and its volume is `psalter-db-data`, not the one the
compose file would create. So `docker compose up -d db` on the development box
would take the name `psalter-db` from the running container and attach a
different, **empty** volume: the preview would come back with no psalms. Do
not run it there. The production host is the only host where
`docker compose up -d db` recreates the container in place.

## Recording URLs — the audit

A tune's recording is a SoundCloud URL in `tunes.soundcloud_url`, and the
site embeds it without ever checking it. Tracks get deleted, and the player
then says "You have not provided a valid SoundCloud URL" where the tune
should be (issue #122).

- **Run `npm run check:recordings`** to audit every recording URL against
  SoundCloud. It reports the URLs that no longer resolve, the ones that
  resolve to a recording of another piece, and where the record in
  `src/lib/recording-health.ts` no longer matches reality. It writes
  nothing.
- **The rule lives in `src/lib/recording-health.ts`**: a stored URL is
  resolved into the URL to offer — a deleted track is replaced by the
  congregation's live recording of the same tune where one exists, and
  offered as nothing where none does. Call `resolveRecordingUrl()` wherever
  a recording URL becomes a player; do not read the raw column.
- **The record is reviewed, not generated.** A candidate is judged by the
  track's *title* (the accounts reuse slugs freely), by whether SoundCloud's
  oEmbed endpoint resolves it, and by whether it actually plays in the
  site's own player.
- **The congregation has no SoundCloud account.** Every recording the site
  offers is somebody else's upload, so a host can delete one and the church
  cannot put it back — the site's answer is another recording of the same
  tune. `npm run find:recordings "<tune>"` searches SoundCloud itself (not
  just the accounts the site links to) and reports what it rejected as well
  as what it accepted. `npm run repair:recordings` applies the record to
  the database: it reports first, writes with `--apply`, and is idempotent.
- **The failsafe.** When a visitor renders a recording, the page asks
  `/api/recordings/health` whether it can still play. The server answers
  from the `recording_health` table and only goes out to SoundCloud when
  that record is missing or older than 12 hours. A recording that cannot
  play is replaced by a plain notice — the visitor is never met with
  SoundCloud's "You have not provided a valid SoundCloud URL" — and the
  congregation is emailed **once** per recording; the claim lives in the
  row, so a restart, a deploy or a hundred later visits produce one email.
  Only a recording the site itself offers is ever checked. The table is
  created on demand (`src/lib/recording-health-schema.ts`), because the
  deploy path does not push the schema.

## Critical Reference Docs — READ FIRST

These docs in `docs/research/` are the canonical record of our understanding of Scottish Psalter notation and lyric alignment. Any work touching solfège parsing, lyric-to-note alignment, melisma handling, slurs, or OCR pipelines **MUST** consult them before changing code or proposing fixes. They have been corrected through multiple painful debug cycles; treat them as binding.

| Doc | Read when working on |
|---|---|
| [`docs/research/lyric-to-note-alignment.md`](docs/research/lyric-to-note-alignment.md) | **Anything about melismas, slurs, underlines, syllable-to-note mapping, `w:` lines, `getPassingPositions`, `abc-melisma.ts`, `padWLineToNoteCount`. This is the SINGLE SOURCE OF TRUTH on alignment.** |
| [`docs/research/tonic-solfa-notation.md`](docs/research/tonic-solfa-notation.md) | Solfège syntax — pitch syllables, dot subdivisions, hold symbols, underlines, octave subscripts. Use when changing `solfege-parser.ts` or `ocr-solfege-v2.ts`. |
| [`docs/research/scottish-psalter-structure.md`](docs/research/scottish-psalter-structure.md) | Meter taxonomy (CM/LM/SM/CMD), stanza-vs-verse model, syllabification, phrase boundaries, PHRASE_BREAK placement. Use when changing `annotate-phrase-breaks.ts` or meter-related code. |
| [`docs/research/tune-digitisation-research.md`](docs/research/tune-digitisation-research.md) | Tune source catalog (Hymnary, de Boer, Sing Psalms), MusicXML→ABC conversion, per-source slur quality. Use when ingesting new tune data. |
| [`docs/research/visitor-workflows.md`](docs/research/visitor-workflows.md) | **Who actually uses the site, the four user jobs (read, sing, pick-tune, explore), and which routes are latency-critical. Read this before touching the sing view, the modal psalm picker, the precenting left/right navigation, or any caching / prefetch / ISR / hosting / Cloudflare decision. This is the source of truth for trade-offs about default view mode, default sort order, ISR TTLs, edge caching, and client prefetch priorities.** |

### Archived docs

`docs/archive/` holds research docs kept for historical reference but no longer authoritative. They were moved out of `docs/research/` and replaced with newer analysis; each file opens with a note stating what it supersedes and where the current material lives. Do **not** consult these for current behaviour — consult the successor doc in `docs/research/`, or this file, instead.

### Hard rules derived from these docs

1. **Melisma = slur (staff/MusicXML) = underline (solfège) = `_` (ABC w-line).** They are the same musical concept in different formats. Never treat the solfège `.` (rhythm) as a melisma marker — it isn't.
2. **"Passing note" has two unrelated meanings in our reference materials.** Curwen-pedagogy "passing note" = melisma continuation (text-setting). Harmonic "passing note" = chromatic auxiliary (voice-leading). Our codebase's `passing: true` flag is the former. Don't conflate.
3. **The current solfège OCR pipeline lost underline data** (the prompt told the model to discard it). All current `*-melisma*` code is heuristic compensation, not canonical detection. Plan accordingly.

## Critical Rules

### abcjs — Never use server-side
abcjs manipulates the DOM directly. Any component using `ABCJS.renderAbc` MUST be:
1. Marked `'use client'`
2. Imported via `dynamic(() => import('./AbcRenderer'), { ssr: false })`
3. Call `renderAbc` inside `useEffect` with a `useRef` container
4. Have a `<Suspense>` skeleton fallback

### The sing view's staff and its player are two abcjs renderings
The sing view draws the tune twice: `AbcPlayer` draws the staff the visitor reads, and `AbcAudioControls` draws an off-screen copy that the synth plays from. They draw the same notes in the same order, so the note that is sounding is named by its position in that order and carried across `src/components/singing/playback-highlight-context.tsx` to the staff, which marks it with `abcjs-current-note`.

The mark is applied only where the staff corresponds to the sound: when the two have a different number of notes, nothing is marked. The Key control still transposes the sound only — abcjs's `visualTranspose` is a drawing instruction and does not touch the audio.

### Changing the view keeps the visitor's place
The sing view's view switch (gear → Music Notes / Lyrics / Legacy) **keeps the visitor's place in the psalm**. The inline Music Notes view is the only one that paginates; the other views show the whole psalm; switching back to Music Notes returns to the same group of stanzas. The view-change effect in `SingingView` resets the audio state and nothing else — the position is not among the things it resets, and must not become so. The onboarding tour's final step says this to visitors, and a test asserts it stays said. Evidence and the re-runnable probe: `docs/research/visitor-workflows.md` §4.

### Airtable attachment URLs
Never store raw `airtableusercontent.com` URLs in the database — they expire in ~2 hours. Always download the binary and upload to R2 during migration.

### Static rendering
Public psalm and tune pages use `generateStaticParams` — no runtime DB queries on the read path.

### Prefetch — one target, on intent
Link prefetch is **off** by default (`src/components/Link.tsx`), because prefetching on viewport meant the psalm listing issued 213 route-payload requests covering 53 pages the moment it rendered (PR #149).

The replacement is a single reusable primitive, `src/lib/use-tap-imminent-prefetch.ts`: it prefetches **one** route, at the moment the visitor signals intent for it (`pointerdown`, or `focus` for keyboard users). It is used by the psalm tile grid and by the modal psalm picker in Mode C. Modes A and B of the picker deliberately do not use it — their selection records a value and closes, so prefetching a psalm page would be a request for a page nobody visits.

`router.prefetch(href, { kind: 'full' })` is the mechanism, and `<Link prefetch>` cannot do the job: Next 16 gates its own touchstart/mouseenter prefetch on the same flag as its viewport prefetch, so there is no prop value that gives one without the other. `docs/research/visitor-workflows.md` §3 is the binding source for this behaviour.

### ISR / T1 / T2 routes — manual redeploy after DB changes
Database content changes are rare (every few months). When you change it, you must trigger a **production redeploy** (`bash scripts/deploy.sh`) — otherwise ISR-cached routes (T1) and tag-cached reads (T2) will keep serving the old content. The `revalidatePath` / `revalidateTag` calls wired in `/api/precent/**` and `/api/dev/melisma-**` invalidate in-request, but full-DB re-imports (e.g. `seedPsalms`, `importAirtable`) need a redeploy or explicit revalidate to flush every cached psalm/tune page.

There are **two** caching tactics, not three — see `docs/research/cache-tactics.md` for the canonical taxonomy. (A third, "T3", was described in an earlier version of that doc but never existed in the tree: `/daily`'s `revalidate = 3600` was removed by PR #103 on 2026-10-12, so `/daily` is a T1 route and its day rolls over client-side anyway.) Note also that T2's `revalidate: 86400` lowers the *effective* revalidate of `/psalms/[id]` and `/tunes`, so those two routes expire after 24 h despite declaring `revalidate = false` — `cache-tactics.md` §3.5 has the mechanism and the evidence.

## Mobile-first layout (binding)

The psalter is a **mobile-first** site. Always design + verify CSS at phone widths first (<=390px), then scale up to tablet/desktop. Centring, padding, and max-width rules MUST work on a 360-390px viewport, not just on desktop. After any visual/CSS change, re-screenshot at **mobile (390), tablet (768), and desktop (1440)** before considering the change done. The Playwright measure-lyrics script enforces block.mid === parent.mid for .lyrics-block and .lyrics-subtitle across all four view modes (lyrics, staff-split, solfege-split, staff) — it must pass at every viewport, not just desktop.

**The sing view does not scroll the document, and that is the design.** Its content
scrolls inside a fixed-height region, so iOS Safari's URL bar stays expanded there. The
sticky chrome, the fixed bottom bar, the auto-hiding header and the stanza swipe all
depend on that region — do not make the document scroll to collapse the URL bar, and do
not do it as a side effect of an unrelated fix. The behaviour, the measurement and the
decision are in [`docs/research/visitor-workflows.md`](docs/research/visitor-workflows.md)
§5; the measurement is re-runnable with
`node scripts/measure-document-scroll.mjs <url> 390 844`.

## Data Sources

- **Airtable base:** `appY3dB1EHtex0fUJ` ("CPRC Psalter")
- **Airtable PAT:** stored in `.env` as `AIRTABLE_PAT` (never commit)
- **Key tables (legacy, for migration only):** Psalms, Scottish Psalter (versification), Tunes, Psalm & Tune CPRC, Events, Verses, 365 Days, Topics (Nave's), Messianic Psalms

## Deployment

**The only supported deploy path is `bash scripts/deploy.sh`.** It builds into whichever build slot is *not* live (`.next` / `.next-build`, recorded in `data/live-dist-dir`), swaps the live slot, and restarts PM2. Never run `npm run build` directly against the live slot — `next build` wipes its dist dir, which destroys the running server's route manifests and 500s every dynamic route.

**A deploy also purges the Cloudflare edge cache.** The Cloudflare cache rule for the T2 route families sets `edge_ttl` to a year with `mode: override_origin`, so the edge holds that HTML for a year no matter what the origin says — and the HTML references its JS chunks by content hash, which a slot swap replaces. Without a purge, the edge keeps serving pre-deploy HTML whose chunks 404, the client throws `ChunkLoadError`, and the visitor gets "Could not load this psalm" instead of the psalm. This happened live on 2026-12-06 during the PR #149 deploy.

`scripts/deploy.sh` calls `scripts/purge-edge-cache.sh` for this. Three things about it are load-bearing:

- **The purge runs *after* the PM2 restart**, and only after the deploy has checked that the origin reports the newly built `BUILD_ID` (via `/api/build-version`). The server reads its build slot from `data/live-dist-dir` at *process start*, so it keeps serving the previous build until PM2 restarts it. Purging earlier would let the edge re-fetch and re-cache the **old** build's HTML — re-creating the exact stale entry the purge was meant to remove.
- **The purge is fail-loud.** If it fails, the deploy fails, and says so. The site is up but serving an error boundary to anyone whose page was cached, and that is worse than a deploy that stops and says why.
- **The purge is prefix-scoped to `psalter.cprc.co.uk/`** and never uses `purge_everything`. The `cprc.co.uk` zone also carries the congregation's mail and hosting, so a zone-wide purge would take those out as well.

The credential is `PSALTER_CF_CPRC_CACHE_PURGE_TOKEN` (Cache Purge permission only, the `cprc.co.uk` zone), in `/home/services/.env.production` on the VPS. The purge script reads it from the environment and passes it to `curl` on **stdin** (`curl --config -`), never on a command line, because `curl -H` would put the token in the process table. To purge by hand:

```sh
set -a; . /home/services/.env.production; set +a
bash scripts/purge-edge-cache.sh
```

Two things this does **not** fix, both tracked separately: the edge holds T2 HTML for a year even when the *content* changes rather than the code, and — until 2026-12-19 — the *browser* held the same pre-deploy HTML.

The browser half was closed on 2026-12-19 (psalter issue #235): the T2 cache rules on the `cprc.co.uk` zone now set `browser_ttl` to `{"mode": "respect_origin"}` instead of a year in `override_origin` mode, so the visitor's browser follows the origin's own header and revalidates before reusing a cached document. The purge cannot reach into a visitor's browser — revalidation is the only thing that can — so the two mechanisms are complementary, not alternatives. The `edge_ttl` on every rule is unchanged and still a year; the edge's copy is invalidated by the purge, the browser's by revalidation. Every rule in that ruleset carries `http.host eq "psalter.cprc.co.uk"`, so the apex `cprc.co.uk` and `www.cprc.co.uk` are unaffected. Changing those rules needs `PSALTER_CF_CPRC_CACHE_RULES_TOKEN` (Cache Settings Read + Write on the `cprc.co.uk` zone); the purge token cannot read them at all.

`master` has gitleaks push protection with `enforce_admins: true`, so **direct pushes are rejected** — commit to a branch, open a PR, and merge.

Production URL: `https://psalter.cprc.co.uk` (Cloudflare Tunnel → PM2 `psalter` on port 3005).

### Deploying to production — the runbook

**A session has no memory of an earlier session.** Everything a production deploy needs is in this file, the repository and the tracker. Do not rely on a previous conversation for any of it.

**1. What is waiting to go.** Production runs its own checkout at `/home/services/psalter` on the VPS, and it **lags `master`** — a deploy is "pull, then build". How far behind it is:

```sh
ssh oldvps 'cd /home/services/psalter && git fetch -q origin master && git log --oneline origin/master ^HEAD'
```

**2. The one thing that blocks the pull.** The VPS checkout carries a **local, uncommitted edit to `docker-compose.yml`** — the database's loopback port binding, made on 2026-12-04 and never committed. `master` now contains that same binding *and* the explicit env-file path, so the local edit is a subset of what is incoming and `git pull` will refuse to overwrite it. Discard the local edit and pull:

```sh
ssh oldvps 'cd /home/services/psalter && git checkout -- docker-compose.yml && git pull --ff-only origin master'
```

That changes no running service: the `psalter-db` container is **already** bound to loopback, and the deploy never touches compose. (See *The database container — port and credentials* above.)

**3. Deploy.** `bash scripts/deploy.sh` — with the memory protection from *Protecting the build from the OOM killer* below, which is not optional on that box: the cgroup reservation, `oom_score_adj = -1000`, the `cwd` guard, and `setsid` so the build survives the session that started it.

**4. Verify.** The deploy reports the new build id; check that the origin reports the same one (`/api/build-version` on the VPS), that `https://psalter.cprc.co.uk/psalms` answers 200 **from a browser-like client** (the zone challenges anything that is not a browser), and that the edge purge ran — the deploy fails loud if it did not.

**5. Approval is the operator's, per session.** Merging a change does not deploy it, and a deploy approved in an earlier session is not approval for this one. Leave production alone until the operator says so in this session.

### Preview first — production deploys require human sign-off (binding)

**Never deploy a new feature or behaviour change straight to production.**
Every new feature and every change must go through this sequence:

1. Merge the change to `master` (via PR).
2. Deploy it to the **preview**: `https://psalter-beta.gsdlabs.dev`
   (`psalter-preview deploy` on the gsd-dev box).
3. **The operator human-tests it on the preview.** This is a hard gate: no
   production deploy until the operator has tested the change on
   `psalter-beta.gsdlabs.dev` and said so.
4. Only then deploy to production: `bash scripts/deploy.sh` on the VPS
   (production is `https://psalter.cprc.co.uk`).

The two environments:

| | URL | What it is |
|---|---|---|
| Production | `https://psalter.cprc.co.uk` | The live site, on the Hetzner VPS behind the Cloudflare Tunnel. `psalter.gsdlabs.dev` is retired and 301s here. |
| Preview / staging | `https://psalter-beta.gsdlabs.dev` | The gsd-dev copy, built and served by the `psalter-preview` service, reading and writing the local database copy. This is where human testing happens. |

**Do not treat a green test suite or a successful preview deploy as sign-off.**
The sign-off is the operator testing it in a browser on the preview and saying
it is good. If the operator has not said so, the change stops at the preview
and production is left alone.

### The `cprc.co.uk` zone challenges non-browser clients

The `cprc.co.uk` zone runs `security_level = medium` with `browser_check` on,
so Cloudflare serves an interstitial challenge to anything that does not look
like a browser — `curl`, a headless Chromium with its default
`HeadlessChrome` user agent, and a spoofed `Googlebot` user agent all get
`403` with `cf-mitigated: challenge`. This is the zone's own posture and it
applies to the congregation's other hostnames too (`www.cprc.co.uk` behaves
the same way); the retired `psalter.gsdlabs.dev` zone ran
`security_level = essentially_off` and challenged nobody.

**Consequence for the test suite:** every Playwright script that drives the
canonical hostname must launch Chromium so that it looks like a browser.
The 28 launch sites in `tests/` and `scripts/uat/` pass two arguments for
that reason:

```
--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36
--disable-blink-features=AutomationControlled
```

Both matter, and neither alone is enough:

- The user agent must be **a Linux Chrome**, matching the platform the
  browser actually reports in `sec-ch-ua-platform`. A macOS user agent
  against a Linux browser is a mismatch Cloudflare acts on.
- `navigator.webdriver` is itself a signal. Without
  `--disable-blink-features=AutomationControlled`, the page itself loads but
  its subresources — `/api/build-version`, the RSC prefetches — are
  challenged with 403, which surfaces in the console as failed loads.

With both, a study page loads with zero failed responses and zero console
errors. Without either, every e2e script times out on the challenge page.

**Consequence for crawlers:** a real Googlebot is identified by Cloudflare
from its verified IP, not its user agent, so it is not challenged. Do not
"fix" this by asking the zone owner to lower `security_level` — that setting
is protecting the congregation's mail and hosting.

**The check is per session.** A session's *first* request passes; a session
that goes on requesting is met with the "Just a moment..." interstitial, and
so are that session's subresources. Two things follow, and they are the
whole of the answer for anything driving the live site:

- **One request per session.** A probe that checks several pages of the live
  site gives each page its own browser context — see
  `scripts/probe-daily-plan.mjs`, which opens the calendar, the day's page,
  the badge and the psalm in four sessions and passes in one run.
- **The Access service token is not the way past.** `psalter-dev-playwright`
  lives in the psalter vault as `PSALTER_CF_ACCESS_CLIENT_ID` and
  `PSALTER_CF_ACCESS_CLIENT_SECRET`, and `scripts/verify-melisma-editor.js`
  presents it as `CF-Access-Client-Id` / `CF-Access-Client-Secret`. It is an
  **Access** credential — it carries no zone API permissions and it does not
  stop the zone's browser check: the same navigations were run with and
  without the headers and behaved identically. The probes carry the token
  anyway (`scripts/cloudflare-access-headers.mjs`), because it is right for
  the Access-protected paths, and because it is free.

### A build that fails with no output

`next build` runs its TypeScript check inside a **jest-worker child process** (`next/dist/esm/build/type-check.js`). If that worker is OOM-killed, the parent catches the failure and calls `process.exit(1)` — printing **nothing**. A type error and a killed worker are therefore indistinguishable in the log:

```
✓ Compiled successfully in 14.2min
  Running TypeScript ...

BUILD FAILED — the live server was not touched.
```

Diagnose it by running the same check in-process, which prints real diagnostics:

```sh
node scripts/repro-typecheck.mjs
```

Two things to know when reading type-check output:

- `next build` **ignores diagnostics in `*.test.*` and `*.spec.*` files** (`next/dist/lib/typescript/runTypeCheck.js` filters them out), so a non-zero `npx tsc --noEmit` does not by itself mean the build will fail.
- The check needs roughly 1–1.5 GB. On this 3.7 GB box, before building: check `free -h`, and give the build protected memory — see **"Protecting the build from the OOM killer"** below. (Swap headroom is not enough on its own: the type-check worker is killed by the OOM killer, and swapping is far too slow for it.) Next preserves a distDir's `cache/` directory across builds, so a warm `<build-slot>/cache/.tsbuildinfo` makes the in-build check incremental and far cheaper — `TS_CACHE_DIR=.next-build/cache node scripts/repro-typecheck.mjs` writes exactly that file.

### When the build fails on `next/font/google`

Next 16 + Turbopack downloads the Geist font binary from `fonts.gstatic.com` **at build time**.
If that fetch fails, the build dies with 20 near-identical errors that look like a code bug but
are not:

```
▲ Build error occurred
Error: Turbopack build failed with 20 errors:
[next]/internal/font/google/geist_f8addfb5.module.css:7:8
Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'
  ...
Import trace:
  Server Component:
    [next]/internal/font/google/geist_f8addfb5.module.css
    ./src/app/layout.tsx
```

Every one of the 20 errors is a different unicode-range of the same font. `src/app/layout.tsx`
imports `Geist`/`Geist_Mono` from `next/font/google`, and Turbopack resolves the `@font-face`
`src:` to a `fonts.gstatic.com` URL at build time.

**There are two causes, and they look identical in the log.** Check which one it is before
doing anything else.

**Cause 1 — the fetch failed (a network failure).** There is no on-disk font cache to pre-warm,
so the build is never network-independent. Check egress:

```sh
curl -sS -o /dev/null -w '%{http_code}\n' \
  'https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap'
# → 200 expected; then fetch the woff2 URLs from that CSS and expect 200 for each
```

If egress is healthy, just retry the build. This happened on 2026-11-08: a build that had run
for 26 minutes under heavy swap pressure died this way, and the retry succeeded.

**Cause 2 — the fetch succeeded, and the response is what Turbopack cannot use.** This is what
happened on 2027-01-01, and a retry does **not** reliably fix it.

Google sometimes answers a *multi-weight* request with **extensionless** font URLs —
`https://fonts.gstatic.com/l/font?kit=…&skey=…` — instead of the usual `…/v5/<hash>.woff2`.
Next 16.2.5 builds the font-file query by putting that URL into a query string, and an `&` inside
the URL splits it into two entries, so Turbopack's own parser rejects it:

```
- Execution of <NextFontGoogleFontFileReplacer as ImportMappingReplacement>::result failed
- next/font/google queries have exactly one entry
Error while looking up import map: next/font/google queries have exactly one entry
```

This is intermittent because it depends on which answer Google gives: a request for several
**fixed** weights (`wght@400;500;600;700`) gets the extensionless form often, while a request
for the **variable** range (`wght@100..900`) or for a **single** weight (`wght@400`) does not.
The tell is that egress is healthy — every URL in the CSS fetches with a 200 — and the log
carries the extra line `next/font/google queries have exactly one entry`.

The fix in `src/app/layout.tsx` is to ask for the variable font (`weight: "variable"`) rather
than four separate weights. That is one file per subset, one `@font-face` per file, and the
whole 100–900 range in each — which covers every weight the site uses (400, 500, 600, 700).

**The upstream fix is in Next 16.5.0**, which percent-encodes the query and handles the
extensionless URL form (`vercel/next.js#100158`). Next 16.2.5, 16.3.0 and 16.4.0 do not have
it. Upgrading Next is the durable fix; the one-line change above is what unblocked the build
without an upgrade.

To see the difference for yourself, fetch the CSS both ways and look for the extensionless form:

```sh
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/104.0.0.0 Safari/537.36'
for q in 'wght@400;500;600;700' 'wght@100..900'; do
  echo -n "$q: "
  curl -sS -A "$UA" "https://fonts.googleapis.com/css2?family=Geist:$q&display=swap" | grep -c 'kit='
done
# the first prints a non-zero count; the second prints 0
```

### Protecting the build from the OOM killer

`scripts/deploy.sh` does not set this up for you. On this box the type-check worker still gets OOM-killed unless the build is given a protected memory reservation and is excluded from `earlyoom` (which kills the greediest process at ~5% free RAM).

```sh
CG=/sys/fs/cgroup/system.slice/psalter-build
sudo mkdir -p "$CG"
echo 1258291200 | sudo tee "$CG/memory.min" >/dev/null   # 1200 MiB

setsid nohup bash scripts/deploy.sh > /tmp/psalter-deploy.log 2>&1 < /dev/null &
DEPLOY_PID="$(pgrep -f 'bash scripts/deploy.sh' | head -1)"

# Protect the whole tree, and keep protecting it.
#
# The move has to RACE the deploy's own forks. `npm run build` can start
# within a second of launch, and any process forked BEFORE its parent was
# moved stays in the old cgroup with oom_score_adj 0 — so a one-shot
# "move the PID, then sleep" silently protects nothing. (This was a real
# bug: on 2026-11-08 the build ran for 18 minutes with `oom_score_adj = 0`
# and outside the cgroup, because `npm` had been forked 4 seconds before
# the move.) Re-asserting every 2s closes that window.
#
# The cwd guard matters because this VPS builds more than one project: a bare
# `pgrep -f 'next build'` also matches the *prc* project's build, which would
# then be dragged into this cgroup — sharing our memory.min reservation and
# inheriting our oom_score_adj. Only protect processes rooted in this repo.
is_ours() {
  local cwd
  cwd="$(readlink -f "/proc/$1/cwd" 2>/dev/null || true)"
  case "$cwd" in /home/services/psalter|/home/services/psalter/*) return 0 ;; *) return 1 ;; esac
}
(
  while kill -0 "$DEPLOY_PID" 2>/dev/null; do
    for p in $(pgrep -P "$DEPLOY_PID" 2>/dev/null) $(pgrep -f 'next build' 2>/dev/null); do
      is_ours "$p" || continue
      sudo sh -c "echo $p > $CG/cgroup.procs" 2>/dev/null || true
      echo -1000 | sudo tee "/proc/$p/oom_score_adj" >/dev/null 2>&1 || true
    done
    sleep 2
  done
) >/dev/null 2>&1 &
```

- `setsid` puts the build outside the calling process group, so Claude Code's background-task reaper cannot kill it mid-build (this happened on 2026-11-08 and lost a ~40-minute build).
- `memory.min` stops the kernel reclaiming the build's pages; `oom_score_adj = -1000` keeps both `earlyoom` and the kernel OOM killer away from it. Both are inherited by child processes — **including the jest-worker that runs the type check**, which is what actually needs protecting.
- Verify it worked before you trust it:
  ```sh
  for p in $(pgrep -f 'next build'); do
    cwd=$(readlink -f /proc/$p/cwd 2>/dev/null)
    case "$cwd" in /home/services/psalter*) echo "$p: $(cat /proc/$p/cgroup) $(cat /proc/$p/oom_score_adj)" ;; esac
  done
  ```
  Every line for a psalter build should show `/system.slice/psalter-build` and `-1000`. Lines for
  other projects' builds should be absent — if you see one, the cwd guard was not applied.
- **Remove the cgroup afterwards** — it holds a memory reservation: `sudo rmdir /sys/fs/cgroup/system.slice/psalter-build`. Plain `rmdir` as the `claude` user fails with "Permission denied" (the cgroup dir is `root:root`).

The build also needs ~1.5 GB of **free disk**. `/home/services` is on `/dev/sda`, which runs close to full because the Docker and containerd data-roots live there. `df` hides ~3 GB of it behind ext4's root-reserved block reserve, so a non-root build sees far less than `df` suggests. If the build dies with `ENOSPC`, release the reserve (`sudo tune2fs -m 1 /dev/sda` — reversible with `-m 5`, and it deletes nothing). Do **not** `docker volume prune` to make room: `docker system df` reports ~6.5 GB of "reclaimable" volumes, but those are dangling volumes that may still hold another project's database.

## Environment Variables

See `.env.example` for required keys. Never commit real values; local `.env` is gitignored.

## Workflow

Project tracking lives in **GitHub Issues and Milestones** on this repository. Planning documents (`docs/research/*.md`) hold canonical reference material; day-to-day planning lives in issues. See [`Skills/github-workflow`](https://github.com/mirkanu/skills-public) — or the matching skill in this workspace — for the general comment-on-start / comment-on-finish / branching rules.

**[`docs/roadmap.md`](docs/roadmap.md) is the ordered plan.** OpenSpec's unit is a single change, so it cannot sequence changes; the roadmap is the layer that does. Read it before proposing work: it records what is planned, in what order, what has been deferred (and why), and what is already delivered. Each workstream it names gets its own change under `openspec/changes/`.

### A branch is closed when its work lands

**Archive the change, then delete the branch.** The two are one piece of housekeeping, not
two: an OpenSpec change that is archived but whose branch still stands is a trap for the next
session, which cannot tell whether the branch holds work the archive does not.

When a change is archived:

- the branch that carried it is deleted locally **and** on the remote, once the PR is merged;
- so is the worktree, if it held the branch — the main checkout cannot check that branch out
  until the worktree is gone;
- the branch name is closed the same way whether the PR was squash-merged or a true merge.
  `git branch -d` refuses a squash-merged branch (its commits are not ancestors of `master`),
  and the refusal is not a signal to leave it: check the content instead, and use `-D` when
  the work is demonstrably in `master`.

A branch may be kept deliberately, and the reason is written in the branch's own README.
`archive/inline-staff-zoom` is one: a frozen snapshot of the inline-staff A+/A− zoom feature
at its peak working state, referenced by issue #1.

**The test for "is this branch's work already in master?"** is content, not ancestry. This
repository was rebuilt from scratch, so old branches carry a different lineage from `master`
and `git cherry` reports their commits as unmerged even when the work is present. Check the
files.

### Nothing reaches the public without being asked for

**A draft is a draft.** When asked to *draft*, *write*, *prepare* or *show* something —
a changelog post, an email, a post, a page of copy — the session writes it, shows it to
the operator, and stops. It does not publish it, post it, or send it to anyone. Publishing
is a separate instruction, and the operator gives it separately.

**Publishing to the live site needs the operator's explicit word.** This covers:

- publishing a changelog post (which also emails every subscriber — the publish route
  broadcasts, the edit route deliberately does not);
- writing to the production database;
- deploying to production (`bash scripts/deploy.sh` on the VPS);
- anything else that puts something in front of the congregation.

A green test suite, a successful preview deploy, an operator's approval of the *work* or of
the *merge*, and a sign-off on the preview are each necessary and each not sufficient:
none of them is approval to deploy or to publish. A session that believes a deploy or a
publication is the obvious next step says so in its report and waits.

This is the operator's standing instruction (2026-12-20), recorded after a session
published a changelog post and deployed to production on its own judgement, neither of
which had been asked for. The global rule is rule 10 of the approval contract in
`~/infra/contracts/approval.md`.

## The gsd-dev copy

This repository has a development copy on the **gsd-dev** box, at `~/projects/psalter`. It is a working copy, not a production deploy target: production stays on the Hetzner VPS, and the only deploy path is still `bash scripts/deploy.sh` there. Nothing on the dev copy deploys production.

What is different on that box:

- **Planning runs through OpenSpec.** `openspec/config.yaml` holds the project context every proposal inherits; new work goes in `openspec/changes/<name>/`. The skills are `openspec-propose`, `openspec-apply-change`, `openspec-explore`, `openspec-update-change`, `openspec-sync-specs` and `openspec-archive-change`.
- **`.planning/` is frozen history there** — plain markdown, readable, never written. It holds the reasoning behind past decisions, not the next task.
- **The database is a local `psalter-db` container** (postgres:16, port 5435) restored from the VPS database, so the project's own `DATABASE_URL` works unchanged.
- **Credentials live in Doppler**, read through the `secret` wrapper — never out of a file, never on a command line. The psalter-scoped names are `PSALTER_*` (`PSALTER_DATABASE_URL`, `PSALTER_ANTHROPIC_API_KEY`, `PSALTER_ADMIN_*`, `PSALTER_RESEND_*`, `PSALTER_CF_ACCESS_*`); the box's own `DATABASE_URL`, `ANTHROPIC_API_KEY` and `RESEND_API_KEY` belong to other projects.
- **The box has 3.7 GB of RAM and hosts other services**, so a full `next build` is deliberately not the verification path there. The type check and the test suite are — see "Protecting the build from the OOM killer" above for what to do if a build is run anyway.

### The preview

The dev copy is published at **https://psalter-beta.gsdlabs.dev** — the preview deploy, built and served from the gsd-dev box by the `psalter-preview` service. It is how a change gets looked at in a browser before it goes anywhere near production, and **it is where the operator's human sign-off happens** — see "Preview first" under Deployment.

```bash
psalter-preview deploy    # build into the idle slot, swap, restart
psalter-preview status    # what is running, and where
psalter-preview logs      # the service log
```

The preview differs from production in three deliberate ways: it reads and writes the **local database copy**, never production's; it sends **no analytics** (the Umami website ID is left out of the preview build); and it has **no email credential**, so a password-reset test cannot send a real message to a real precentor.
