# Design

## D1 — "Verses" in the interface, "stanzas" in the model

A stanza is one unit of the metre; a Bible verse is a scripture division that
runs at its own pace across it. The two are independent and N-to-N
(`docs/research/scottish-psalter-structure.md` §3). The *selection* is made in
stanzas, because a stanza is the smallest unit that can be sung and a verse that
runs past a stanza boundary cannot be sung in half.

But a visitor does not know what a stanza is, and does not need to: they know
the psalm's verses. So the interface says verses, and the boxes are labelled
with the verses each stanza carries — `1a`, `1b-2` — under a heading that
already says "Verses", where a `v.` prefix would be noise.

The model keeps its word. `StanzaLabel.index` is still a stanza index, the URL
parameter is still `?stanzas=`, and the selection is still a set of stanza
indices. Nothing in the data model changes.

## D2 — Two forms on the label, not a second label

The prefixed label (`v. 1a`) is still needed: the sing view's top bar shows it
in a sentence, where "1a" alone would read as a stray number.

Rather than deriving the bare range at the point of use — which would mean
every consumer re-implements the stripping, and the API route, the launcher and
the modal would each hold their own copy of the rule — the label carries both
forms. `StanzaLabel.verseRange` is derived next to `StanzaLabel.label`, by the
same function, from the same spans. One rule, one place.

The API route returns both; the launcher reads the bare range and falls back
to stripping the prefix if an older response is missing the field.

## D3 — The dash and the comma are buttons, and the keypad stays numeric

The field's `inputMode` is `numeric`, because the field is mostly digits and a
numeric keypad is the right one — but a numeric keypad has no dash and no
comma, and a *range* needs the dash. So the two characters are offered as
buttons beside the field.

The alternative — `inputMode="text"` — would give a full keyboard with a dash,
but it would also mean the visitor gets a keyboard of letters to type a number
into, and the field would then accept text the parser has to reject. The
numeric keypad with two buttons is the smaller, more predictable surface.

A comma is offered for the same reason, and it is also the list separator:
`1-3, 5` is two ranges, and the union of what they cover is what the visitor
means. `parseVerseRanges` parses the list; `parseVerseRange` still parses one
range, and is kept because it is the one-range case and is used on its own in
the tests.

## D4 — The modal's body scrolls; the footer does not

The modal's height is capped at `90dvh`. A psalm with 42 stanzas does not fit,
so the boxes overflowed the dialog and the footer — the two buttons that
confirm the choice — went out of reach.

The body becomes a scroll region (`flex-1 min-h-0 overflow-y-auto
overscroll-contain`) with the footer as a sibling outside it. The footer is
therefore always at the bottom of the modal, in the same place, and the grid is
never cut off.

**Alternative rejected**: making the whole dialog scroll. The footer would then
scroll away, and the two buttons that confirm the choice would not be where the
visitor last saw them.

## D5 — A swipe selects the run, not the boxes the finger crossed

A swipe is fast. The finger may cross four boxes and land on the fifth, and
the boxes between were never under it. A visitor who swipes from the first
verse of a passage to the last means the passage.

So a swipe selects the inclusive range between the anchor — the box the finger
went down on — and the box it is over now. The anchor is known exactly: a
touch's target does not change during the gesture, so `event.target` is where
the finger started.

## D6 — The gesture is explained always

The instruction text used to appear only once a swipe had started, which is too
late for anyone who did not already know to swipe — the text appears *because*
they swiped. It is now permanent, above the grid.

## D7 — The grid owns its gestures

The scrollable-region rule in `useSwipeGesture` only bites when the region is
actually overflowing, so a grid that fits did not stop the dismissal. The grid
needs to own its gestures whatever its height, so it says so with an attribute
(`data-swipe-dismiss-ignore`) that the hook checks.

The attribute is a hook option rather than a hard-coded name in the hook: the
hook is shared by three surfaces (the tour bubble, the psalm picker, the tune
picker), and only one of them needs this. The name is exported as a constant so
the modal and the hook cannot disagree about it.

## D8 — The placeholders are boxes, not a spinner

The labels are fetched from `/api/psalms/[id]/stanzas`, and for half a second
the grid was empty. A grid of placeholder boxes, in the grid's own shape and
size, is what the grid will be — so the modal does not jump when the real
boxes arrive, and the visitor sees a loading state rather than a broken one.

The number of placeholders is fixed rather than derived from the psalm's real
stanza count, because the count is what is being fetched.
