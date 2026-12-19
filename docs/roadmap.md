# Roadmap — CPRC Psalter

**This file is the ordered plan.** It exists because OpenSpec cannot hold it:
OpenSpec's unit is *a change* — one proposal, one spec delta, one set of
tasks — and it has no concept of "these changes, in this order". Every
workstream below gets its own OpenSpec change under `openspec/changes/`, and
this file says which one comes next and why.

Read it before proposing anything. `openspec/config.yaml` points here, so
every proposal written by an agent inherits this context.

## The three layers

| Layer | Holds | Lifecycle |
|---|---|---|
| **This file** | The order, the decisions, the gates | Updated as work lands; every change PR touches it |
| **OpenSpec change** (`openspec/changes/<date>-<name>/`) | One workstream: proposal, spec delta, tasks | Archived when the work is done; its spec delta is synced into `openspec/specs/` |
| **GitHub issue** | The per-item durable record: claim, findings, outcome | Closed when the work lands |

`.planning/` is **not** used — it is frozen GSD history, readable, never
written.

## The gate on everything

Merge to `master` via PR → deploy to the preview (`psalter-preview deploy`
on the gsd-dev box) → **the operator tests it in a browser and says it is
good** → only then `bash scripts/deploy.sh` on the production VPS.

A green test suite or a successful preview deploy is not sign-off. Until the
operator has tested on the preview, production is left alone.

## Decisions on the table

| Item | Decision | Why |
|---|---|---|
| **#30** — 35 of 172 tunes have no `score_jpg_url` | **Deferred, not worked.** Not in any workstream | Requires significant human input (which tunes, which image source). Deferred by the operator, 2026-12-19 |
| **#28** — melisma decisions: 21 NULL, 77 `not_approved` | **Deferred, not worked.** Not in any workstream | Requires significant human input (per-tune editorial decisions). Deferred by the operator, 2026-12-19 |
| **#204** — a recording can die between two audits | **Delivered** — close the issue | Implemented by the archived change `2026-12-16-catalog-recording-failsafe` (failsafe + once-per-recording email) |
| **#26** — Airtable exit verification | **Verified in runtime; needs a subscription decision** | No Airtable API call remains in `src/` — only in one-off backfill scripts (`migrate-airtable.ts` and friends). The Airtable subscription is still a cost line; cancelling it is the operator's call |
| **#33** — REQUIREMENTS.md traceability rows | **Stale, close** | It refers to the GSD `requirements.mark-complete` tooling and `REQUIREMENTS.md`, which no longer exist. Planning is OpenSpec now |
| **#41** — re-wire OCR solfège with a Vercel-stored key | **Stale, close** | Superseded by **#42**, which is itself deferred (needs a fresh Anthropic key — a cost decision). The Vercel/Neon framing no longer matches the VPS/Postgres deployment |
| **#192** — the site never plays the YouTube recordings it holds | **Real, still to do** | Verified 2026-12-19: `TuneAudioPlayer` (the only YouTube-capable player) is rendered nowhere, and `YouTubeEmbed` is used only by `/dev/notation-compare`. 108 of 172 tunes hold a `youtube_url` that is never played |
| **#42** — OCR re-enable | **Deferred** | Needs a fresh psalter-scoped Anthropic key: a spend decision, not a build decision |
| **#60** — bot protection | **Open question, not planned** | Answer it deliberately, with the zone's own posture in mind (`cprc.co.uk` runs `security_level = medium` with `browser_check`, which already challenges non-browser clients) |

## Workstreams, in order

### Workstream 1 — Tracker hygiene (no code change)

*Smallest work, and it makes the rest of this file trustworthy.*

- Verify and close **#26** (record the verification, leave the subscription
  decision to the operator).
- Close **#33** and **#41** as stale, with the reason above.
- Close **#204** as delivered, pointing at the archived change.
- Re-word **#30** and **#28** so they carry the verified current numbers
  (35 NULL JPGs; 21 NULL / 77 `not_approved` melisma decisions) and the
  "deferred — needs human input" state, so no session re-opens them.
- Milestone the 18 open "Beta enhancements (not started)" issues into named
  sprints so the order below is visible in GitHub too.
- Tidy the repo and bring `README.md` up to date (**#75**).

### Workstream 2 — The browser cache (the last real defect)

*OpenSpec change: `openspec/changes/browser-cache-revalidation/` (exists, tasks untouched).*

After any deploy, a returning visitor's own browser can serve the pre-deploy
HTML for a year: its JS chunks are gone, the client throws `ChunkLoadError`,
and the page shows "Could not load this psalm".

**Verified live 2026-12-19 on the production domain:**

- Origin, direct to the VPS (`127.0.0.1:3005`): `Cache-Control: public,
  s-maxage=31536000, stale-while-revalidate=604800` — **no `max-age`**.
- Through Cloudflare (`psalter.cprc.co.uk`): `Cache-Control: public,
  max-age=31536000, s-maxage=31536000, stale-while-revalidate=604800`,
  `cf-cache-status: MISS`.

The browser's one-year cache is imposed by the cache rule's `browser_ttl` in
`override_origin` mode — the rule overrides the origin's own header. The
edge half of this was fixed at deploy time (**#151**: the deploy purges the
`cprc.co.uk` edge cache with `PSALTER_CF_CPRC_CACHE_PURGE_TOKEN`); the
browser half was explicitly out of scope then and is still open.

**Work:** re-scope the change from the retired `psalter.gsdlabs.dev` rules
to the rules on the `cprc.co.uk` zone, then change those rules so the
browser revalidates. The edge TTL does not change.

**Blocker — one credential, from the operator.** No credential on this box can
read or write the `cprc.co.uk` cache rules:

| Credential | What it is | What it can do |
|---|---|---|
| `PSALTER_CF_CPRC_CACHE_PURGE_TOKEN` | Cache Purge on `cprc.co.uk` | Purge the edge. `GET /zones` lists the zone; `GET /zones/{id}/rulesets` returns **401 Authentication error** |
| `PSALTER_CF_ACCESS_CLIENT_ID` / `_SECRET` | A Cloudflare **Access** service token | Authenticates a client to an Access-protected app. Carries **no zone API permissions at all** — it cannot read or write cache rules |
| `CLOUDFLARE_API_TOKEN` (shared) | gsdlabs.dev vault | 401 on the `cprc.co.uk` rulesets endpoint |
| `CLOUDFLARE_GLOBAL` | A global API key, not a bearer token | "Invalid access token" as a bearer |

Needed: a Cloudflare API token with **Zone → Cache Rules → Edit** on
`cprc.co.uk` (and Cache Rules Read), stored in the psalter Doppler vault as
`PSALTER_CF_CPRC_CACHE_RULES_TOKEN` and read through `secret`. The operator
mints it in the Cloudflare dashboard; the agent never handles the value.

### Workstream 3 — The operator-suggested features

*All four were asked for by Emily-Kate while using the beta preview, all are
small, all are checkable on the preview.*

1. **#169** — breadcrumbs on the section pages (Tunes, Explore, Psalms).
2. **#170** — make the single-tune page tabs prominent, and mark the active
   tab's content.
3. **#171** — dismiss popup surfaces with a swipe gesture, not only a button,
   a backdrop tap or Escape.
4. **#155** — a wireframe placeholder while the tune score JPG loads (it is
   the slowest thing on a psalm page).

### Workstream 4 — Recordings

1. **#192** — play the YouTube recordings the site already holds. A
   provider-agnostic recording source (SoundCloud widget when the SoundCloud
   recording plays, YouTube embed when it does not), with a layout decision
   as well as a wiring one: the sing view's mini bar is 80 px tall in
   recording mode and a 16:9 embed does not fit that profile — it has to
   work on a phone.
2. **#138** — capture "this tune does not fit this psalm" feedback. This is
   the input to a recommended-tune revision, and it feeds **#96**
   (`referencedBy` metadata on psalm rows, so unused tunes are visible and
   cheaply evictable).

### Workstream 5 — Larger work, later

- **#22** — expand admin inline-edit to cover all tune and psalm metadata.
- **#20** — full audit of syllable-to-note alignment across approved tunes,
  against `docs/research/lyric-to-note-alignment.md`.
- **#86** — Messianic features on both `/explore` and `/psalms/[id]`.
- **#4** — auto-crop white margins from tune score JPGs.
- **#3** and **#1** — staff split-leaf digital notation and inline staff
  zoom: history and future direction. Code paths are preserved on `master`;
  these are decisions to revisit, not bugs.
- **#23**, **#152**, **#35**, **#68**, **#9**, **#7** — also in the
  "Beta enhancements" milestone, and also not yet in a workstream of their
  own. They are candidates for the next planning round.

## Open issues not yet in a workstream

Nothing open is dropped silently. These are open and unassigned; each needs a
decision — into a workstream, deferred, or closed.

| Issue | What it is |
|---|---|
| **#224** | The homepage "New" banner should link to the major changelog only, ignoring minors |
| **#223** | A new precenting set should default to PM if the user's last selection was PM |
| **#198** | The share thumbnail is wrong (Facebook and friends) |
| **#201** | Every recording the site plays is another congregation's upload — should the church host its own? A decision, not a build |
| **#60** | Bot protection — see the decisions table above |
| **#11** | Discussion: a separate revision-tracked repo for CPRC recommended-tune decisions |
| **#42** | OCR re-enable — deferred, needs a fresh Anthropic key |
| **#26** | Airtable subscription — the code is clear of Airtable; the cost line is not |
| **#27** | Phase 14 Launch Polish — historical closure record |
| **#30**, **#28** | Deferred for human input — see the decisions table |

## How a workstream ends

1. The OpenSpec change's tasks are ticked and its spec delta is synced into
   `openspec/specs/`.
2. The change is archived under `openspec/changes/archive/`.
3. This file moves the workstream down (or marks it done) and records what
   was deliberately left out.
4. The GitHub issue is closed with what changed, what was measured, what was
   verified, and what was deliberately left out.

**Last updated: 2026-12-19.**
