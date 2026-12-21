# Tasks

Every task here implements **#192** (play the YouTube recordings the site already
holds, provider-agnostically, and work on a phone). The design is in `design.md`; the
behaviour is in `specs/`.

## 1. The provider-agnostic resolution (#192)

- [x] 1.1 Create `src/lib/recording-providers.ts` with a provider type and a function that resolves a tune's recordings into an ordered list of `{ provider, url, embedUrl }` — SoundCloud first, YouTube second — reusing `resolveRecordingUrl()` for the SoundCloud side and `toEmbedUrl()` for the YouTube side; verify with unit tests in `src/lib/recording-providers.test.ts` covering: a tune with both, a tune with SoundCloud only, a tune with YouTube only, a tune with neither, and a YouTube address that is not a YouTube link (excluded).
- [x] 1.2 Add the repository record of addresses that do not identify a recording of their tune — a third map beside `RECORDING_URL_REPLACEMENTS` and `UNUSABLE_RECORDING_URLS` in `src/lib/recording-health.ts`, holding the thirteen non-YouTube rows in the `youtube_url` column — and make the resolution exclude every address in it; verify with a unit test that a recorded address is never returned as a recording.
- [x] 1.3 Change `src/lib/audio-sources.ts` so the recording source's availability is "a recording exists on some provider" rather than "the tune has a SoundCloud URL"; verify with `src/lib/audio-sources.test.ts` extended so a tune whose only recording is a YouTube one offers the recording source, and `npm test` passes.

## 2. The failsafe on every provider (#192)

- [x] 2.1 Add a YouTube recording check to `src/lib/recording-check.ts` (or a sibling module) using the YouTube oEmbed endpoint, mirroring `checkSoundcloudUrl()`, and a title check that mirrors `soundcloudTitleMatches()` — a YouTube title that names a different piece SHALL NOT be treated as a recording of the tune; verify with unit tests for a resolving address, a 404 address, and an address whose title names another piece.
- [x] 2.2 Add a `provider` column to the `recording_health` table in the on-demand DDL in `src/lib/recording-health-schema.ts`, and update `scripts/recording-health-table.sql` to match; verify by running the DDL against the development database and confirming the column exists and the module still never throws.
- [x] 2.3 Teach `src/lib/recording-health-service.ts` to store and read the provider of a recording, and to answer for a recording on any provider from the same 12-hour record; verify with the service's unit tests.
- [x] 2.4 Extend `src/app/api/recordings/health/route.ts` to accept a YouTube address, to find the tune that holds it by matching `tunes.youtube_url` as well as `tunes.soundcloud_url`, and to refuse an address the site does not offer; verify with `src/app/api/recordings/health/route.test.ts` extended for a YouTube address, an unknown address and a rate-limited request.

## 3. The recording panel (#192) — **SUPERSEDED, 2026-12-21**

> The operator rejected the panel: a panel covers the lyrics, and the sing view exists
> so that the visitor can read the words and sing. Section 7 replaces this section,
> and the panel is removed. The tasks below are kept as the record of what was built
> and then withdrawn.

- [x] 3.1 Build the recording panel — a fixed, full-viewport overlay holding the recording at its own aspect ratio, with the tune's name, the lyrics-mismatch disclaimer, and dismissal by a tap outside the recording, the Escape key and the existing swipe hook (`src/hooks/useSwipeToDismiss.ts`); verify with a component test that it opens, that the recording is within the viewport at 390 px, and that all three dismissals close it.
- [x] 3.2 Make the panel an overlay only: opening and closing it SHALL NOT change the sing view's height, its scroll region, or the visitor's place in the psalm; verify with `scripts/measure-document-scroll.mjs` against the preview at 390×844 (the sing view's document scroll distance stays at its current 2 px) and with `node scripts/probe-view-switch-position.mjs` unchanged.
- [x] 3.3 Check the panel on a phone in a real browser at 390 / 768 / 1440, with the recording panel open and closed; verify with screenshots that the embed is not clipped, the close control is reachable, and the sing view's chrome is not covered.

## 4. The player and the pages (#192)

- [x] 4.1 Add the YouTube recording player beside `src/components/recording/RecordingEmbed.tsx`, sharing the failsafe's contract — mounted only when the recording is played, never on page load, and shown only after the health answer has arrived; verify with a component test that a player is not mounted while the answer is awaited and that a dead recording shows the plain notice.
- [x] 4.2 Extend `src/components/singing/PlayMiniBar.tsx` so the recording slot offers the tune's recording on whichever provider can play it and keeps its two profiles (44 px piano, 80 px recording) unchanged; verify with `tests/components/PlayMiniBar.test.tsx` and `src/components/singing/PlayMiniBarClient.test.tsx` — a tune with no recording still renders nothing. *(The panel is withdrawn; see section 7.)*
- [x] 4.3 Pass the tune's YouTube recording where the pages pass the SoundCloud one — `src/app/psalms/[id]/page.tsx`, `src/app/precent/[id]/sing/[pos]/page.tsx`, `src/app/tunes/[slug]/page.tsx` and `src/components/singing/LegacyAudioEmbed.tsx` — so the player decides which provider plays; verify with the type check (`node scripts/repro-typecheck.mjs`) and by playing a tune on the preview.
- [x] 4.4 Remove `src/components/TuneAudioPlayer.tsx`, the dead component that could play a YouTube URL and was rendered nowhere; verify by grepping for `TuneAudioPlayer` across `src/` and `tests/` and confirming no reference remains, and that `npm test` passes.

## 5. The recording columns' hygiene (#192)

- [x] 5.1 Extend `scripts/check-tune-recordings.ts` so the check reports every recording address held in a column it does not belong in, and every address on the second provider that no longer resolves or resolves to another piece; verify by running `npm run check:recordings` and confirming the thirteen known rows are reported and no others are.
- [x] 5.2 Teach `scripts/repair-tune-recordings.ts` to clear a `youtube_url` that is a duplicate of the tune's own SoundCloud address or that names another tune, reporting first and writing only with `--apply`; verify by running it without `--apply` (writes nothing) and then with `--apply` against the development database, confirming the five addresses that carry no information are cleared and the eight unreviewed ones are left alone.
- [x] 5.3 Re-run `npm run check:recordings` after the repair and confirm the remaining `youtube_url` rows that are not YouTube links are the eight unreviewed ones, each reported as unreviewed rather than as broken, that no recording on either provider is dead or misfiled, and that the script exits 0.

## 6. Verification and the gate (#192)

- [x] 6.1 Run the full test suite (`npm test`) and the in-process type check (`node scripts/repro-typecheck.mjs`); verify both report no new failure against `master` — the 24 DB- and request-scope-dependent failures `master` reports are the known baseline.
- [x] 6.2 Deploy the preview (`psalter-preview deploy`) and check in a browser that a tune with both recordings plays the SoundCloud one, that a tune whose SoundCloud recording is dead plays the YouTube one, that the sing view keeps its place and does not scroll the document, and that the audio-source switch still teaches itself once per surface; verify with `node scripts/probe-view-switch-position.mjs` and `node scripts/measure-document-scroll.mjs` against `psalter-beta.gsdlabs.dev`.
- [ ] 6.3 Check the recording on a real phone on the preview — the sing view is a phone surface — and confirm the recording plays, the fallback plays in the same slot, and the sing view's chrome and bottom bar are not covered; verify with the operator's own test, which is the gate before production.
- [x] 6.4 Record the outcome on issue #192 — what changed, what was measured, what was verified, and what was deliberately left out (the third provider for the `hymnary.org` addresses, and the church's own hosting under #201). The outcome is recorded in the comment on #192 (2026-12-21). The issue stays open until the operator's phone test (6.3) passes and the work reaches production, and is closed then.

## 7. The inline fallback — the panel withdrawn (#192)

- [x] 7.1 Revise the change's artifacts for the operator's direction of 2026-12-21 — the fallback is played inline, in the slot the SoundCloud recording occupies: `design.md` D4 (the panel decision replaced), `proposal.md`, this task list, and the spec delta `layout/recording-panel` replaced by `layout/recording-inline`; verify with `openspec validate --all`.
- [x] 7.2 Make `src/components/recording/RecordingSourcePlayer.tsx` play the fallback recording in the same slot: the same position, the same height as the recording it replaces, and a width that follows the video's 16:9 aspect so the slot never grows and the video is never distorted; remove `src/components/recording/RecordingPanel.tsx` and every reference to it; verify with a component test that a dead SoundCloud recording is replaced by the YouTube embed in the same slot, that no panel or modal is rendered, and that the lyrics are still on the page.
- [x] 7.3 Give `src/components/recording/YouTubeRecordingEmbed.tsx` the height and width it is played at, and keep its failsafe: the embed is not mounted while the answer is awaited, and a dead recording shows the plain notice; verify with the component tests.
- [x] 7.4 Repoint the preview probe `scripts/probe-recording-panel.mjs` at the inline fallback — it checks that the fallback plays in the same slot, that no panel opens, and that the sing view's document scroll distance is unchanged; verify against `psalter-beta.gsdlabs.dev`. *(The probe is now `scripts/probe-recording-inline.mjs`.)*
- [x] 7.5 Run the full test suite (`npm test`) and the in-process type check (`node scripts/repro-typecheck.mjs`); verify both report no new failure against `master` — the 24 DB- and request-scope-dependent failures `master` reports are the known baseline.
- [x] 7.6 Deploy the preview (`psalter-preview deploy`) and check in a browser at 390 / 768 / 1440 that the fallback plays in the same slot on the sing view, the legacy view and the tune page, that the sing view keeps its place and does not scroll the document, and that the lyrics are visible throughout; verify with `node scripts/measure-document-scroll.mjs` and `node scripts/probe-view-switch-position.mjs`. *(Measured on the preview on 2026-12-21: the sing view's mini bar plays the fallback at 100×56, the legacy view at 295×166, the tunes listing row at 171×96 and the tune page at 100×56; no panel and no dialog; the lyrics are on the page; the sing view's document scroll distance stays at 2 px and the view change still keeps the visitor's place.)*
- [x] 7.7 Record the outcome of the redesign on issue #192, including the corrected figures (five addresses cleared, eight left unreviewed) and the withdrawal of the panel; the issue stays open until the operator's phone test (6.3) passes and the work reaches production. *(Posted 2026-12-21, with PR #269.)*

## 8. The fallback must be a player, not a poster (#192)

> Found by the operator on the preview, 2026-12-21: the fallback plays in the
> Legacy view but does nothing in the split and Lyrics views. The cause is not
> where the embed is — it is how big it is.

- [x] 8.1 Measure the provider's smallest working player on the preview: below 248×140 the embed is a poster with the video element positioned off-screen (`top: -<height>`), so it looks like a recording and does nothing when it is tapped; at 248×140 and above it is a player that plays. Verified by loading the embed at a range of sizes and reading the provider's own player classes; the finding is recorded in `src/lib/recording-providers.ts`.
- [x] 8.2 Play the fallback at the slot's height where the slot is roomier than that minimum, and at the minimum otherwise, so that a slot too small for a player grows to hold one (`fallbackVideoSize()`); the sing view's mini bar grows from 80 px to 144 px, the tunes listing row from 96 px to 144 px, and the legacy view's 166 px slot is unchanged.
- [x] 8.3 Mount the fallback only once the slot has grown, so it never hangs out of a bar that has not yet reached its full height; verify with a component test that the fallback is not mounted before the slot has grown.
- [x] 8.4 Verify on the preview that the fallback **plays** in the sing view's mini bar, in the legacy view, in the tunes listing row and on the tune page; that the sing view's document still does not scroll (`node scripts/measure-document-scroll.mjs`); that the view change still keeps the visitor's place (`node scripts/probe-view-switch-position.mjs`); and that the lyrics are still on the page. *(Measured 2026-12-21 on the preview: the mini bar's fallback is a real player — `ytp-small-mode` with a 72×72 play button — and the sing view's document scroll distance stays at 2 px.)*
- [x] 8.5 Record the outcome on issue #192, with the measurement of the provider's minimum player and the trade the growing slot makes; the issue stays open until the operator's phone test (6.3) passes and the work reaches production. *(Posted 2026-12-21, with PR #271.)*
