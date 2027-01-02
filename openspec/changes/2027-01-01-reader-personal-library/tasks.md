# Tasks

Every task carries the issue number it serves: **#325**.

## 1. The tables (#325)

- [x] 1.1 Add `reader_favourites`, `reader_notes`, `reader_psalm_tunes` and
  `reader_settings` to `src/db/schema.ts`, and the on-demand DDL for them in
  a new `src/lib/reader-library-schema.ts` — the same pattern as
  `src/lib/custom-plan-schema.ts`, because the deploy path does not push the
  schema; checked live against the local database: the DDL runs and the
  tables are there
- [x] 1.2 Write the reads and writes over those tables in
  `src/db/queries/reader-library.ts`: mark and unmark a favourite, keep and
  clear a note, keep and drop a pairing, read and write the settings, and
  read the reader's whole library — checked live against the local database:
  a favourite, a note and a pairing all round-trip, and the library reads
  back the reader's own rows only

## 2. The endpoints (#325)

- [x] 2.1 Add `GET /api/reader/library`, which answers 401 to a reader who
  is not signed in and otherwise the reader's favourites, note, pairing and
  settings for the psalm version and the tune named in the query
- [x] 2.2 Add `POST /api/reader/favourites`, `POST /api/reader/notes`,
  `POST /api/reader/psalm-tune` and `POST /api/reader/preferences`; each
  requires a session, each refuses a body that does not make sense with a
  400, and each answers with the new state —
  `tests/reader/library-api.test.ts`, 15 tests
- [x] 2.3 Rate-limit the writing endpoints to twenty writes a minute per
  address; the twenty-first answers 429 with a `Retry-After`
- [x] 2.4 Every response carries `Cache-Control: private, no-store`, and no
  path under `/api/reader/` contains `/tunes/`, `/explore/`, `/psalms/` or
  `/precent/` — checked against the `cprc.co.uk` zone's cache rules, one of
  which matches `/tunes/` and caches for a year with the edge's TTL
  overriding the origin's headers

## 3. The client state (#325)

- [x] 3.1 Add `src/components/reader/useReaderLibrary.ts`, which fetches the
  reader's state for the page and exposes the writes; it asks the endpoint
  only when there is a reader at all — an anonymous visitor pays nothing but
  the session call the site header makes on every page
- [x] 3.2 Add the heart component and the note editor, both of which work
  only for a signed-in reader

## 4. The ⚙ menu (#325)

- [x] 4.1 Add the heart, the "Your note" row and the "Your tune" row to
  `GearPopover.tsx`, above the separator that precedes Study; the menu is
  unchanged for a reader who is not signed in
- [x] 4.2 Add the note editor's dialog (`ReaderNoteDialog`), which keeps
  what the reader typed and writes it when the save button is pressed; an
  emptied note is removed
- [x] 4.3 Add the "Your tune" row's own behaviour: it says what the reader
  keeps for the psalm, and it offers to keep the tune they are reading now
  or to stop keeping one

## 5. The tune page (#325)

- [x] 5.1 Add the tune page's card (`ReaderTuneCard`), holding the heart and
  the note together under the tune's name, and rendered only for a signed-in
  reader
- [x] 5.2 Add the tune selector's "Your tune" section
  (`ReaderOwnTuneSection`), shown only for a signed-in reader with a pairing
  for that psalm; it is absent when there is no pairing

## 6. The two prompts (#325)

- [x] 6.1 Add the first-change hint: a toast, shown once per reader, when
  they change a psalm's tune
- [x] 6.2 Add the open-with modal: shown once per reader, when they open a
  psalm they have a tune of their own for; it asks whether psalms should
  open with their own tune or with the recommended one and says the answer
  can be changed in the ⚙ menu
- [x] 6.3 Apply the answer: when the reader has chosen their own tune, a
  psalm they have a pairing for opens with that tune, unless the address
  already names a tune — an explicit `?tune=` still wins

## 7. The library's page (#325)

- [x] 7.1 Add `/my-psalter`, which reads the session on the server and shows
  the reader's marked psalms, marked tunes, notes and pairings, and sends a
  reader who is not signed in to the sign-in page and back

## 8. The record (#325)

- [x] 8.1 Add the workstream to `docs/roadmap.md` and the change to
  `openspec/changes/README.md`
- [x] 8.2 Run the full test suite and the type check; the failures are the
  pre-existing ones on `master` (checked against the main checkout)

## 9. The follow-ups (#337)

Every task carries the issue number it serves: **#337**.

- [x] 9.1 Move "My Psalter" before "Log Out" in the desktop navigation and
  in the mobile menu (`src/components/SiteHeader.tsx`)
- [x] 9.2 Make the open-with question stick: closing it with the X, or with
  Escape, records that it has been asked, so it does not come back at the
  next psalm (`src/components/reader/ReaderOpenWithTuneDialog.tsx`)
- [x] 9.3 Name the tune in the question, and carry the name into the
  client state when the pairing is kept from the ⚙ menu
- [x] 9.4 Ask the question when a psalm with an existing pairing is
  *opened*, not at the moment the pairing is made — the hook keeps the
  pairing the server reported separately from the one the reader changes
  during the visit (`src/components/reader/useReaderLibrary.ts`)
- [x] 9.5 Give the ⚙ menu a signed-out state that advertises the reader's
  own things and says that an account is what it takes
  (`src/components/reader/ReaderGearSection.tsx`)
- [x] 9.6 Give the tune page's card the same signed-out state
  (`src/components/reader/ReaderTuneCard.tsx`)
- [x] 9.7 Add the sign-in prompt, mounted at the root of the site because
  the ⚙ menu that opens it sits inside a popover of its own
  (`src/components/reader/ReaderSignInPrompt.tsx`,
  `src/components/reader/ReaderSignInPromptHost.tsx`,
  `src/lib/reader-signin-store.ts`)
- [x] 9.8 Read the session from Better Auth's own store, so the reader's
  rows cost no session request of their own
- [x] 9.9 Update this change's spec delta with the new requirements, and
  the test file `tests/reader/reader-followups.test.tsx`
