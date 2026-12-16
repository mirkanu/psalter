# Tasks

## 1. Search

- [x] 1.1 Search SoundCloud for every tune that holds no recording
      (`npm run find:recordings "<tune>"`), 33 tunes.
- [x] 1.2 Judge every candidate by its title, and record the judgement —
      what was accepted and what was rejected, and why.

## 2. The record

- [x] 2.1 Add the record of the recordings found to
      `src/lib/recording-health.ts`: the tune, the recording's address, and
      why that recording is the tune.
- [x] 2.2 Export it beside the existing entries, so the audit script and the
      repair script read one record.
- [x] 2.3 Test it: every recorded address is a SoundCloud address, every
      entry names a tune and carries a reason.

## 3. The repair

- [x] 3.1 `scripts/repair-tune-recordings.ts`: a row that holds no recording
      link and whose tune is in the record gets that recording.
- [x] 3.2 The script still reports before it writes, and is still idempotent.
- [x] 3.3 Run it against the development database, dry run first, then
      `--apply`.

## 4. Verify

- [x] 4.1 `npm run check:recordings` — every address the site now offers
      resolves.
- [x] 4.2 `npx tsc --noEmit` and `npx vitest run` — unchanged from
      `master`.
- [x] 4.3 In a browser: the seven tunes offer a player, and the player
      plays.

## 5. Land it

- [x] 5.1 Commit on a branch named for issue #32, open a PR, merge it.
      (`feature/recording-catalogue` → PR #207, merged.)
- [x] 5.2 Deploy to the preview and hand it to the operator for sign-off.
      (Deployed and verified; the operator's sign-off is still to come.)
- [x] 5.3 Comment the outcome on issue #32.
- [ ] 5.4 Run the repair against production's database when the batch
      deploys. (Not yet: production waits for the operator's sign-off.)
