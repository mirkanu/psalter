# Tasks

## 1. The shared vocabulary

- [ ] 1.1 Add `src/lib/abc-highlight.ts`: the class name `abcjs-current-note`,
      `collectNoteElements(container)` (the note heads, in order),
      `buildNoteIndexMap(elements)` (element → position),
      `applyCurrentNote(elements, position)` and `clearCurrentNote(elements)`.
- [ ] 1.2 Unit-test it (`src/lib/abc-highlight.test.ts`): the order of the
      note heads, the map, applying and clearing the mark.

## 2. The channel

- [ ] 2.1 Add `src/components/singing/playback-highlight-context.tsx`: a
      provider and a hook. The provider keeps the registered note heads, the
      position currently sounding, and the count the player reported; it
      applies the mark imperatively.
- [ ] 2.2 The provider SHALL mark nothing when the staff's count and the
      player's count differ.
- [ ] 2.3 Test it (`src/components/singing/playback-highlight-context.test.tsx`):
      registering, marking, moving the mark, clearing it, and the count
      mismatch.

## 3. The staff registers itself

- [ ] 3.1 `src/components/AbcPlayer.tsx`: after abcjs renders, register the
      note heads it drew with the channel, when one is present.
- [ ] 3.2 The study page's own player SHALL keep marking its own staff
      exactly as it does now.

## 4. The player publishes what is sounding

- [ ] 4.1 `src/components/singing/AbcAudioControls.tsx`: draw the hidden
      render with `add_classes: true` and build the position map from it.
- [ ] 4.2 On a timing event, look the event's elements up in the map and
      publish the position of the note that is sounding, with the total count.
- [ ] 4.3 Publish nothing for an event that names no note (a rest).
- [ ] 4.4 Clear the mark when the player is stopped, paused, or the tune ends.

## 5. The channel is provided

- [ ] 5.1 `src/components/singing/SingingView.tsx`: provide the channel
      around the notation and the mini bar.
- [ ] 5.2 Where no channel is provided, every component behaves exactly as
      it does today (the tune listing rows, the study page).

## 6. Verify

- [ ] 6.1 `npx tsc --noEmit` is clean.
- [ ] 6.2 `npm test` — the failure set is unchanged from `master`'s
      (`/tmp/fail-master.txt`).
- [ ] 6.3 In a browser (preview): in the sing view's staff mode, play the
      digital player and watch the mark move along the staff; stop, and the
      mark goes; the Key control still changes the sound only.
- [ ] 6.4 In a browser: the legacy view, the split-leaf views and the study
      page are unchanged (screenshots at 390 / 768 / 1440).

## 7. Land it

- [ ] 7.1 Commit on a branch named for issue #31, open a PR, merge it.
- [ ] 7.2 Deploy to the preview (`psalter-preview deploy`) and hand it to
      the operator for sign-off. Production waits for the whole batch.
- [ ] 7.3 Comment the outcome on issue #31, and close it when it lands.
