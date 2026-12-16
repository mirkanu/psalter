# Tasks — catalog-recording-failsafe

## 1. The record

- [x] 1.1 `src/db/schema.ts` gains a `recording_health` table: the canonical address, the tune's name, whether it plays, when it was last checked, the title it resolved to, and when the congregation was told.
- [x] 1.2 The table is created on demand (`src/lib/recording-health-schema.ts`, an idempotent statement) and pushed to the development copy with `npm run db:push`. `scripts/recording-health-table.sql` holds the same statement for an operator who would rather run it by hand.

## 2. The check

- [x] 2.1 `src/lib/recording-check.ts` probes a recording with SoundCloud's oEmbed endpoint, with a timeout, and never throws.
- [x] 2.2 `src/app/api/recordings/health/route.ts` answers from the record, and only checks when the record is older than 12 hours.
- [x] 2.3 The route refuses any address the site does not offer, so it cannot be used to make the site fetch arbitrary things.
- [x] 2.4 The route is rate limited like the other public routes (60 a minute per address).

## 3. The notification

- [x] 3.1 `src/lib/recording-alert-email.ts` builds the message (a pure builder) and sends it through the shared `sendEmail`, which never throws.
- [x] 3.2 The email is sent only when the record has never been notified. The claim is taken from the row itself, so two visitors arriving together produce one email; a mail outage releases the claim so a later visit tries again.
- [x] 3.3 The email names the recording and the page where it was found.

## 4. The visitor

- [x] 4.1 `src/hooks/useRecordingHealth.ts` asks the route once per recording, and treats a failure or a timeout as "it plays".
- [x] 4.2 `src/components/recording/RecordingEmbed.tsx` shows the player only once the check says it plays; otherwise it shows a plain notice in the player's place. The player is not visible while the answer is awaited, so the recording service's own error message never flashes.
- [x] 4.3 The sing view's bar (which the tune page reuses), the tune list's row and the legacy view's frame all use it.
- [x] 4.4 Tests: the check is answered from the record; a stale record is checked again; an unknown address is refused; the notification is sent once and not again; the embed is replaced by a notice when the recording is dead and shown when the check cannot be made.

## 5. Verify

- [x] 5.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [x] 5.2 The type check passes (`npx tsc --noEmit` reports nothing in the changed files; the failures it does report are in `*.test.*` files, which `next build` ignores).
- [x] 5.3 `openspec validate catalog-recording-failsafe --strict` — valid.
- [x] 5.4 On the preview: a tune whose recording is dead shows the notice, and the email arrives once. **Verified on the preview at 390 px: with Crimond pointed at a recording that does not exist, `/psalms/23` and `/tunes/crimond` show "This recording is no longer available." and open no SoundCloud frame, while `/tunes/kingsfold` still plays its recording. The email was sent once — the row's `notified_at` was set and a second request did not send another. The database was put back afterwards.**

## 6. Ship

- [x] 6.1 Open a PR against `master`. — **Done 2026-12-16: PR #202 opened.**
- [x] 6.2 Merge, delete the branch, archive this change. — **Done 2026-12-16: PR #202 merged (squash), the branch deleted, this change archived.**
- [ ] 6.3 Deploy to production **only after the operator has tested it on the preview**. — **Waiting for the operator's sign-off; the whole batch is still un-deployed.**
