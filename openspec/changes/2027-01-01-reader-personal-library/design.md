# Design

## What the reader's own things are

Four things, and each has one owner and one subject:

| Thing | Subject | Where it is seen |
|---|---|---|
| a favourite | a psalm versification, or a tune | the ⚙ menu (psalm), the tune page (tune), `/my-psalter` |
| a note | a psalm versification, or a tune | the ⚙ menu (psalm), the tune page (tune), `/my-psalter` |
| their own tune | a psalm versification | the ⚙ menu, the tune selector, `/my-psalter` |
| their preferences | the reader | the ⚙ menu, the two prompts |

**The psalm versification is the unit.** The operator's answer to the question
of what a psalm favourite belongs to was the versification, and the same
reasoning holds for a note and for a pairing: 45a and 45b are different
texts with different tunes, so a note about "the psalm" is ambiguous between
them and a pairing is certainly not the same. The site already distinguishes
them everywhere else — the URL carries the letter, the pages are separate,
and the tune picker is per versification.

**The tune is the unit for a tune.** A tune has no versions of itself; the
id is the tune.

So one table of favourites and one of notes, each with a `kind` and a
`target_id`, where `target_id` means a `psalm_versions.id` when the kind is
`psalm` and a `tunes.id` when the kind is `tune`. The kind is in the table
rather than implied by the id because one id space cannot hold both.

## The tables

Four tables, created on demand by `src/lib/reader-library-schema.ts`, in the
pattern of `src/lib/custom-plan-schema.ts` — the deploy path does not push
the schema, so the tables are made when they are first needed and the
statements are idempotent.

### `reader_favourites`

| Column | Type | Meaning |
|---|---|---|
| `user_id` | text, not null, → `user.id` | whose favourite |
| `kind` | text, not null | `'psalm'` or `'tune'` |
| `target_id` | integer, not null | the psalm version or the tune |
| `created_at` | timestamp, not null | when it was marked |

The primary key is `(user_id, kind, target_id)`, so a favourite is marked
once and the row is the record of it.

### `reader_notes`

| Column | Type | Meaning |
|---|---|---|
| `user_id` | text, not null, → `user.id` | whose note |
| `kind` | text, not null | `'psalm'` or `'tune'` |
| `target_id` | integer, not null | the psalm version or the tune |
| `body` | text, not null | the note itself |
| `updated_at` | timestamp, not null | when it was last written |

The primary key is `(user_id, kind, target_id)`. A note of an empty body is
a deleted note, so the row is removed rather than kept empty.

### `reader_psalm_tunes`

| Column | Type | Meaning |
|---|---|---|
| `user_id` | text, not null, → `user.id` | whose pairing |
| `psalm_version_id` | integer, not null, → `psalm_versions.id` | the versification |
| `tune_id` | integer, not null, → `tunes.id` | the tune they keep for it |
| `created_at` | timestamp, not null | when it was first kept |
| `updated_at` | timestamp, not null | when it was last changed |

The primary key is `(user_id, psalm_version_id)`. There is one pairing per
versification per reader: keeping a new tune for the same versification
replaces the old one.

### `reader_settings`

| Column | Type | Meaning |
|---|---|---|
| `user_id` | text, primary key, → `user.id` | whose settings |
| `prefer_own_tune` | boolean, not null, default false | open psalms with the reader's own tune |
| `seen_tune_change_hint` | boolean, not null, default false | the first-change hint has been shown |
| `seen_open_modal` | boolean, not null, default false | the open-with modal has been answered |
| `updated_at` | timestamp, not null | when they were last changed |

Two booleans and a preference. The two booleans are what make the two
prompts first-time prompts; the preference is the answer the reader gave.

## The prompts, and what "first time" means

### The first-change hint

Shown when a reader changes a psalm's tune and has not been shown it before.
It is a **toast** — the site already uses them, they do not block, and a
reader who is in the middle of choosing tunes should not be interrupted by a
modal.

The hint says that the pairing can be kept, and that the ⚙ menu is where.
It does not save anything by itself: the reader has to choose to keep it.

It is shown once, ever, per reader — `seen_tune_change_hint`. Not once per
psalm: the reader has been told where to keep a pairing, and telling them
again on every psalm is the way to make a hint into a nuisance.

### The open-with modal

Shown when a reader opens a psalm they have a pairing for, and they have not
answered the question yet. It is a **modal**, because it asks for a decision
with two answers, and because the question is one the reader will want to
answer rather than dismiss.

Its two answers are "Always open psalms with my own tune" and "Open with the
recommended tune". The first sets `prefer_own_tune` to true; the second sets
it to false. Either way `seen_open_modal` becomes true, so it is asked once.

The modal says that the choice can be changed in the ⚙ menu, and the ⚙ menu
has the switch that changes it.

### What "open with my own tune" does

When `prefer_own_tune` is true and the reader has a pairing for the
versification they are on, the psalm opens with **their** tune rather than
the recommended one.

The psalm page is statically rendered and edge-cached, so this cannot be
decided on the server — it is decided in the browser, after the reader's own
library has been fetched. The sing view already has a place for this: the
`tune` search parameter. The reader's own tune is applied as an override
that yields to an explicit `?tune=` in the address, so a reader who picked a
tune deliberately keeps it, and a reader who has not keeps their own.

The pairing is always one of the tunes the picker offers for that
versification — it was chosen from there — so it is in the list the sing
view already builds, and the override needs no new data.

## Where the state is fetched, and why it is fetched in the browser

The psalm and tune pages are `force-static` and edge-cached. Nothing about a
reader may be in their HTML: it would be served to every visitor.

So all of this is client state, fetched after the page loads:

- the reader's favourites, note and pairing for the thing being read;
- the reader's preferences.

One endpoint answers all of it for the page: `/api/reader/library`, with the
psalm version and the tune as parameters. It answers 401 to a reader who is
not signed in, and the client treats that as "there is no library here" —
which is also how it renders for an anonymous visitor, with no rows at all.

The hook that holds it is `src/components/reader/useReaderLibrary.ts`. It
uses `authClient.useSession()` to know whether there is a reader at all — the
same call the site header already makes on every page — and only asks the
library endpoint when there is one, so an anonymous visitor pays nothing.

## The ⚙ menu's rows

The Gear menu is where the reader already chooses how they read a psalm, so
it is where the psalm's own things live. Three rows, in this order, above
the separator that precedes Study:

1. **A heart** — "Favourite this psalm". It is a heart because the operator
   asked for a heart, and a heart is a thing people recognise as a marker.
   It is filled when the psalm is marked.
2. **"Your note"** — opens the note editor for this psalm.
3. **"Your tune"** — the pairing. It says what the reader keeps for this
   psalm, and offers to keep the tune they are reading now, or to stop
   keeping one. When there is no pairing it says so, and offers to keep the
   current tune.

They are rendered only for a signed-in reader. For an anonymous visitor the
menu is exactly what it was.

**The note editor** is a small dialog with a text area and a save button. It
is a dialog rather than an inline row because a note is written in words, and
a row in a menu is not a place to write them. The text area keeps its
contents as the reader types, and the save button writes them; the note is
also saved when the dialog closes, so a reader who writes and dismisses does
not lose the words.

## The tune page's heart and note

On the tune's own page, the heart and the note sit together under the tune's
name, in one card. They are the tune's own things, and they are together
because the operator said they should be.

The card is a client component: the tune page is static, so the state is
fetched in the browser. For a reader who is not signed in, the card is not
rendered at all.

## The tune selector's "Your tune"

The tune picker gets a section at the top, above the recommended tunes:

```
Your tune
Ostend            [the reader's own pairing for this psalm]
```

It is shown only when there is a pairing, and only to a signed-in reader.
The reader's own tune is often also the recommended tune for the psalm, in
which case the section and the recommended section show the same tune — that
is correct, and the reader's own is marked as theirs.

The section is shown in both of the picker's modes, because the reader may
open either.

## The library's page

`/my-psalter` shows the reader everything they have marked:

- the psalms they have marked, each linking to that versification;
- the tunes they have marked, each linking to the tune;
- their notes, each under the thing the note is about;
- their pairings, each showing the psalm and the tune they keep for it.

It is a server-rendered page, because it is about the reader and nothing
about it is shared: it reads the session on the server and asks the database
for the reader's own rows. It is `force-dynamic`, and it sends
`Cache-Control: private, no-store`, so it is never cached for anybody else.

A reader who is not signed in is sent to the sign-in page and brought back.

## The endpoints

All four are under `/api/reader/`, and all four require a session.

**The names avoid the edge's cache rules.** The `cprc.co.uk` zone has a
rule that caches anything whose path contains `/tunes/` for a year, with the
edge's `edge_ttl` overriding the origin's headers. A personalised response
under a path that matched that rule would be served to every visitor. The
paths here are `/api/reader/library`, `/api/reader/favourites`,
`/api/reader/notes`, `/api/reader/psalm-tune` and
`/api/reader/preferences` — none of which contains `/tunes/`,
`/explore/`, `/psalms/` or `/precent/`. Each response also sends
`Cache-Control: private, no-store`.

| Route | Method | Body / query | Answers |
|---|---|---|---|
| `/api/reader/library` | GET | `?psalmVersionId=&tuneId=` | the reader's state for the page |
| `/api/reader/favourites` | POST | `kind`, `targetId` | the new state of the heart |
| `/api/reader/notes` | POST | `kind`, `targetId`, `body` | the saved note |
| `/api/reader/psalm-tune` | POST | `psalmVersionId`, `tuneId` (null to stop keeping one) | the pairing |
| `/api/reader/preferences` | POST | any of `preferOwnTune`, `seenTuneChangeHint`, `seenOpenModal` | the settings |

Every one of them answers 401 to a reader who is not signed in, and 400 to a
body that does not make sense — a `kind` that is not `psalm` or `tune`, a
target that is not a number, a psalm version that does not exist.

## Rate limiting

The endpoints that write are rate-limited per address: twenty writes a
minute. A reader marking things is not a machine; a machine is.

## The reader's own data is the reader's own

Every read is scoped to the reader's own id, and every write is too. There
is no route that takes a reader's id from the request. A reader cannot read
another reader's library by asking for it, because the id in the query is
the *subject's* id (the psalm version or the tune), never the owner's.
