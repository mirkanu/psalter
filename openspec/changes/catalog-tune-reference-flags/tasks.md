# Tasks — catalog/tune-reference-flags

## 1. The backfill

- [x] 1.1 Add `scripts/backfill-tune-reference-flags.ts` — the two `UPDATE`s, each guarded with `IS DISTINCT FROM` so it is idempotent, with a `--dry-run` mode that reports what would change.
- [x] 1.2 **Why a script and not a migration:** `drizzle/migrations/` is gitignored in this repository and the deploy script does not run migrations, so a migration file would not be a durable record of what was applied.
- [x] 1.3 Verify the derivation against the Airtable source: fetch every `Tunes` record and confirm the checkbox agrees with the derived value for all 172. **Done 2026-12-13: zero mismatches for both flags.**
- [x] 1.4 Apply it to the local database and confirm: 41 tunes `in_prca_psalter`, 13 `has_famous_hymn`, 172 total. **Done — and re-run from a cleared state, so the script is known to do the work rather than the state being right by accident.**

## 2. Verify

- [ ] 2.1 The tune list's "In PRCA Psalter" filter returns tunes, and every one of them appears in the PRCA Psalter.
- [ ] 2.2 The tune list's "Famous Hymn" filter returns tunes, and every one of them has a famous hymn.
- [ ] 2.3 The CSV export's "In PRCA Psalter" column now says "Yes" for those tunes.
- [ ] 2.4 Nothing else in the tune list changes — the row count, the sort order and the other columns are untouched.

## 3. Ship

- [ ] 3.1 Open a PR against `master`, referencing issue #153.
- [ ] 3.2 Merge, delete the branch, archive this change, and comment the outcome on the issue.
- [ ] 3.3 Run `scripts/backfill-tune-reference-flags.ts` against the **production** database (with the production env loaded) and redeploy, so the edge-cached `/tunes` page stops serving the old copy. **Production deploys wait for the operator's preview sign-off.**
