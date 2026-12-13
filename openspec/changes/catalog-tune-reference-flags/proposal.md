# Proposal

## Why

The tune list has two filters built on boolean columns that were never
populated:

- **"In PRCA Psalter"** — `tunes.in_prca_psalter`
- **"Famous Hymn"** — `tunes.has_famous_hymn`

Both columns are `false` for **all 172 tunes**, so both filters return zero
results, always. Issue #153 reports it as "1912 and hymn filters display zero
results on /tunes".

The columns came from Airtable as checkboxes — `In PRCA Psalter` and
`Has famous hymn` — imported by `scripts/backfill-tune-prca-fields.ts`. The
numbers and the names beside them (`# in PRCA Psalter`, `Famous Hymn`) *were*
imported; the two checkboxes were not.

The good news is that both flags are **derivable from the data that is already
correct**, so nothing has to be guessed:

| Flag | True exactly when | Tunes | Verified against Airtable |
|---|---|---|---|
| `in_prca_psalter` | the tune has a `# in PRCA Psalter` number | 41 | all 172 records, **0 mismatches** |
| `has_famous_hymn` | the tune has a `Famous Hymn` name | 13 | all 172 records, **0 mismatches** |

The check was made against the live Airtable base on 2026-12-13: every one of
the 172 `Tunes` records was fetched and the checkbox compared with the
derived value. Both flags correlate perfectly, so the backfill sets each flag
to exactly what the source data says.

## What Changes

- A migration backfills the two flags from the columns beside them.
- The tune list's two filters return the tunes that match them.

No application code changes: the filters were always wired correctly — the
data they read was empty.

## Capabilities

### New Capabilities

- `catalog/tune-reference-flags`: the tune list's reference filters reflect
  the tunes that actually carry the reference.

### Modified Capabilities

None.

## Impact

- **`drizzle/migrations/0002_backfill_tune_reference_flags.sql`** — the
  backfill.
- **`drizzle/migrations/meta/_journal.json`** — the migration is registered.
- **The database** — 41 tunes gain `in_prca_psalter`, 13 gain
  `has_famous_hymn`.
- **The production database** — the migration is applied by hand, because the
  deploy script does not run migrations.
- **A production redeploy** — `/tunes` is a T2 route, edge-cached for a year,
  so the change only reaches the edge when the site is redeployed. The
  deploy-time edge purge (issue #151) handles that side.

## Out of scope

- **#122 and #32** — the SoundCloud URLs: 19 tracks the SoundCloud widget API
  cannot resolve, 5 misfiled, 32 with no recording URL at all. Those need the
  real URLs, which is human work, not a derivation.
- **#30** — 35 tunes with no score sheet. That needs the images.
