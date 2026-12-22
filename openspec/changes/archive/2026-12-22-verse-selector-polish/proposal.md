# Proposal

## Why

The verse selector shipped on 2026-12-22 and the operator has used it. Seven
things came back:

1. **The word "stanza" is the interface's word, not the visitor's.** A visitor
   knows verses; a stanza is one unit of the metre (`docs/research/scottish-psalter-structure.md`
   §3). The selector's title, its grid heading and every box label say
   "stanza", which is a word the visitor has never had to learn.
2. **The verse-range field cannot be typed on an iPhone.** Its keypad is
   numeric, and a numeric keypad has neither a dash nor a comma — so the one
   control that takes a *range* cannot take a range on the device most of the
   congregation uses.
3. **A psalm with many stanzas does not lay out.** Psalm 18 has 42 stanzas:
   the boxes overflow the modal, the footer is pushed out of sight, and on a
   360×640 phone the modal does not scroll at all.
4. **The boxes do not align.** The grid's boxes sit on their own baseline with
   nothing to align them to, and the grid does not fill the modal's width, so
   the last row is ragged.
5. **The drag gesture is undiscoverable.** The instruction text appeared only
   *after* a swipe had started — which is too late to help anyone who did not
   know to swipe.
6. **A swipe selects only the boxes the finger crossed.** A fast swipe skips
   over boxes, and a visitor who swipes from the first to the last of a passage
   means all of it, not the two boxes the finger happened to land on.
7. **The grid takes half a second to appear.** The labels are fetched from
   `/api/psalms/[id]/stanzas`, and for half a second the modal shows nothing —
   it looks broken.

Two of these are the same thing seen from different sides: the selection is
made in stanzas and the visitor is choosing verses. The interface should say
"verses" and the model should keep saying "stanzas" — the labels already carry
both forms.

## What Changes

- **The interface says verses.** The modal's title becomes "Select verses for
  Psalm x", the grid's heading becomes "Verses", and each box shows the bare
  verse range (`1a`, `1b-2`) instead of the prefixed label (`v. 1a`,
  `vv. 1b-2`). The prefixed label stays where a verse is named in a sentence —
  the sing view's top bar — and both forms are carried on the label itself, so
  the docs stay accurate.
- **The verse-range field can be typed on iOS.** The dash and the comma are
  offered as buttons beside the field, and a list of ranges (`1-3, 5`) is
  understood: the field's own input stays `inputMode="numeric"`, so the
  numeric keypad still opens and the visitor still gets the digits.
- **The modal scrolls.** Its body is a scroll region with the footer outside
  it, so the footer is always where it is and the grid is never cut off.
- **A swipe selects the run.** A hold-and-swipe selects every stanza between
  the first box and the last one swiped.
- **The gesture is explained always.** "Hold and swipe to select a range" is
  shown above the grid, not only once a swipe has started.
- **The grid shows placeholders.** While the labels are loading, the grid
  shows a skeleton of boxes, so the modal never looks empty.
- **The swipe to dismiss is out of the grid's way.** A swipe that starts
  inside the box list is the list's, not the modal's, so a hold-and-swipe
  cannot take the modal away mid-gesture.

The tour's copy, the top bar's label's accessible name and the skip-preference
wording follow the same rename.

## Capabilities

### Modified Capabilities

- `singing/stanza-selector`: the modal's naming, its typed range, its boxes,
  its gesture and its loading state.
- `psalms/stanza-selection`: the label carries two forms.

## Impact

- **Changed**: `src/components/singing/StanzaSelectorModal.tsx` (all of it),
  `src/lib/stanza-verse-labels.ts` (the `verseRange` field),
  `src/lib/stanza-selection.ts` (`parseVerseRanges`, and the range resolution
  that uses it), `src/hooks/useSwipeGesture.ts` and
  `src/hooks/useSwipeToDismiss.ts` (an attribute that marks a region as owning
  its own gestures), `src/app/api/psalms/[id]/stanzas/route.ts` (the new field),
  `src/components/singing/useStanzaSelectorLauncher.tsx` (the new field),
  `src/components/singing/PsalmTopBar.tsx` (the accessible name),
  `src/components/singing/OnboardingTour.tsx` (the copy).
- **No schema change**, **no data change**, **no route change**.
- The selection itself is unchanged: still a set of 1-based stanza indices in
  `?stanzas=2,5`, still never stored.
