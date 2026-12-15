# Tasks — singing/audio-sources

## 1. The rule

- [x] 1.1 Add `src/lib/audio-sources.ts` — `resolveAudioSources({ hasAbc, melismaStatus, hasRecording })` returning the available sources, whether they can be switched, and the default. Pure, no React, no DB.
- [x] 1.2 The digital source requires an **approved** melisma status: `status === 'approved'` and nothing else. Reuse `resolveStaffInlineApproved()` rather than re-deriving the rule.
- [x] 1.3 Unit-test the rule: approved + recording → two sources; not approved → recording only; no abc + recording → recording only; neither → none; one source → no switch; an unknown status string → not approved.

## 2. The player bar

- [x] 2.1 `PlayMiniBar` takes the tune's approval status and applies `resolveAudioSources()`: the digital source is offered only when it is available, and the source switch only when there is more than one source.
- [x] 2.2 The remembered source (`psalter.audioLastSelected`) is honoured only when it is among the available sources; otherwise the available one is used.
- [x] 2.6 The remembered source means the source the visitor CHOSE: a fallback is never written over it, and a value nobody chose is never written. `SingingView`'s vestigial `audioLastSelected` state — which wrote the default 'midi' on every psalm page load — is removed; `PlayMiniBar` owns the key.
- [x] 2.7 The "that source isn't available here" notice fires at most once per browser session (`sessionStorage`), so a visitor who prefers the piano is not nagged on every unapproved tune.
- [x] 2.3 A tune with no sources offers no audio: the sing view's play button is not rendered, and the tune page's bar renders nothing.
- [x] 2.4 `SingingView` passes the active tune's melisma status into the player.
- [x] 2.5 The tune page (`/tunes/[slug]`) applies the same rule, so a tune behaves the same on both pages.

## 3. The one-time hint

- [x] 3.1 The one-time key becomes per surface (`psalter-player-toured:tune`, `psalter-player-toured:sing`). The legacy global key is still honoured on read.
- [x] 3.2 The hint is anchored to the player bar rather than to the toggle, so it cannot be clipped by the edge of the screen, and its copy wraps instead of being `whitespace-nowrap`.
- [x] 3.3 The hint is shown only when there is a switch to teach.
- [x] 3.4 Check the hint at 390 px in every variant of the bar (fixed, inline, flow) — it must be entirely within the viewport.
- [x] 3.5 The per-surface rule lives in `src/lib/audio-sources.ts` (`tourKeyFor`, `shouldShowTour`) so it is unit-tested without a browser.

## 4. The score-source toggle (#48)

- [x] 4.1 `GearPopover` offers the Digital / Original scan toggle again on the inline staff view — the view where the live notation renders — and stays hidden where the scan is already the only rendering (split-leaf). The tune page's helper `computeScanToggleVisible()` is tune-page-only (`tunePageMode`), so the psalm page states the equivalent condition in its own terms: inline staff, approval satisfied, scan on file. See `design.md`.
- [x] 4.2 The toggle is not offered for a tune with no digital notation, and not offered where no scan exists.
- [x] 4.3 The Legacy view's embedded piano player obeys the same rule (it plays the digital notation): it renders nothing for an unapproved tune, and the SoundCloud embed above it is unaffected.

## 5. Verify

- [ ] 5.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [ ] 5.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [ ] 5.3 `openspec validate singing-audio-sources --strict` — valid.
- [ ] 5.4 Deploy to the preview and check by hand: a tune with an approved score offers both sources; a tune without approval plays the recording and offers no switch; the hint is inside the viewport at 390 px on both the tune page and the psalm sing view; the sing view teaches its own hint after the tune page has taught its own; the score-source toggle is back on the inline staff view and hidden on split-leaf.
- [ ] 5.5 Screenshot at 390 / 768 / 1440.
- [ ] 5.6 Review the change against `specs/singing/audio-sources/spec.md`, requirement by requirement.

## 6. Ship

- [ ] 6.1 Open a PR against `master`, referencing issues #123, #139, #165, #126, #114 and #48.
- [ ] 6.2 Merge, delete the branch, archive this change, and comment the outcome on each issue.
- [ ] 6.3 Deploy to production **only after the operator has tested it on the preview**.
