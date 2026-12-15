# Tasks — tune-recording-health

## 1. The record of what works

- [ ] 1.1 `src/lib/recording-health.ts` holds the canonical form of a recording URL (the URL without its query string, lowercased), the reviewed replacements, the recordings that are not usable, and one function that resolves a stored URL into the URL to offer.
- [ ] 1.2 Each recorded entry says which tune it belongs to and why, so the file reads as a record rather than a lookup table.
- [ ] 1.3 Tests: a dead URL with a replacement resolves to the replacement; a dead URL without one resolves to nothing; an unusable URL resolves to nothing; an unknown URL is offered as it stands; a URL with a share token is recognised as the same recording as the one without.

## 2. Offering the resolved recording

- [ ] 2.1 The sing view resolves the recording once and offers the resolved URL; a tune whose recording cannot play offers no recording.
- [ ] 2.2 The play bar resolves the recording it is given, so the player is never pointed at a dead URL.
- [ ] 2.3 The tune page's player resolves the recording, and falls back to the tune's YouTube recording when there is no usable SoundCloud recording.
- [ ] 2.4 The tune list's inline player opens the recording tab only when there is a usable recording, and otherwise the notation tab.
- [ ] 2.5 The legacy view's SoundCloud embed uses the resolved recording.

## 3. The audit

- [ ] 3.1 `scripts/check-tune-recordings.ts` checks every tune's recording URL against SoundCloud and reports: the URLs that no longer resolve, the recordings that resolve to a different piece, the recorded replacements that no longer resolve, and the recorded unusable URLs that now work. It writes nothing.
- [ ] 3.2 The script's check lives in `src/lib/soundcloud-urls.ts`, so the audit and the site cannot disagree about what "works" means.

## 4. Verify

- [ ] 4.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [ ] 4.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [ ] 4.3 `openspec validate tune-recording-health --strict` — valid.
- [ ] 4.4 Deploy to the preview and check by hand on `/psalms/1` (St. Peter — no recording, no broken player) and `/psalms/4` (Wallace — the replacement recording plays).
- [ ] 4.5 Screenshot at 390 / 768 / 1440.

## 5. Ship

- [ ] 5.1 Open a PR against `master`, referencing issues #122 and #32.
- [ ] 5.2 Merge, delete the branch, archive this change, and comment the outcome on issues #122 and #32.
- [ ] 5.3 Deploy to production **only after the operator has tested it on the preview**.
