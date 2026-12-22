# Tasks

Covers tracker issue **#290** — *The verse selector: say verses, not stanzas,
and make it work on a phone*.

## 1. The naming

- [x] 1.1 (#290) Give `StanzaLabel` a bare `verseRange` field, derived beside `label` from the same spans, and return it from `/api/psalms/[id]/stanzas`; read it in the launcher. Verify with a unit test that Psalm 1's six stanzas carry `1a`, `1b-2`, `3a`, `3b-4`, `5`, `6`.
- [x] 1.2 (#290) Rename the interface's own wording: the modal's title reads "Select verses for Psalm x", the grid's heading reads "Verses", the boxes show the bare verse range, the skip control says "skip the verse selector", and the footer says "All verses" and "Sing N verses". Verify with a component test that no user-facing text says "stanza".
- [x] 1.3 (#290) Update the tour's copy, the top bar's selection label's accessible name, and the docs (`scottish-psalter-structure.md` §3a/§3c, `visitor-workflows.md` §4a/§5). Verify by reading each file for the old wording.

## 2. The verse-range field

- [x] 2.1 (#290) Add `parseVerseRanges` to `src/lib/stanza-selection.ts`: a comma-separated list of ranges, each a range or a single verse. Verify with unit tests for a single range, a single verse, a list, an empty part and a part that is not a range.
- [x] 2.2 (#290) Make the range resolution use the list parser, so a list resolves to the union of what each range covers. Verify with a unit test that `1, 5` resolves to the stanzas carrying verses 1 and 5.
- [x] 2.3 (#290) Offer the dash and the comma as buttons beside the field, keeping the field's keypad numeric. Verify with a component test that tapping either inserts that character.

## 3. The grid

- [x] 3.1 (#290) Make the modal's body scroll and keep the footer outside it. Verify on the preview at 360×640 with Psalm 18 (42 stanzas): the body scrolls, and the footer is at the bottom of the modal.
- [x] 3.2 (#290) Show placeholder boxes while the verses are loading. Verify with a component test that the grid shows placeholders and no real boxes while `loading` is true.
- [x] 3.3 (#290) Select the whole run between the anchor and the box the finger is over. Verify with a component test that a box the finger skipped over is selected.

## 4. The gestures

- [x] 4.1 (#290) Explain the hold-and-swipe gesture permanently, above the grid. Verify with a component test that the instruction is present before any swipe happens.
- [x] 4.2 (#290) Keep the swipe to dismiss out of the grid: add an option to `useSwipeGesture` and `useSwipeToDismiss` that marks a region as owning its own gestures, and mark the grid with it. Verify on the preview that a hold-and-swipe inside the grid selects verses and does not close the modal, and that a swipe outside the grid still dismisses.

## 5. Verification

- [ ] 5.1 (#290) Check the type check and the full test suite against the `master` baseline: no new failures.
- [ ] 5.2 (#290) Re-run the stanza-selector probes on the preview, and screenshot at 390, 768 and 1440.
