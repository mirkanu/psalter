# Design

## Context

The plan page and its model already exist (issue #322, merged as
`b7766ec3`). What shapes this change:

- **The plan is derived, never stored.** The days come from the daily plan's
  365 readings, cut by `src/lib/custom-plan.ts`. A tick is recorded against a
  *stanza* (`custom_plan_ticks.psalm_version_id` + `stanza_index`), not a day,
  so regrouping the plan never loses the reader's progress. Every option this
  change adds is a regrouping, so this property is what makes them safe.
- **The tables are created on demand**, not pushed: `src/lib/custom-plan-schema.ts`
  runs `CREATE TABLE IF NOT EXISTS` from the server process. The deploy path
  does not push schema, so a new column needs `ALTER TABLE ... ADD COLUMN IF
  NOT EXISTS` as well — the `CREATE TABLE` statement alone would not add it to
  an existing table.
- **`/daily` is a static (T1, ISR) route** and the home page is
  `force-static`. Neither may become per-request dynamic for a tab preference.
- **The house `Breadcrumbs` component exists** (`src/components/Breadcrumbs.tsx`),
  with the JSON-LD and the 390 px squeeze behaviour; the house tab strip is
  shadcn's `Tabs` (`src/components/ui/tabs.tsx`), as used by `PsalmTabs`.
- **A day may hold more than one psalm**: 95 of the 365 standard days do, and a
  custom split can too unless the single-psalm rule is on.
- The site is mobile-first, and every visual change is checked at 390, 768 and
  1440 px.

## Goals / Non-Goals

**Goals:**

- One change to the plan's shape never loses the reader's ticks.
- The reader's place in the plan is visible without scrolling: ten days ahead,
  the last three sung at the top.
- A tap on a day is one action — it marks the day and takes the reader to the
  psalm.
- The daily plan's page stays a static route, and the home page stays static.

**Non-Goals:**

- The standard 365-day plan itself is unchanged. The custom version is the
  same material cut another way.
- No new account capability: the plan is still for signed-in precentors only,
  and the home page offers it to everyone without asking the server who the
  visitor is.
- Not a new sharing or export feature.

## Decisions

### The "built" flag is a column, not a heuristic

Whether a reader has built a plan is stored, rather than inferred from the
presence of a `custom_plans` row or from having ticked something. The reader
builds a plan by confirming it, and that confirmation is the event.

*Alternative considered:* treat "the reader has ticked a day" as built. Rejected
— it makes the first tick a state change the reader did not ask for, and a
reader who builds a plan and sings nothing on it would keep being asked to
build it.

`custom_plans` gains `built_at` (nullable timestamp) and
`single_psalm_per_day` (boolean, default true). Both are added by
`ALTER TABLE ... ADD COLUMN IF NOT EXISTS` in the on-demand schema module.

### The single-psalm rule applies to the custom split only

The rule is implemented in `cutByStanzaCount`: a day ends when it reaches `x`
stanzas **or** when the next stanza belongs to a different psalm. The rule is
*not* applied to the 365-day plan, whose days are the daily plan's readings:
splitting the 95 two-psalm days would make it 460 days, and the reader chose
that option precisely to have 365 days at their own pace.

*Alternative considered:* apply the rule to both cuts. Rejected — it would
silently change the length of the plan the reader picked for its length.

### The day's psalm is opened by the tick, and the tick is what removes the link

The day row carries no hyperlink (the operator's decision). Tapping a day that
is not yet done ticks it and, 500 ms later, routes to the psalm on the stanzas
the day holds. Tapping a day that is already done unticks it and opens
nothing.

When the day holds two psalms, the tick is kept and the row offers the two
psalms to choose from, rather than opening one arbitrarily. The route is the
existing `planGroupHref` — the same address the link used to carry — so the
psalm opens on exactly the stanzas the day holds.

*Alternative considered:* open the first psalm of a two-psalm day silently.
Rejected — the reader may have sung the other one.

### The list is composed on the client, from the whole plan

The server sends the whole plan's days, as it does today; the client slices it.
The plan of a 365-day cut is 365 days and of a 4-stanza split is ~500 days,
and both are a few hundred small objects — well within what a client island
already receives.

The list is composed as: the last three sung days (as a "recently sung"
group), an optional "Show previous" group of the earlier sung days, then the
days ahead, ten at a time behind "Load more".

*Alternative considered:* paginating on the server. Rejected — it would make
the "last three sung" and "the days ahead" two separate queries with two
different notions of order, and the day's position would then matter, which
is exactly what the stanza-keyed ticks avoid.

### The tab strip is client-side, and both panels are rendered

`/daily` stays `force-static`. Both panels — the calendar and the
custom-version card — are rendered by the server, and the client picks which
one is visible from the URL, then from `localStorage`. The choice is applied in
a layout effect, before paint, so a reader who last used the custom tab does
not see the calendar flash.

*Alternative considered:* making `/daily` dynamic so the server could read
`?tab=`. Rejected — it would move a popular static route to a per-request
database read for a preference that is the reader's own, and the AGENTS.md
cache tactics treat that route as ISR.

The custom panel asks the reader's plan from `/api/custom-plan` (which
answers 401 to a reader who is not signed in), so the panel can say "your plan:
at most 4 stanzas a day" to a signed-in reader and "sign in to build your own
version" to one who is not, without the page itself being dynamic.

### The tab preference is stored in the browser, keyed by the site

`localStorage` under one key, holding the last tab. The URL wins over it, so
`/daily?tab=custom` is a link that works, and an unrecognised value falls back
to the standard tab — the behaviour the house tab spec already requires.

### The home page's pill is static

The Daily card's "Today's Psalm" pill is joined by a second pill, "Custom
version", linking to `/daily/custom`. The card is rendered by a static page
that asks the server nothing about the visitor, so the pill reads the same for
everyone; a visitor who is not signed in is sent to the sign-in page by
`/daily/custom` itself and returned afterwards.

### The reset is a bulk delete, guarded by a confirmation

`POST /api/custom-plan` gains `reset: true`, which deletes every tick for the
reader in one statement. The query layer gains `clearCustomPlanTicks`; the
existing per-stanza path is left alone. The confirmation is the house `Dialog`
component — there is no `AlertDialog` in the project.

A reset unticks the days and keeps the plan: the plan is the reader's choice
and the ticks are their progress.

## Risks / Trade-offs

- **[The plan grows by ~35 % in the payload]** — the server already sends the
  whole plan today, so this is not a regression, but the days are now also
  sliced on the client. → The plan is a few hundred plain objects; the cost is
  measured in kilobytes and is unchanged from today's behaviour.
- **[A day of two psalms now needs a second tap]** — a reader who expects one
  tap to open the psalm gets a choice instead. → The row shows both psalms
  plainly, and the choice is one tap on the psalm they want.
- **[The auto-open navigates away from the plan]** — a reader who taps a day
  by accident leaves the page. → The tick is kept, the psalm opens on exactly
  the stanzas the day holds, and the browser's back button returns to the plan
  with the day ticked.
- **[`ALTER TABLE` on every process start]** — the on-demand schema module
  runs once per server process, and `ADD COLUMN IF NOT EXISTS` is a no-op when
  the column is there. → The statement is idempotent and cheap; the existing
  module already runs `CREATE TABLE IF NOT EXISTS` the same way.
- **[The tick-off and the route happen together]** — a tick that fails to save
  would still navigate. → The tick is saved before the navigation is scheduled,
  and a failed save shows the error and does not navigate.

## Migration Plan

1. The two columns are added by the on-demand schema module on the first
   request after the deploy. `built_at` is null for every existing row, so an
   existing reader's plan is treated as not yet built and they are offered the
   choice once — their ticks are untouched.
2. `single_psalm_per_day` defaults to true, which is the new default the
   operator asked for. Existing rows read as true.
3. Rollback is a revert of the deploy; the columns are additive and are left
   in place by the rollback.

## Open Questions

None. The three questions the operator was asked — the meaning of the
single-psalm option, whether the 365-day plan stays an option, and whether a
quiet way to open a psalm without ticking it is kept — were answered before
this design was written.
