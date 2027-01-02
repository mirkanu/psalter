# Proposal

## Why

A reader who has an account has nowhere to put the things they want to
remember: the psalms they love, the tunes they prefer for a psalm, the
notes they want to write about either. The issue asks for exactly that
(#325): favourites for psalms and for tunes, personal notes on both, and a
personal choice of tune for each psalm.

This change is that library. It depends on
[`reader-accounts`](../2027-01-01-reader-accounts/), which is what makes a
reader able to have one.

## What Changes

- **A reader can favourite a psalm.** The heart sits in the psalm's ⚙ (Gear)
  menu, where the reader is already choosing how to read the psalm.
- **A reader can favourite a tune, and can write a note on a tune.** Both
  live together on the tune's own page, under the tune's name.
- **A reader can write a note on a psalm.** It lives in the same ⚙ menu, on
  the row under the heart.
- **A reader can keep their own tune for a psalm.** The pairing belongs to
  the psalm *versification* — 45a and 45b are different texts with different
  tunes — and it is kept against that exact versification.
- **The reader is shown how to keep a pairing.** The first time a reader
  changes a psalm's tune, a hint points them at the ⚙ menu, where the
  pairing can be kept.
- **The reader is asked how they want their psalms to open.** The first time
  a reader opens a psalm they have a tune of their own for, a modal asks
  whether psalms should open with the reader's own tune or with the
  recommended one. The answer is kept, and the modal says it can be changed
  in the ⚙ menu.
- **A reader's own tune is marked as such in the tune selector**, so they
  can see at a glance which pairing is theirs.
- **A reader can see their library** on one page: the psalms and tunes they
  have marked, and their notes.

## Capabilities

### New Capabilities

- `reader-library`: favourites, notes, the reader's own tune for a psalm,
  the two first-time prompts, and the page the library is seen on.

### Modified Capabilities

None.

## Impact

- `src/lib/reader-library-schema.ts` — new: the three tables and their
  on-demand DDL.
- `src/db/schema.ts` — the three tables.
- `src/db/queries/reader-library.ts` — new: the reads and writes.
- `src/app/api/reader/library/route.ts` — new: the reader's library, as
  data.
- `src/app/api/reader/favourites/route.ts` — new: marking and unmarking.
- `src/app/api/reader/notes/route.ts` — new: a reader's note on a psalm or a
  tune.
- `src/app/api/reader/psalm-tune/route.ts` — new: the reader's own tune for
  a psalm versification.
- `src/app/my-psalter/page.tsx` — new: the library's page.
- `src/components/reader/` — new: the heart, the note editor, the own-tune
  row, the two prompts.
- `src/components/singing/GearPopover.tsx` — the ⚙ menu's new rows.
- `src/components/tune-picker/TunePickerDialog.tsx` — the "Your tune"
  section.
- `src/app/tunes/[slug]/page.tsx` — the tune page's heart and note.
