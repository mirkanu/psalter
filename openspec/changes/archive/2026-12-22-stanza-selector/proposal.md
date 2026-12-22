# Proposal

## Why

A precentor who has decided in advance which stanzas of a psalm the congregation
will sing has nowhere to record that decision. The site's only verse-selection
surface is the precenting set's free-text `verse_range`, and it is **display-only**:
the range is shown in the top bar of `/precent/[id]/sing/[pos]` and nothing else
happens — the sing view still shows every verse of the psalm. For a visitor who
knows which stanzas to sing, the same gap exists in a worse form: the psalm
listing opens a psalm and there is no way to say "just these two stanzas".

Both are the same missing capability, and it is missing at the wrong granularity.
A **stanza** is the unit the metre is built from (one CM stanza is 8.6.8.6) and a
**Bible verse** is a scripture division that runs at its own pace across the metre
— `docs/research/scottish-psalter-structure.md` §3 is explicit that the two are
independent and N-to-N. The selection must therefore be made in stanzas, and the
verse range is only an input to that selection.

## What Changes

- A **stanza selection** is a set of stanza indices within one psalm version. It
  is carried in the URL as `?stanzas=2,5` on `/psalms/[id]`, so a selection is
  shareable and survives a reload, and it is never stored against the psalm.
- A new **Stanza Selector** modal opens when the visitor taps a psalm number on
  `/psalms`, when the visitor picks a psalm from the sing view's own psalm picker,
  and when the visitor taps the selection label in the sing view's top bar. It
  offers: skip-the-selector-in-future, All, a typed verse range with a live
  interpretation of the stanzas it resolves to, and the psalm's stanzas as
  selectable boxes that can be drag-range-selected on a phone.
- The sing view **displays only the selected stanzas**. The inline staff, the
  lyrics view and the page count are all computed from the selection.
- The precenting set's `verse_range` becomes **functional**: it resolves to the
  stanzas it covers, and those stanzas are the ones shown. The stored value stays
  a verse range; no schema change.
- The top bar gains a **selection label** between the psalm number and the tune
  name, on every psalm page. It reads `all vv.` when nothing is selected, the
  verse range when one is, and it is the way back into the selector.
- The sing view's inline **page counter is renamed** from `Stanza x/y` to
  `Page x/y`. The counter has never counted stanzas — it counts pages of three
  stanzas (`CYCLES_PER_PAGE = 3`), so the old name was wrong.
- The onboarding tour gains a **stanza-selection step**: a new step in the initial
  tour for a first-time visitor, and a single-step tour of its own for a visitor
  who has already taken the initial tour.

No breaking changes. The precenting set's stored `verse_range` keeps its meaning
and its format.

## Capabilities

### New Capabilities

- `psalms/stanza-selection`: the selection model — stanza labels, the URL
  encoding, what the sing view displays for a selection, and the top bar's
  selection label.
- `singing/stanza-selector`: the Stanza Selector modal, its entry points and
  options, the skip-in-future preference, the tour's steps, and the sing view's
  page counter.

### Modified Capabilities

- `singing/view-change`: the place a visitor keeps when they change the view is
  now a place *within a selection*.
- `navigation/tap-imminent-prefetch`: a psalm tile may now open a modal before it
  navigates, and the prefetch rules have to say what that tile warms.

## Impact

- **New modules**: `src/lib/stanza-verse-labels.ts` (pure — derives a verse-range
  label for every stanza from `lyricsStructured`) and
  `src/lib/stanza-selection.ts` (pure — parses and resolves selections).
- **New components**: `src/components/singing/StanzaSelectorModal.tsx` and the
  top bar's selection label; the `/psalms` grid and the sing view's psalm picker
  both gain a way to open the modal.
- **Changed**: `src/components/singing/SingingView.tsx` (reads the selection, and
  filters the lyrics it hands to the renderer), `src/components/singing/PsalmTopBar.tsx`
  (the selection label), `src/components/notation/NotationRenderer.tsx` and
  `src/components/singing/GlassBottomBar.tsx` (the page counter's name),
  `src/components/singing/OnboardingTour.tsx` (the new steps),
  `src/components/PsalmListingGrid.tsx` (the tile's click behaviour).
- **New route**: `src/app/api/psalms/[id]/stanzas/route.ts`, which returns one
  psalm version's stanza labels for the selector opened from the listing.
- **No schema change**: `set_items.verse_range` keeps its column, its type and
  its meaning; it is now resolved to stanzas at render time.
- **Data**: none. The labels are derived from the `lyrics_structured` that is
  already in the database.
