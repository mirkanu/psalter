# Design

## Context

The daily plan's page (`/daily`) is a static route: it renders the 365-day
calendar and, since the last change, a second tab whose panel holds a small
card saying what the reader's plan is and offering a button that navigates to
`/daily/custom`.

The plan itself is **derived, never stored**: the days come from the daily
plan's 365 readings, cut by `src/lib/custom-plan.ts`, and the reader's progress
is a set of ticked stanzas kept against their account. The cut needs every
psalm version's text, which the server derives.

So the plan cannot be rendered in the static HTML of `/daily`: the tab's panel
is a static rendering of a page whose content depends on who is reading it.

## Goals / Non-Goals

**Goals:**

- The plan is in the tab, with no step in between.
- The daily plan's page stays a static route: the cost of the plan is paid by
  the readers who open the tab, and only when they open it.
- One implementation of the plan's data, whether it is fetched or rendered.

**Non-Goals:**

- The plan's behaviour does not change: the build mode, the tick-off, the
  reset and the days ahead are as they are.
- The daily plan's own calendar is untouched.
- No change to how the plan is cut, or to what a tick is recorded against.

## Decisions

### The tab fetches the plan; the page stays static

The custom tab's panel is a client component that fetches the reader's plan
from a new endpoint when the tab is opened, and renders the same plan
component the standalone page used.

*Alternative considered:* make `/daily` dynamic and render the plan on the
server when `?tab=custom`. Rejected for two reasons. The page would then pay
for the material derivation on every request — including for the anonymous
visitors who never open the tab — and it would still not cover the reader whose
*last* tab was the custom one, because that choice lives in their browser and
the URL would carry no `?tab=`. The client fetch is the only shape that serves
both cases.

### The plan's data is assembled in one place

The page's assembly — the reads, the material, the two cuts, the day counts,
the view of each day — moves out of the page and into
`src/lib/custom-plan-view.ts`, which the new endpoint calls. The plan's
component takes its data as props either way, so there is one shape and one
place that builds it.

### The plan's address becomes a way in

`/daily/custom` redirects to `/daily?tab=custom`. It is not deleted: the home
page's pill, the sign-in callback and any bookmark keep working, and they all
end up in the one place the plan lives. The redirect keeps the URL that the
reader was given.

*Alternative considered:* keep `/daily/custom` as a second page showing the
same plan. Rejected — two pages showing one thing is two places to change, and
the operator's point was that there should not be a step between the tab and
the plan.

### The plan component tells its host when the plan has changed

The plan component re-reads the server's days after a save, because the cut
may have changed. On a server-rendered page that was `router.refresh()`; in
the tab there is no server rendering to refresh, so the component is given an
`onPlanChanged` callback and the tab re-fetches. When there is no callback,
the component refreshes the page as before — which is what a page that renders
the plan itself would want.

### The tab's panel is not wrapped in the house panel chrome

The standard tab's panel is a bordered box around the calendar. The custom
tab's panel holds the plan, which has its own cards; a box inside a box would
read as two things. The tab's *strip* is the house one either way, which is
what the house tab spec requires.

## Risks / Trade-offs

- **[The plan costs a request and a wait]** — the reader who opens the tab
  waits for the plan to be fetched and computed. → The tab says what it is
  doing while it waits, and the fetch happens only when the tab is opened.
- **[The plan is fetched again after every change]** — building or editing a
  plan re-cuts it on the server, and the tab needs the new days. → The
  component is told when the plan has changed, and the tab re-fetches once.
- **[A reader who bookmarked `/daily/custom` sees a redirect]** — one hop,
  then the tab. → The redirect lands on the tab with the plan, so the reader
  arrives where they meant to.
- **[The plan's payload is large]** — several hundred days with their stanzas
  and addresses. → It is the same payload the standalone page sent, and it is
  fetched only for a reader who opens the tab.

## Migration Plan

1. The new endpoint and the shared assembly land with the feature; there is no
   schema change and nothing to migrate.
2. `/daily/custom` becomes a redirect, so the old address leads to the tab.
3. Rollback is a revert of the deploy.

## Open Questions

None.
