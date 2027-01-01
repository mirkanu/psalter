# Proposal

## Why

The daily plan divides the Psalter into 365 days — one reading a day, each with
a psalm and a range of verses. It is a fixed calendar, and it is not a plan
anyone can keep: a precentor who misses a Sunday, who is ill for a fortnight, or
who simply cannot get through a whole psalm in one sitting falls behind, and
then stops. The Psalter is not missed; the *calendar* is.

Two groups are affected. Someone who can only manage a few stanzas at a time
wants the same Psalter cut smaller, so that it takes longer than a year and
nothing is skipped. Someone keeping the year plan wants to know where they
are, and to tick days off rather than keep the state in their head.

So the plan becomes the reader's own: two ways to cut the same Psalter, and a
tick-off that the site remembers against the account.

## What Changes

- **`/daily/custom`** — a new page, requiring a signed-in precentor account,
  offering **Build Custom Version**: the plan, cut one of two ways.
  - **365 days** — the standard year plan, each day tickable.
  - **At most x stanzas per day** — the same Psalter, re-cut so that no day
    asks for more than `x` stanzas. The plan is therefore longer than 365 days
    (at `x = 4` it is roughly 500 days), and the material is the same, in the
    same order.
- **A tick-off**, on either plan: one box per day, stored against the signed-in
  account, so the progress survives a reload, a new device, and a change of `x`.
  The page shows how far through the plan the reader is, and what is next.
- **A link from `/daily`** — "Build Custom Version (requires login)" — to the
  new page. The standard calendar is unchanged.
- Ticks are recorded per stanza rather than per day, so re-cutting the plan at
  a different `x` keeps the progress the reader has already made, and a day
  that is partly done is shown as such.

No change to the daily plan's own content, its calendar, or its links.

## Capabilities

### New Capabilities

- `daily/custom-plan`: the reader's own plan — the two ways of cutting the
  Psalter, what a day of the plan contains, the tick-off, where progress is
  kept, and what the plan shows about it.

### Modified Capabilities

- `navigation/daily-plan`: the daily plan's page offers the custom-plan builder.

## Impact

- **New**: `src/app/daily/custom/` (the page), `src/app/api/custom-plan/`
  (the plan's settings and its progress), `src/lib/custom-plan.ts` (the
  cutting, as a pure module), `src/db/queries/custom-plan.ts` (the plan's
  material), `src/lib/custom-plan-schema.ts` (the two new tables, created on
  demand because the deploy path does not push the schema).
- **Changed**: `src/app/daily/page.tsx` (the link), `src/db/schema.ts` (the two
  new tables), `src/components/` (the plan and the tick-off).
- **Schema**: two new tables — the reader's plan settings, and their progress.
  Both are created on demand, like `recording_health` and `tune_fit_feedback`.
- **No change** to `daily_readings`, to the psalm pages, or to the notation.
- **Requires an account**: the page is behind the existing precentor sign-in;
  there is no self-registration, so the congregation's precentors are the only
  readers who can build a plan.
