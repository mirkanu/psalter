# Tasks — tune-recording-health

## 1. The record of what works

- [x] 1.1 `src/lib/recording-health.ts` holds the canonical form of a recording URL (the URL without its query string, lowercased), the reviewed replacements, the recordings that are not usable, and one function that resolves a stored URL into the URL to offer.
- [x] 1.2 Each recorded entry says which tune it belongs to and why, so the file reads as a record rather than a lookup table.
- [x] 1.3 Tests: a dead URL with a replacement resolves to the replacement; a dead URL without one resolves to nothing; an unusable URL resolves to nothing; an unknown URL is offered as it stands; a URL with a share token is recognised as the same recording as the one without.

## 2. Offering the resolved recording

- [x] 2.1 The sing view resolves the recording once and offers the resolved URL; a tune whose recording cannot play offers no recording.
- [x] 2.2 The play bar resolves the recording it is given, so the player is never pointed at a dead URL.
- [x] 2.3 The tune page's player resolves the recording it is given, so it never opens a player on a URL that cannot play.
- [x] 2.4 The tune list's inline player opens the recording tab only when there is a usable recording, and otherwise the notation tab.
- [x] 2.5 The legacy view's SoundCloud embed uses the resolved recording.

## 3. The audit

- [x] 3.1 `scripts/check-tune-recordings.ts` checks every tune's recording URL against SoundCloud and reports: the URLs that no longer resolve, the recordings that resolve to a different piece, the recorded replacements that no longer resolve, and the recorded unusable URLs that now work. It writes nothing.
- [x] 3.2 The script's check lives in `src/lib/soundcloud-urls.ts`, so the audit and the site cannot disagree about what "works" means.

## 3a. The review's findings

- [x] 3a.1 The proposal, design and spec no longer promise a YouTube fallback the product does not have. The site's recording player is the SoundCloud widget, and the YouTube recordings the database holds are offered nowhere — tracked as issue #192.
- [x] 3a.2 The design's factual claims are corrected: four of the seven tunes with no replacement have a YouTube recording (not six), and the slug/title examples are the ones the catalogue actually holds.
- [x] 3a.3 The audit also reports a recorded replacement that now points at another recording, not only one that has stopped resolving.
- [x] 3a.4 The title matcher is tightened: a name is not allowed to match inside a much longer one ("Eden" is not inside "Sweden"), and a number spelled out matches the digits ("Old Hundredth" is "Old 100th"). `src/lib/soundcloud-urls.test.ts` pins the awkward cases.
- [x] 3a.5 The tune list's "has a recording" sort uses the resolved recording, so a tune whose recording cannot play is not sorted among the tunes that have one.
- [x] 3a.6 The dev comparison page resolves the recording too, so no path is left where a dead URL reaches a player.
- [x] 3a.7 `npm run check:recordings` runs the audit, and AGENTS.md says so.
- [x] 3a.8 `resolveRecordingUrl` offers nothing for a URL the player could not play (a host that is not SoundCloud).

## 4. Verify

- [x] 4.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [x] 4.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [x] 4.3 `openspec validate tune-recording-health --strict` — valid.
- [x] 4.4 Deploy to the preview and check by hand on `/psalms/1` (St. Peter — no recording, no broken player) and `/psalms/4` (Wallace — the replacement recording plays). **Verified on the preview at 390, 768 and 1440 px: `/psalms/1` opens the piano player and no SoundCloud frame is created at all; `/psalms/4` loads "Psalm 4 (Tune: Wallace)" (9.4K plays) in the SoundCloud player; `/tunes/wallace` plays the same live recording, and `/tunes/st-peter` opens no player.**
- [x] 4.5 Screenshot at 390 / 768 / 1440.

## 5. Ship

- [x] 5.1 Open a PR against `master`, referencing issues #122 and #32.
- [x] 5.2 Merge, delete the branch, archive this change, and comment the outcome on issues #122 and #32. **Done 2026-12-15: PR #191 merged (squash `09df6e33`), the branch deleted, this change archived, and the outcome commented on #122 and #32.**
- [ ] 5.3 Deploy to production **only after the operator has tested it on the preview**.
