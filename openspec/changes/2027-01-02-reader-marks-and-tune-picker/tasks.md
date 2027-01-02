# Tasks

Every task carries the issue number it serves: **#339**.

## 1. The ⚙ menu's tune rows (#339)

- [x] 1.1 `src/components/reader/ReaderGearSection.tsx`: the line reads
  "Your tune: [name]" when the reader has a pairing, and the row under it
  reads "Change tune" when they have not
- [x] 1.2 The row that clears the pairing reads "Unset", and its bin stays
- [x] 1.3 "Make active" is drawn when the reader has a pairing and that tune
  is not the one in play, above "Unset"; tapping it makes that tune the one
  in play
- [x] 1.4 "Change tune" opens the tune picker modal, the site's own
  `TunePickerDialog` in its full-table mode, with this psalm's tunes
- [x] 1.5 A tune chosen in the picker becomes the reader's own tune for this
  versification, and becomes the one in play
- [x] 1.6 A visitor who is not signed in is offered the sign-in prompt
  instead, and nothing is saved
- [x] 1.7 `src/components/singing/GearPopover.tsx` passes the psalm's tunes
  and the change that makes a tune active down to the section
- [x] 1.8 `src/components/singing/SingingView.tsx` gives the section the
  psalm's tunes and the change, and the hint it shows after a tune is
  changed points at "Change tune"

## 2. The marks on the psalm listing (#339)

- [x] 2.1 `src/db/queries/reader-library.ts`: a read of the reader's marks
  — the psalm versification ids they have marked, written about, and kept a
  tune for
- [x] 2.2 `src/app/api/reader/marks/route.ts`: the endpoint that gives the
  browser those three lists; 401 to a reader who is not signed in, and
  `Cache-Control: private, no-store` on every answer
- [x] 2.3 `src/components/reader/useReaderMarks.ts`: the fetch, made only
  when there is a reader at all
- [x] 2.4 `src/components/PsalmNumberBox.tsx`: the three icons, drawn in the
  tile's corner, each with an accessible name
- [x] 2.5 `src/components/PsalmListingGrid.tsx`: the icons are drawn for the
  psalms the reader has marked, and the three options in Advanced Filters
  turn them on and off; they are on by default and are remembered
- [x] 2.6 `src/components/PsalmListingGridClient.tsx`: the listing page
  fetches the marks; the modal picker does not

## 3. The tests (#339)

- [x] 3.1 `tests/reader/reader-marks.test.tsx`: the rows say what they should
  say, "Change tune" opens the picker, a chosen tune is kept and made
  active, "Make active" is drawn only when it is needed, and "Unset" clears
  the pairing
- [x] 3.2 The listing draws the three icons for the psalms the reader has
  marked, and the Advanced Filters options turn them off
- [x] 3.3 `tests/reader/library-api.test.ts`: the endpoint answers 401 to a
  visitor and the reader's own three lists to a reader

## 4. The checks (#339)

- [x] 4.1 `npm test` passes
- [x] 4.2 `npm run typecheck` passes
- [x] 4.3 `npm run lint` passes
