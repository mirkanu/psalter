# Design

## Context

The pieces this change uses are already in the repository; what is missing is the
connection between them and anywhere to put a new answer.

**The recommendation graph** lives in `psalm_version_tunes`
(`src/db/schema.ts:229-244`): a psalm version to tune link with `is_primary` (the
recommended tune) and `is_backup`. 216 rows, 184 of them primary, 39 backups.
`fetchAllTunes()` (`src/db/queries/tunes.ts:131-140`) already computes
`recommendedPsalmIds` from it, deduplicated and sorted, and the tunes list sorts by
the length of that list and shows it in its "Psalms" column (`TuneTable.tsx:110-111`,
`TuneGrid.tsx:125-127`). The tune page already lists its recommended psalms and its
other psalms (`PsalmsByTuneSection`, fed from the same relation at
`src/app/tunes/[slug]/page.tsx:82-104`).

**What was really sung** lives in `service_items` — 936 rows, 92 distinct tunes, with
15 rows carrying no tune at all. This is the closest thing the site has to the
congregation's own record of what it sings, and nothing reads it for this purpose.

**What precentors chose** lives in `set_items` — 97 rows, of which 6 name a tune. The
column is nullable and mostly empty, because a set normally carries the psalm and the
tune is chosen later or not at all.

**Tunes nothing references** are real and numerous: 76 tunes have no recommended or
backup psalm link, and **69** are referenced by no psalm link, no service and no
historical link. There is no query anywhere that lists them.

**Feedback today** is `feedback_submissions` (`src/db/schema.ts:558-565`): a message, an
optional name and email, an optional page URL, a timestamp. It is written by
`POST /api/feedback` (`src/app/api/feedback/route.ts`), which is unauthenticated and
rate-limited at 5 per minute per IP, emails the operator
(`src/lib/feedback-email.ts` → `src/lib/email.ts`), and is read at
`src/app/admin-only/feedback/page.tsx` — a table, admin role only, redirecting to
`/login` otherwise. Ten rows so far.

## Goals / Non-Goals

**Goals:**

- A report about a psalm-and-tune pair, held as a pair, reachable from where the
  answer arises, and visible to the operator with its counts.
- The evidence a recommended-tune revision needs: what was really sung, what
  precentors chose, what nothing references.
- Reuse of the site's existing rate limiter, mail primitive, admin gate and on-demand
  schema creation, rather than a second mechanism for each.

**Non-Goals:**

- Changing which tune is recommended for a psalm. That remains an editorial decision,
  and the tool this change builds is the evidence for it.
- Retiring or deleting a tune. A tune is a piece of the congregation's music; whether
  to keep one is a decision, and deleting a row that services and sets point at is
  destructive. The report makes the candidates visible; nothing here removes one.
- Re-sorting the precenting tune picker by usage. The picker already sorts by how
  many psalms recommend a tune; changing that changes what a precentor sees while
  building a set, and the case for it has not been made.
- The revision-tracked repository for recommended-tune decisions (issue #11).
- A new copy of the reference graph. The `referencedBy` column the issue proposed is
  not built; the joins are read.

## Decisions

### D1 — #96 is re-scoped from a new column to reading the joins

The issue proposed a `referencedBy` JSONB column on `psalms` and `tunes`, populated at
build time from static psalm metadata, so that unused tunes could be found with a
`psalter.tunes_unused` view and evicted cheaply.

Two reasons not to build it, and one reason it is still worth doing:

1. *The rationale is dead.* The issue's own comment (2026-11-08) records it: Neon and
   Vercel are gone, the database is a Postgres container on the same volume as
   everything else, and `tunes` is 172 rows with no ceiling to optimise against. There
   is no storage problem to solve, so there is no reason to pay for a denormalised
   copy of a graph the database already holds.
2. *The graph is already there, and already surfaced.* `psalm_version_tunes` **is** the
   psalm-to-tune link; `recommendedPsalmIds` is that link read; the tune list's
   "Psalms" column and the tune page's psalm lists are that link shown. A second copy
   would be a second thing to keep in step with the first, and it would be a column
   on `psalms` — a table that holds scripture and titles — carrying a fact about
   tunes.
3. *What is genuinely missing survives.* Two things, and they are the whole of this
   change's #96 half: what the congregation **actually** sang and chose
   (`service_items`, `set_items`), and which tunes **nothing** references (69 of 172).
   Neither needs a new column: both are queries over tables that are already there.

**Alternative considered:** build the column anyway, as the issue's acceptance
criteria say. Rejected: it would add a migration and a build-time population step to
a project whose deploy path does not even push its schema (`db:push` is not part of
`scripts/deploy.sh`), and it would answer a question the database already answers.

### D2 — The report is a pair, in its own table, not a row in `feedback_submissions`

`feedback_submissions` is a message with an optional page URL. A report about a tune
is a statement about a **pair** — this psalm, this tune, this version — and the whole
value of it is in that structure: the reports are read grouped by pair, counted per
pair, and ordered by how many a pair has.

**Alternatives considered:**

- *Extend `feedback_submissions` with nullable psalm and tune columns.* Rejected: the
  generic table would then hold two kinds of thing — a message, and a structured
  report — and the generic admin page would need to answer two different questions.
  The email would too.
- *Store the pair in the message text.* Rejected: it makes the reports unreadable as
  reports, which is the only reason to store them.

So: a `tune_fit_feedback` table, created on demand in
`src/lib/tune-fit-feedback-schema.ts` beside `src/lib/recording-health-schema.ts`,
because the deploy path does not push the schema. Its columns: the psalm, the psalm
version (nullable), the tune, the note (nullable), the source (a visitor or a
precentor), and the timestamp.

### D3 — Two capture surfaces, one endpoint

The control appears where the answer arises:

- **The psalm page**, beside the recommended tune — a visitor singing the wrong tune
  to a psalm, or reading about it, is the person who knows.
- **The precenting set's item row**, beside the verse range that row already edits
  inline (`src/components/precent/SetItemRow.tsx:95-124`) — the precentor building
  the set is the person whose set would change.

Both post to `POST /api/tune-fit-feedback`. The endpoint is unauthenticated (a visitor
has no account) and rate-limited with the site's existing limiter; the precentor
surface is authenticated by the middleware and says so in the report's source.

### D4 — Every report is kept, and the count is the signal

Two reports about the same pair are two reports, not one row updated. A revision asks
"how many people have said this, and how widely is this tune used elsewhere?" — the
count is the evidence, and collapsing reports would destroy it.

The operator's email goes out for **every** report, not once per pair: unlike the
recording alert (which must not repeat, because it reports the same dead recording
over and over), each report is a new piece of information and each one is worth an
email. The once-per-recording discipline is not borrowed here.

**Alternative considered:** one row per pair with a count column, and one email the
first time. Rejected: it loses the notes, and it loses the fact that a second person
agreed.

### D5 — The reports are read in the admin area, grouped by pair

A new page under `src/app/admin-only/`, beside the existing feedback page, listing
each pair once with its count, ordered so the pair reported most is first, with the
notes shown. It uses the same admin check as the existing page (a session whose role
is `admin`, otherwise a redirect to `/login`) and the same table components from
`src/components/ui/table`.

### D6 — Usage is a query, read where the page is built

A new query module (`src/db/queries/tune-usage.ts`) computes, per tune: the number of
recorded services that sang it, the number of precenting sets that chose it, and
whether anything references it at all. The tune page and the tune list read it the
way they read everything else — at build time, inside the same cached read helpers
(`unstable_cache` with the `PRECENT_CACHE_TAG`, as `fetchAllTunes` does).

The figures therefore change at a redeploy, exactly as every other figure on those
pages changes. That is stated as a requirement rather than left implicit, because the
numbers are the point of the feature and a stale number would be worse than none.

**Alternative considered:** counting usage at request time. Rejected: those pages are
prerendered and have no runtime database access; adding one would change the caching
story for the whole site to answer a question a precentor asks once a quarter.

### D7 — The report of unreferenced tunes is admin-only and read-only

A second admin-only page lists the tunes that nothing references: no
`psalm_version_tunes` row (primary or backup), no `psalm_version_historical_tunes`
row, and no `service_items` row. 69 tunes today.

It is a **report**, not a deletion tool. The issue's word was "evictable", and the
storage pressure that made eviction interesting is gone; what remains is the editorial
question — *is this tune part of the congregation's psalter, or is it here because
somebody uploaded a recording of it?* — and the answer is a decision for the
operator, taken outside this change.

**Alternative considered:** a "retired" flag on the tune, set from the report. Rejected:
retiring a tune changes what the site shows for it — the tune page, the pickers, the
list — and that is a visible behaviour with its own requirements. It is a separate
change, and the report is the thing that makes it possible.

### D8 — The public surfaces are unchanged apart from the two additions

The recommendation graph stays where it is. The psalm page's recommended-tune area
gains a small control; the tune page gains the usage figures; the tune list gains the
usage signal; the precenting set's row gains a control. Nothing else moves, and
nothing about the sing view changes — the psalm page is a static route and the new
control is a client component that posts to an endpoint.

### D9 — A report goes to one address, and to nobody else

The email about a report goes to exactly one address: the site's feedback address,
`manuelkuhs@gmail.com` by default and overridable by the single environment variable
`PSALTER_FEEDBACK_TO_ADDRESS`. It is never a list, and a report is never copied to
anyone else — not to the person who reported it, not to a precentor, not to a
mailing list. The mailing list in the site is the changelog subscriber list, which is
for publishing release notes, and publishing is the operator's word alone.

**Alternative considered:** the feedback address and the recording-alert address as
two recipients. Rejected: they are the same person, and a second address is a second
thing to configure for no gain. The new module reads the feedback address, because a
tune-fit report is feedback.

**Alternative considered:** replying to the reporter by email when they leave one.
Rejected for now: it would make the report a correspondence, and the reply would
have to be moderated before it went anywhere near a stranger's inbox. The report is
read in the admin area, and the answer to it is a decision about the recommended tune,
not a reply.

## Risks / Trade-offs

- **[The reports are anonymous and unverified.]** A report is a stranger's assertion
  about a tune. → The report is evidence, not a decision: it is shown with the usage
  figures so the operator can weigh it, and nothing changes automatically. The
  endpoint is rate-limited and validated against the psalm and tune the site holds.
- **[A report names a psalm version that does not exist.]** → The endpoint validates
  the version against the psalm and refuses a report that names a version that psalm
  does not have.
- **[The usage figures are stale between deploys.]** → Stated as a requirement and
  true of every figure on those pages; the deploy rule is the site's existing one.
- **[The `service_items` rows carry no tune for 15 of 936 rows.]** → Those rows count
  for nothing here; they are excluded by the query, not by a guess.
- **[The precenting-set usage figure is tiny — 6 tuned rows out of 97.]** → The figure
  is shown as it is, including as zero, rather than being dressed up. If the
  precentors' sets become a real signal, it will show itself.
- **[The report page adds two admin pages to a small admin area.]** → The admin area
  is already a placeholder (`src/app/admin-only/page.tsx`); two more pages under it
  are cheaper than one more mechanism elsewhere.

## Migration Plan

1. The `tune_fit_feedback` table is created on demand by the first request that
   needs it, as `recording_health` is — no migration, no deploy-time schema step.
2. Merge to `master` through a PR; deploy to the preview (`psalter-preview deploy`).
3. The operator tests on `psalter-beta.gsdlabs.dev`: reports a tune from the psalm
   page, sees it in the admin area, sees the count, and sees the usage figures on a
   tune page and in the tune list.
4. Only then a production deploy (`bash scripts/deploy.sh` on the VPS).
5. Rollback: the change adds a table and two pages; reverting the commit leaves the
   table in place, which is harmless, and the reports stay readable in the database.

## Open Questions

- Whether the congregation would rather the church host its own recordings
  (issue #201) — a decision, not a build, and it changes nothing here.
- Whether the precenting tune picker should sort by usage. Deferred: the case has not
  been made, and the picker's current order is what a precentor sees while building a
  set on the morning of a service.
