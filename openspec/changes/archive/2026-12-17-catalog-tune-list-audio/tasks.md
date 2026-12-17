# Tasks

## 1. The rows carry the decision

- [ ] 1.1 `src/db/queries/tunes.ts`: `fetchAllTunes` fetches the latest
      non-null melisma decision per tune, with the same semantics as
      `fetchTunesByMeter` (latest by `createdAt`, NULL statuses ignored).
- [ ] 1.2 `src/components/TuneTable.tsx`: `TuneRow` carries
      `melismaStatus`.

## 2. The list applies the rule

- [ ] 2.1 `src/components/tunes/TuneRowInlinePlayer.tsx`: call
      `resolveAudioSources` with the tune's ABC, its decision and its
      recording.
- [ ] 2.2 The ABC player is offered only where the digital source is on
      offer; the recording only where a recording is.
- [ ] 2.3 The switch between the two is offered only where there are two.
- [ ] 2.4 A row's music button appears only where the tune has something to
      play.

## 3. Test it

- [ ] 3.1 `src/components/tunes/TuneRowInlinePlayer.test.tsx`: a tune whose
      notation is not approved offers no digital audio; a tune with a
      recording offers it; a tune with neither offers no player; a tune with
      both offers the switch.
- [ ] 3.2 `npx tsc --noEmit` — unchanged from `master`.
- [ ] 3.3 `npx vitest run` — the failure set unchanged from `master`'s.

## 4. Verify in a browser

- [ ] 4.1 On the preview: Webb's row in the tunes list offers no player,
      and its tune page is unchanged.
- [ ] 4.2 A tune with a recording and an approved notation (Crimond) still
      offers both, and the switch.
- [ ] 4.3 A tune with a recording but no approval (Tiverton) offers the
      recording and no switch.
- [ ] 4.4 The sing view and the precent view are unchanged.

## 5. Land it

- [x] 5.1 Commit on a branch, open a PR, merge it.
      (`fix/tune-list-audio` → PR #210, merged.)
- [x] 5.2 Deploy to the preview and hand it to the operator for sign-off.
      (Deployed and verified; the operator's sign-off is still to come.)
- [x] 5.3 Comment the outcome on issue #209, and close it.
