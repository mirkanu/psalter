# Design

## Where the date lives

The post's date is `changelog_posts.created_at` — the column the site
already publishes as the post's date. `fetchPublishedPosts` orders by it,
`ChangelogPostCard` shows it, and the query's own comment says what it is:
"every row in changelog_posts is published, so createdAt is the publish
date".

So the feature needs **no schema change**, and that matters here: the deploy
path does not push the schema, so a new column would be a step somebody has
to remember at deploy time. The column the site already treats as the post's
date is the post's date.

What is lost is the fact of *when the row was written* — which nothing
reads, and which for a changelog is the less interesting fact.

## The date is a calendar day, not an instant

The admin picks a day, not a moment. A day is not a time zone, so the value
must not drift with the reader's.

- **Stored** as that day at **00:00:00 UTC**. Midnight UTC is the start of
  the day, and it is an instant the database can hold.
- **Shown** in **UTC**, from the UTC parts of the date: "16 December 2026".
  The formatting is done by hand rather than with `Intl` or a date library's
  locale machinery, because the output has to be the same everywhere —
  "16 December 2026" in English, whatever the host's locale and whatever ICU
  data it carries. (The date-fns this project has does not read a time zone:
  its `format` takes no `timeZone`, and `@date-fns/tz` is not installed.)

The alternative — storing noon UTC and formatting in the reader's own zone —
would put a post a day out for anyone east of UTC+11 (New Zealand in
summer), and storing midnight UTC while formatting locally would put it a
day out for anyone west of UTC. Fixing the zone on both sides is the only
combination that shows the chosen day everywhere.

The one post that already exists was written at 15:31 UTC, so it keeps the
date it shows.

## The field

A date input (`<input type="date">`) — the browser's own picker, keyboard
accessible, and it speaks the visitor's locale while storing 'YYYY-MM-DD'.

- **In the composer**, it starts as today, so the common case (a post about
  something that happened today) is one field left alone.
- **In the edit form**, it starts as the post's current date.

## The rules the routes keep

Both routes already refuse an empty title, an empty body and over-long
values. The date joins them:

- a date that is not a real 'YYYY-MM-DD' is refused with 400, and nothing
  is written;
- a date that is absent is not a change — the edit keeps the post's date,
  and a post written without one is dated the day it was written.

## Ordering

`fetchPublishedPosts` orders by `createdAt` descending, so a post whose
date is changed moves to where that date belongs, with no change to the
query. The edit route's old note — "does not touch createdAt (so the post
keeps its original position)" — holds for every edit that does not change
the date, which is every edit that does not ask for it.

## The broadcast

Unchanged. A post's broadcast says what changed; the date on the post is
not part of it, and editing a post never re-emails anybody.
