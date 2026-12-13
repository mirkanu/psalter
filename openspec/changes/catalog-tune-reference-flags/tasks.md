# Tasks — catalog/tune-reference-flags

## 1. The backfill

- [x] 1.1 Add `scripts/backfill-tune-reference-flags.ts` — the two `UPDATE`s, each guarded with `IS DISTINCT FROM` so it is idempotent, with a `--dry-run` mode that reports what would change.
- [x] 1.2 **Why a script and not a migration:** `drizzle/migrations/` is gitignored in this repository and the deploy script does not run migrations, so a migration file would not be a durable record of what was applied.
- [x] 1.3 Verify the derivation against the Airtable source: fetch every `Tunes` record and confirm the checkbox agrees with the derived value for all 172. **Done 2026-12-13: zero mismatches for both flags.**
- [x] 1.4 Apply it to the local database and confirm: 41 tunes `in_prca_psalter`, 13 `has_famous_hymn`, 172 total. **Done — and re-run from a cleared state, so the script is known to do the work rather than the state being right by accident.**

## 2. The deploy must re-read the database

- [x] 2.1 **Found while verifying:** a rebuild after the backfill still served the *pre-backfill* rows. Next's build slot keeps a `cache/fetch-cache` — the rows a query returned — and both `scripts/deploy.sh` (which seeds the build slot's cache from the live slot's) and `next build` (which preserves it) carried the stale entry forward, so the build prerendered `/tunes` from it.
- [x] 2.2 `scripts/deploy.sh` drops `cache/fetch-cache` from the build slot after the seed, so the build reads the database afresh. The compile cache stays warm.
- [x] 2.3 The preview's build step (`psalter-preview`, in the box's `infra` repository) does the same.
- [x] 2.4 Rebuild the preview and confirm the flags are in the prerendered page (`inPrcaPsalter:true` for 41 tunes).

## 3. Verify

- [ ] 3.1 The tune list's "In PRCA Psalter" filter returns tunes, and every one of them appears in the PRCA Psalter.
- [ ] 3.2 The tune list's "Famous Hymn" filter returns tunes, and every one of them has a famous hymn.
- [ ] 3.3 The CSV export's "In PRCA Psalter" column now says "Yes" for those tunes.
- [ ] 3.4 Nothing else in the tune list changes — the row count, the sort order and the other columns are untouched.

## 4. Ship

- [x] 4.1 PR #180 — the backfill script and the change's planning artefacts.
- [ ] 4.2 A follow-up PR with the deploy cache fix, after the preview confirms the filters work.
- [ ] 4.3 Merge, delete the branch, archive this change, and comment the outcome on issue #153.
- [ ] 4.4 Run `scripts/backfill-tune-reference-flags.ts` against the **production** database (with the production env loaded) and redeploy, so the edge-cached `/tunes` page stops serving the old copy. **Production deploys wait for the operator's preview sign-off.**
