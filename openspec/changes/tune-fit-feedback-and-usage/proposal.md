# Proposal

## Why

Two questions the site cannot answer, which together decide whether a recommended tune
is right.

**"Does this tune fit this psalm?"** Only a person who has sung it can say. The site
has no way to hear that answer: it collects free-text feedback from the footer, but
nothing records *which tune* a person thought wrong for *which psalm*, so the answer
is lost in a mailbox. Issue #138 is that gap — "Sam just told me Ostend doesn't fit
Ps 10" is exactly the sentence the site currently cannot hold.

**"How widely is this tune used?"** The reference graph exists, and most of it is
already shown: `psalm_version_tunes` (216 rows, 184 of them the recommended tune for a
psalm version), `psalm_version_historical_tunes`, `service_items` (936 rows recording
what was actually sung), and `set_items` (the precentors' own sets). The tune list
already has a "Psalms" column and the tune page already lists its recommended and other
psalms. What is missing is the other half of the question — what the congregation
**actually** sang and chose — and any view of the tunes that **nothing** references:
69 of the 172 tunes are referenced by no psalm link, no service and no historical link,
and no page, script or report says so.

They are planned as one change because the first answer is only actionable beside the
second. "Ostend doesn't fit Ps 10" means little on its own; it means a great deal
beside the knowledge that Ostend is the recommended tune for Ps 10 and for six other
psalms, or for none.

## What Changes

- **#138 — "This tune does not fit this psalm" can be said, and is recorded.** A
  small control on the psalm page, beside the recommended tune, and one beside a tune
  in a precenting set, lets a visitor or a precentor report that a tune does not suit
  a psalm, with an optional note. The report is stored against the **pair** — the
  psalm, the psalm version and the tune — and emails the operator. It appears in the
  admin area grouped by pair, with the number of times each pair has been reported,
  because the question a revision asks is "how often, and how widely is this tune used
  elsewhere?".
- **#96 — the use of a tune is visible.** The tune page shows how often the tune was
  actually sung in services and how often precentors have chosen it, beside the psalms
  that recommend it that the page already lists. The tune list carries the same usage
  signal. And an admin-only report lists the tunes that nothing references, so a tune
  nothing uses is visible rather than merely present in a table of 172 rows.
- **#96 — re-scoped, and the reason is recorded.** The issue as filed proposed a
  `referencedBy` JSONB column on the `psalms` and `tunes` tables, populated from
  static psalm metadata, so that unused tunes could be found and evicted cheaply.
  That shape is obsolete, twice over. The storage rationale died with Neon and Vercel
  on 2026-11-08 — the issue's own comment says so, and `tunes` is 172 rows on a
  Postgres volume with no ceiling to optimise against. And the *reference graph the
  column would have held already exists*: `psalm_version_tunes` is the psalm-to-tune
  link, with `is_primary` and `is_backup`, and `fetchAllTunes()` already computes
  `recommendedPsalmIds` from it — the tune list's "Psalms" column and the tune page's
  "Recommended Psalms + Other Psalms" are that graph, surfaced. A second, denormalised
  copy of it would be a second thing to keep in step with the first. What the issue's
  comment identifies as surviving — "surface tune usage (psalms + precentor sets) on
  the tune page and in the tune picker" — is what this change does, using the joins
  that are already there and adding the two that are missing: what was really sung,
  and what nothing references.

Out of scope, deliberately: deleting or retiring a tune (destructive, and a decision
about the congregation's music rather than a query); the precenting-set picker being
re-sorted by usage (the picker already sorts by how many psalms recommend a tune, and
changing that changes what a precentor sees on a Sunday morning); a revision-tracked
repository for recommended-tune decisions (issue #11); any change to the read path of
the public pages, which are prerendered at deploy time as they always have been.

## Capabilities

### New Capabilities

- `catalog/tune-fit-feedback`: capturing, recording, notifying and reviewing "this
  tune does not fit this psalm" — the report against the psalm-and-tune pair.
- `catalog/tune-usage`: how widely a tune is used — what was really sung, what
  precentors chose, and which tunes nothing references.

### Modified Capabilities

None. No existing requirement changes behaviour: the recommendation graph is already
surfaced and stays as it is, and the two new capabilities add what is missing beside
it.

## Impact

**New code**

- A store for the reports — a `tune_fit_feedback` table, created on demand as
  `recording_health` is (`src/lib/recording-health-schema.ts`), because the deploy
  path does not push the schema — and a query module for reading them back grouped by
  pair.
- `POST /api/tune-fit-feedback`: unauthenticated, rate-limited with the site's
  existing limiter (`src/lib/rate-limit.ts`), validated against the psalm and tune the
  report names, storing the pair and emailing the operator through the site's shared
  mail primitive (`src/lib/email.ts`), the way the recording alert does. **The report
  goes to one address** — the site's feedback address, `manuelkuhs@gmail.com` by
  default — **and to nobody else.**
- The report control on the psalm page and in the precenting set's item row.
- An admin-only page for the reports, and an admin-only report of the tunes nothing
  references.
- A usage query — what was sung in services, what precentors chose — and its
  presentation on the tune page and in the tune list.

**Changed code**

- `src/app/psalms/[id]/page.tsx` — the recommended-tune area gains the report control.
- `src/components/precent/SetItemRow.tsx` — the row that already edits a verse range
  inline gains the report control beside it.
- `src/app/tunes/[slug]/page.tsx` and `src/components/tunes/TuneTable.tsx` — the usage
  figures are shown.
- `src/app/admin-only/` — two new pages, beside the existing feedback page.

**Numbers this change is planned against** (development database, 2026-12-20): 172
tunes; 216 psalm-to-tune links, of which 184 are the recommended tune for a psalm
version and 39 are a backup; 76 tunes with no recommended or backup link; **69 tunes
referenced by nothing at all**; 92 tunes appearing in the 936 rows of recorded
services; 97 precenting-set items, of which 6 name a tune.

**Specs affected**: `catalog/tune-fit-feedback` (new), `catalog/tune-usage` (new).

**Gate**: merge to `master` through a PR, deploy to the preview
(`psalter-preview deploy`), the operator tests it on `psalter-beta.gsdlabs.dev`, and
only then a production deploy. The usage figures on the public pages change only at a
redeploy, as every other figure on those pages does.
