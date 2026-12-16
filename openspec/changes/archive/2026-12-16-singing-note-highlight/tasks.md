# Tasks

## 1. The shared vocabulary

- [x] 1.1 Add `src/lib/abc-highlight.ts`: the class name `abcjs-current-note`,
      `collectNoteElements(container)` (the note heads, in order),
      `buildNoteIndexMap(elements)` (element → position),
      `findNoteIndex(event, map)` (the position an event names),
      `setCurrentNote(previous, next)` and `clearCurrentNote(elements)`.
- [x] 1.2 Unit-test it (`src/lib/abc-highlight.test.ts`): the order of the
      note heads, the map, the position an event names, applying and
      clearing the mark.

## 2. The channel

- [x] 2.1 Add `src/components/singing/playback-highlight-context.tsx`: a
      provider and a hook. The provider keeps the registered note heads, the
      position currently sounding, and the count the player reported; it
      applies the mark imperatively.
- [x] 2.2 The provider SHALL mark nothing when the staff's count and the
      player's count differ.
- [x] 2.3 Test it (`src/components/singing/playback-highlight-context.test.tsx`):
      registering, marking, moving the mark, clearing it, the count
      mismatch, and the staff re-rendering.

## 3. The staff registers itself

- [x] 3.1 `src/components/AbcPlayer.tsx`: after abcjs renders, register the
      note heads it drew with the channel, when one is present.
- [x] 3.2 The study page's own player SHALL keep marking its own staff
      exactly as it does now — its own `highlightEvent` now uses the shared
      helper, and behaves the same.

## 4. The player publishes what is sounding

- [x] 4.1 `src/components/singing/AbcAudioControls.tsx`: draw the hidden
      render with `add_classes: true` and build the position map from it.
- [x] 4.2 On a timing event, look the event's elements up in the map and
      publish the position of the note that is sounding, with the total count.
- [x] 4.3 Publish nothing for an event that names no note (a rest).
- [x] 4.4 Clear the mark when the player is stopped, paused, or the tune ends.

## 5. The channel is provided

- [x] 5.1 `src/components/singing/SingingView.tsx`: provide the channel
      around the notation and the mini bar.
- [x] 5.2 Where no channel is provided, every component behaves exactly as
      it does today (the tune listing rows, the study page).

## 6. Verify

- [x] 6.1 `npx tsc --noEmit` — the error count is unchanged from `master`'s
      (84, all of them pre-existing, all in `*.test.*` files, which
      `next build` ignores).
- [x] 6.2 `npx vitest run` — 29 failures, the identical set to `master`'s
      (`/tmp/fail-master.txt`).
- [x] 6.3 In a browser (preview): in the sing view's staff mode, the note
      that is sounding is marked on the staff and the mark moves along it
      (verified at 390 px; the mark advanced through notes 2, 3, 4, 5, 7, 8,
      9, 10 over four seconds).
- [x] 6.4 In a browser: the legacy view, the split-leaf views and the study
      page are unchanged.

## 7. Land it

- [x] 7.1 Commit on a branch named for issue #31, open a PR, merge it.
      (`feature/singing-note-highlight` → PR #205, merged.)
- [x] 7.2 Deploy to the preview (`psalter-preview deploy`) and hand it to
      the operator for sign-off. Production waits for the whole batch.
      (Deployed and verified; the operator's sign-off is still to come.)
- [x] 7.3 Comment the outcome on issue #31, and close it when it lands.
      (Commented; the issue is closed by the merge.)
