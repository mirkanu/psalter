# Tasks — catalog-recording-data

## 1. The search

- [ ] 1.1 Crawl every SoundCloud account the site's recordings live in (13 accounts, 1,662 tracks) and match by the track's **title**, not its slug.
- [ ] 1.2 Find a live recording of the same tune for the four tunes that had been given up on, preferring the same psalm as the deleted recording.
- [ ] 1.3 Confirm that Kingsfold, Elrig and Trentham have no recording of that tune anywhere on those accounts.

## 2. The record

- [ ] 2.1 `src/lib/recording-health.ts` gains the four replacements, and loses the four entries that now have one.
- [ ] 2.2 The record stays in the repository: it is the repair script's input, the audit's yardstick, and the safety net for a link put back.

## 3. The repair

- [ ] 3.1 `scripts/repair-tune-recordings.ts` reports every change before it makes one, writes only with `--apply`, and matches on the canonical URL.
- [ ] 3.2 The script is idempotent: a second run reports that there is nothing to repair.
- [ ] 3.3 Run it against the development database: 15 tunes get a live recording, 5 are cleared.
- [ ] 3.4 `npm run check:recordings` then reports 0 dead, 0 misfiled and 0 drift.
- [ ] 3.5 The same script runs against production's database as part of the deploy.

## 4. Verify

- [ ] 4.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [ ] 4.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [ ] 4.3 `openspec validate catalog-recording-data --strict` — valid.
- [ ] 4.4 Deploy to the preview and check by hand: `/psalms/1` (St. Peter — a recording now plays), `/psalms/4` (Wallace), and a tune with no recording at all.
- [ ] 4.5 Screenshot at 390 / 768 / 1440.

## 5. Ship

- [ ] 5.1 Open a PR against `master`, referencing issues #122 and #32.
- [ ] 5.2 Merge, delete the branch, archive this change, and comment the outcome on issue #122.
- [ ] 5.3 Deploy to production — with the repair run against production's database — **only after the operator has tested it on the preview**.
