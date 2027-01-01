# Design

## D1 — The plan is cut from the daily plan's own material

The 365-day plan is already the Psalter cut into days: day 1 is Psalm 1
verses 1–6, day 2 is Psalm 2 verses 1–6, and so on to day 365, Psalm 150. Each
day is one psalm and one range of verses.

That is the material. Both ways of cutting use it, in the same order — the
365-day plan is the material grouped one day per reading, and the
stanza-per-day plan is the same material grouped more finely. Nothing is
added, nothing is dropped, and a reader who has ticked off day 40 of the
365-day plan and then switches to 4 stanzas a day has not lost anything.

**Alternative rejected**: cut the whole Psalter from the psalm versions'
lyrics, ignoring the daily plan. It would produce a different plan — one that
covers the parts of some psalms the daily plan leaves out — and the two ways
would then not be two ways of the same thing.

## D2 — A stanza is the unit the tick is recorded against

The tick has to survive a change of the stanza count (the reader may find that
4 stanzas a day is too many, or too few). If a tick were recorded against a
day's *position* in the plan, changing the count would renumber the days and
every tick would land on the wrong day.

So the tick is recorded against the stanzas the day holds, not against the
day. Each stanza is named by its psalm version and its index within that
version — the same coordinates the site already uses for a stanza selection
(`?stanzas=2,5`), and the same rule the site's stanza labels already follow:
a verse that runs past a stanza boundary belongs to both.

That gives the three properties the change asks for, without a second
mechanism:

- A day is done when every stanza it holds is ticked.
- A day that is partly done is a day where some stanzas are ticked and some
  are not.
- Changing the stanza count regroups the same stanzas into new days, and the
  ticks stay on the stanzas.

**Alternative rejected**: record the tick against the day and re-map the old
days onto the new ones when the count changes. It needs a rule for "which old
day does this new day correspond to" — and the answer is not well defined when
the days no longer line up.

## D3 — A stanza is resolved from the psalm version's own text

Which stanzas a reading covers is not in the database: `daily_readings` holds
a psalm and a range of verses, and the stanzas that carry those verses depend
on the psalm version's own text. The site already answers that question, in
`src/lib/stanza-selection.ts`: `resolveVerseRangeToStanzas` takes a verse
range and the stanza labels of a version and returns the stanzas it covers,
and the labels themselves are derived from the version's lyrics by
`deriveStanzaLabels` (`src/lib/stanza-verse-labels.ts`).

So the plan is built the same way the psalm page resolves `?verses=`: derive
the labels of the version the reading belongs to, resolve the range to
stanzas, and use those stanzas.

**Which version a reading belongs to.** A psalm may have two versifications
("45 (First Version)", "45 (Second Version, Recommended)"), and Psalm 119 has
twenty-two verse-range sections that are parts of one psalm, not alternatives.
The site already has one rule for this — `resolveCanonicalVersion` in
`src/lib/canonical-psalm-version.ts`: the versification marked *Recommended*,
and otherwise the lowest version id; and a psalm whose rows are all
verse-range sections has no canonical versification, so each of its sections
stands on its own.

The plan follows that rule, with one addition the site does not need: a
reading of Psalm 119 names a verse range, and the section whose label carries
that range is the one the reading belongs to.

**Where a reading's range resolves to nothing.** Two readings in the current
data — Psalm 148 verses 1–6 and 7–14 — name a psalm version whose stanzas
carry no verse references at all (the "Second Version, Recommended" of Psalm
148 has no `bibleVerseRef` on any line), so the range resolves to no stanzas.
Those two days fall back to the whole of the psalm's stanzas, so the material
is neither lost nor double-counted. The plan's material is therefore 1,989
stanzas, against the Psalter's 2,052 in total.

**Where two readings claim the same stanza.** Nine stanzas are claimed by two
readings — a verse that runs past a stanza boundary, so that the stanza is
half in one reading and half in the next. The plan counts a stanza once, at
the reading that claims it first, and the tick is recorded against the stanza,
so this makes no difference to the tick.

## D4 — The cutting is a pure module

`src/lib/custom-plan.ts` holds the cutting, as pure functions with no
database and no React — the shape the project's other plan helpers take
(`src/lib/daily.ts`). It takes the readings and the material, and returns:

- the days of the 365-day plan, one per reading;
- the days of the stanza-per-day plan, the material grouped into runs of at
  most `x`.

The grouping rule is the plain one: walk the material in order and start a new
day whenever the next stanza would make the day longer than `x`.

A day is therefore at most `x` stanzas. What a day holds is a list of
(psalm, stanzas) pairs, because the cut can fall inside a reading: a reading
is one psalm's verses, so the tail of a reading and the head of the next
reading are of different psalms, and a day that straddles the two holds
stanzas of both. Consecutive readings are often of the same psalm (days 2 and
3 are both Psalm 2), so most days hold one psalm and only the days whose cut
lands across a psalm boundary hold two.

The day holds its stanzas grouped by psalm, in the order the material runs,
and offers one link per psalm — each link carrying the stanzas that day holds
for that psalm, in the `?stanzas=` form the site already uses.

## D5 — The progress is two tables, created on demand

Two tables:

- `custom_plans` — one row per reader: the reader's user id, the plan they
  have chosen (`days` or `stanzas`), the stanza count, and when it was last
  changed.
- `custom_plan_ticks` — one row per ticked stanza: the reader's user id, the
  psalm version id, the stanza index, and when it was ticked.

They are created on demand by `src/lib/custom-plan-schema.ts`, with
idempotent DDL, because **the deploy path does not push the schema** — the
same reason `recording_health`, `tune_fit_feedback` and the `changelog_posts`
category column are all created on demand. The Drizzle definitions live in
`src/db/schema.ts` beside the tables they describe, and the two must be kept
in step, as `tune-fit-feedback-schema.ts` says of its own table.

The stanza is identified by (psalm version id, stanza index). The version id
is the row's own id — the site already uses psalm version ids to mean "this
versification of this psalm", and a stanza index means "this stanza of that
version" everywhere else in the site.

**Why not the day's position.** See D2.

## D6 — The API is authenticated and owns the cut

Two endpoints under `/api/custom-plan/`:

- `GET` — the reader's plan settings and the stanzas they have ticked.
- `POST` — the reader's plan settings (which plan, and the stanza count), and
  the tick state.

Both require a session, using the site's existing `getSessionOr401` helper
(`src/lib/precent-auth.ts`). A tick is recorded against a *stanza*, so the
endpoint takes a stanza's coordinates and writes or deletes the row for it;
the day's worth of stanzas is a loop over that day's coordinates.

The endpoint recomputes the plan from the same pure module the page uses, so
the server and the browser always agree about which stanzas a day holds.

## D7 — The page is one server-rendered page with a client island

`/daily/custom` is a server component: it reads the session, reads the
reader's settings and ticks, computes the plan, and renders the days. The
tick-off is a client island (`'use client'`, imported with
`dynamic(..., { ssr: false })` where it needs the browser), and it posts to the
API and updates what it shows.

The page is `force-dynamic`: it depends on the session, and it must not be
cached or statically exported.

**Why not localStorage.** The point of the change is that the progress is the
reader's, not the browser's. A reader who signs in on their phone and then on
the family laptop sees the same plan, and the site keeps the record if the
browser is cleared.

## D8 — The standard calendar is untouched

`/daily` keeps its calendar, its month navigation, and its links exactly as
they are. The change adds one link to it. The custom page is a separate route,
because the two surfaces answer different questions: the calendar answers
"what is today", and the custom page answers "where am I in my own plan".

## D9 — Mobile-first, as the site is

The plan page is read on a phone. The tick-off is a whole-row target, at least
44 px tall, so it can be tapped with a thumb. The days are a list, not a
calendar grid, because a list scrolls and a grid does not — and the plan can
be five hundred days long. The layout is verified at 390, 768 and 1440 px.

## D10 — What is left out

- **Printing or exporting the plan.** Not asked for.
- **Sharing a plan.** A plan is personal; two readers with the same stanza
  count have the same plan and no need to send each other a link.
- **The plan's own calendar.** The custom page is a list of days with a
  tick-off; it is not a year view, and it does not move the standard
  calendar's days around.
- **Choosing a different versification.** The plan follows the site's
  canonical rule (D3). A reader who wants the other text of Psalm 45 can open
  that psalm and choose; the plan does not carry the choice.
