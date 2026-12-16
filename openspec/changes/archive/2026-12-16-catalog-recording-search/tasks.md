# Tasks — catalog-recording-search

## 1. The search

- [x] 1.1 `scripts/find-tune-recordings.ts` searches SoundCloud itself — the search page, not a list of accounts — and judges the results by the track's title.
- [x] 1.2 Every candidate is checked twice more: that SoundCloud's oEmbed endpoint resolves it, and that the title names the tune.
- [x] 1.3 The script reports what it rejected as well as what it accepted (`--candidates`), so the answer can be checked rather than trusted.
- [x] 1.4 Run it for the tunes that had been given up on: Kingsfold, Trentham, New Britain, Elrig and Rutherford.

## 2. The record and the data

- [x] 2.1 `src/lib/recording-health.ts` gains the three replacements found by the search.
- [x] 2.2 `scripts/repair-tune-recordings.ts` can give a row whose link was cleared a recording that has since been found (matched by tune name).
- [x] 2.3 The repair is applied to the development database: 3 rows.
- [x] 2.4 `npm run check:recordings` still reports 0 dead, 0 misfiled and 0 drift.

## 3. Verify

- [x] 3.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [x] 3.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [x] 3.3 `openspec validate catalog-recording-search --strict` — valid.
- [x] 3.4 Every candidate is played in the site's own player, not just resolved — a candidate that resolves but does not play is not offered.
- [x] 3.5 Deploy to the preview and check by hand: the three tunes now play their recording; Elrig and Rutherford offer no recording at all. **Verified on the preview at 390 px: `/psalms/88` plays "Psalm 3 (New Britain CM)"; `/tunes/kingsfold` plays "Psalm 110 - Kingsfold"; `/tunes/trentham` plays "Psalm 45(2), Trentham.MP3"; `/tunes/new-britain` plays "Psalm 3 (New Britain CM)"; `/tunes/elrig` and `/tunes/rutherford` open no player at all.**
- [x] 3.6 Screenshot at 390 / 768 / 1440.

## 4. Ship

- [x] 4.1 Open a PR against `master`, referencing issue #122.
- [x] 4.2 Merge, delete the branch, archive this change, and comment the outcome on issue #122. **Done 2026-12-16: PR #199 merged (squash `a3a0f2c`), the branch deleted, this change archived, and the outcome commented.**
- [ ] 4.3 Deploy to production — with the repair run against production's database — **only after the operator has tested it on the preview**.
