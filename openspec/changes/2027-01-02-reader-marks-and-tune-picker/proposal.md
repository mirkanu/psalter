---
milestone: reader-library
depends_on: [2027-01-01-reader-personal-library]
roadmap_ref: "roadmap: Workstream 8a"
issue: 339
---

# Proposal

## Why

The operator's hands-on test of the reader's own library (#325, #337) turned
up three things in the ⚙ (Gear) menu on a psalm, and one thing about the
psalm listing. The library is in place and works; what it does not yet do is
speak to the reader in the words they would use, and it is invisible from the
one page a reader browses psalms on.

| What the operator said | What happens now |
| --- | --- |
| "Keep x as your tune" should read "Change tune", and it should open the tune picker | the row keeps the tune that is playing, and the reader has no way to choose another one for the psalm |
| "Your tune is set" should read "Your tune: [tune name]" | the reader is told they have a tune, not which one |
| "Make active" should sit above the row that removes the pairing, and that row should read "Unset" | a reader whose own tune is not the one in play cannot switch to it, and the row that removes the pairing reads "Remove your tune" |
| /psalms should show a heart, a note and a custom-tune icon where the reader has set that thing, and these are added to Advanced Features | the listing shows nothing of the reader's own: their favourites, their notes and their pairings are invisible until they open a psalm |

## What Changes

- **The ⚙ menu's tune row is a choice, not a reflex.** When the reader has
  not changed the tune from the default one, the row reads "Change tune" and
  opens the tune picker modal — the same modal the sing view and the precent
  surface use. The tune they pick is the tune they keep for that psalm, and
  it becomes the tune in play.
- **The menu names the tune.** "Your tune: Crimond" instead of "Your tune is
  set".
- **The reader can make their own tune the one in play.** "Make active" sits
  above the row that clears the pairing, and appears only when the reader's
  own tune is not the one the psalm is playing.
- **The row that clears the pairing reads "Unset".**
- **The psalm listing shows the reader's own marks.** A heart, a note and a
  tune icon on the psalms where the reader has marked that thing, and three
  options in the Advanced Filters panel that turn each kind on and off.

## What this change does not do

- **The marks on the tune listing.** The operator asked for the psalm
  listing; the tune listing keeps its own shape.
- **The listing's own cache.** The psalm listing stays statically rendered
  and edge-cached; the reader's marks are fetched in the browser.
- **The library's page.** `/my-psalter` already lists everything the reader
  keeps, and this change does not touch it.

## Capabilities

### New Capabilities

- `psalms/reader-marks`: the reader's own marks on the psalm listing — the
  heart, the note and the tune icon, the fetch that brings them, and the
  Advanced Filters options that turn them on and off.

### Modified Capabilities

- `reader-library`: the ⚙ menu's tune rows — what they say, what they do,
  and the picker they open.

## Impact

- `src/components/reader/ReaderGearSection.tsx` — the tune rows, and the
  picker they open.
- `src/components/singing/GearPopover.tsx` — the new props it passes down.
- `src/components/singing/SingingView.tsx` — the picker's tunes, and the
  change that makes a tune active.
- `src/components/PsalmListingGrid.tsx`, `src/components/PsalmNumberBox.tsx`
  and `src/components/PsalmListingGridClient.tsx` — the icons and the
  Advanced Filters options.
- `src/app/api/reader/marks/route.ts` — new: the reader's marks, as data.
- `src/db/queries/reader-library.ts` — new: the read of those marks.
- `src/components/reader/useReaderMarks.ts` — new: the fetch, in the browser.
- `tests/reader/` — the tests for the rows, the icons and the endpoint.
