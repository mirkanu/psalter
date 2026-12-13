# Design — catalog/tune-reference-flags

## Where the flags come from

`scripts/backfill-tune-prca-fields.ts` imported five fields from Airtable:

| Airtable field | Column | Imported |
|---|---|---|
| `In PRCA Psalter` (checkbox) | `in_prca_psalter` | **no** |
| `Has famous hymn` (checkbox) | `has_famous_hymn` | **no** |
| `Famous Hymn` (text) | `famous_hymn` | yes |
| `# in PRCA Psalter` (number) | `num_in_prca_psalter` | yes |
| `Number in 1979 RP Psalter` (number) | `number_in_1979_rp_psalter` | yes |

The two checkboxes are flags of the data beside them — the same book, the same
hymn — and the import left them at their default `false`.

## The derivation, and how it was checked

Rather than re-importing from Airtable (the base is legacy and scheduled for
decommission, issue #26), the flags are derived from the columns that are
already correct.

The derivation was **verified against the Airtable source** on 2026-12-13, by
fetching all 172 `Tunes` records and comparing the checkbox with the derived
value:

| Flag | Derived from | Airtable true | Mismatches |
|---|---|---|---|
| `in_prca_psalter` | `num_in_prca_psalter IS NOT NULL` | 41 | **0 of 172** |
| `has_famous_hymn` | `famous_hymn IS NOT NULL AND <> ''` | 13 | **0 of 172** |

Zero mismatches, so the migration cannot set a flag wrongly: it reproduces
what Airtable holds.

## The backfill

```sql
UPDATE "tunes"
SET "in_prca_psalter" = ("num_in_prca_psalter" IS NOT NULL)
WHERE "in_prca_psalter" IS DISTINCT FROM ("num_in_prca_psalter" IS NOT NULL);
```

and the same for `has_famous_hymn`. The `IS DISTINCT FROM` guard makes the
statement idempotent — running it twice changes nothing, and it leaves rows
that are already correct untouched.

## Why a script and not a migration

**`drizzle/migrations/` is gitignored in this repository** — `git ls-files
drizzle/` returns nothing, and the two SQL files that exist on this box
(`0000_cynical_ares.sql`, `0001_replace_double_length_with_meter_variant.sql`)
are not in the repository either. A migration file would therefore not be a
durable record of what was applied: it would exist on the machine that wrote
it and nowhere else.

The deploy script does not run migrations either, and both the local and the
production databases were restored from dumps, so the
`drizzle.__drizzle_migrations` bookkeeping table is empty on both —
`drizzle-kit migrate` applies nothing there.

So the change ships a **script**, which is tracked, idempotent, and can be
run against any environment:

```sh
npx tsx scripts/backfill-tune-reference-flags.ts --dry-run   # report
npx tsx scripts/backfill-tune-reference-flags.ts             # apply
```

On the production host it must be run with the production environment
loaded:

```sh
set -a; . /home/services/.env.production; set +a
npx tsx scripts/backfill-tune-reference-flags.ts
```

## A deploy must re-read the database

The backfill was applied to the local database at 20:50 on 2026-12-13, and the
preview was rebuilt at 21:00. **The rebuilt `/tunes` page still had every
flag false** — the filters returned zero results exactly as before, and the
prerendered HTML carried `inPrcaPsalter:false` for all 170 tunes.

The cause is Next's file-system cache. Under a build slot's `cache/` directory
there are two different things:

| | what it holds | worth keeping across a deploy? |
|---|---|---|
| `cache/` (Turbopack's) | compiled artefacts | yes — a cold build costs minutes |
| `cache/fetch-cache` | the rows a query returned | **no** |

`next build` preserves the whole `cache/` directory of a distDir, and
`scripts/deploy.sh` additionally *seeds* the build slot's cache from the live
slot's, so the warm compile cache follows the build. The data cache came along
with it. The entry for `fetchAllTunes` — cached for 24 hours — was older than
the backfill, so the build read the *pre-backfill* rows and prerendered the
page from them.

That makes the project guide's rule wrong as written: "when you change the
database you must trigger a production redeploy, otherwise the ISR-cached
routes keep serving the old content" — a redeploy was not enough, because the
redeploy reused the stale cached rows.

**So the deploy drops the data cache and keeps the compile cache.** In
`scripts/deploy.sh`, after the seed:

```sh
rm -rf "$build_slot/cache/fetch-cache"
```

and in the preview's build step, the same line. The build then reads the
database afresh, and the ISR pages are prerendered from the current rows.

This matters for every future data change, not only this one: the deploy
path is now honest about what it promises.

## Risks

- **The flags change what the tune list shows.** 41 tunes become visible under
  "In PRCA Psalter" and 13 under "Famous Hymn". That is the point.
- **The `/tunes` page is edge-cached for a year.** The change only reaches
  the edge on a production deploy, and the deploy-time purge (issue #151)
  clears the stale entry.
- **A future re-import from Airtable** would set the flags from the checkboxes
  again, which agree with the derivation. No conflict.
