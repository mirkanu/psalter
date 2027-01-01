# Proposal

## Why

The reader's own plan works — a reader can build a plan, tick it off, and keep
their place — but the operator's hands-on test on the preview found that the
page does not yet read as a plan a reader *uses*: it opens on a duplicated
365-day list instead of offering a choice, it renders all 365 days at once
(thirty-four screens of scroll on a phone), the stanza count is typed into a
24-pixel number box, and a day that is ticked does not take the reader to the
psalm they have just sung. The daily plan's own page offers the custom
version as a bare footnote link, and the home page does not mention it at all.

## What Changes

- **The home page's Daily card** gains a second pill beside "Today's Psalm" —
  a way to the custom version — shown to every visitor, signed in or not.
- **`/daily` becomes a two-tab page.** The two ways of reading the Psalter (the
  standard 365-day calendar, and the reader's own version) are offered as tabs
  in the house tab-strip style, and the tab the reader last selected is
  remembered in their browser. The calendar itself is unchanged.
- **`/daily/custom` gains a breadcrumb trail** (Home / Daily Plan / Custom
  Version), and `/daily` gains one of its own (Home / Daily Plan).
- **The plan page opens in Build mode.** A reader who has not built a plan is
  offered the choice — the standard 365 days, or a custom split — and the day
  list does not appear until they have confirmed what they want. Once the plan
  is built, the options are hidden behind an "Edit plan" control.
- **The stanza count is set with a stepper**, not typed, and the choice is
  named "Custom split" rather than describing the current setting.
- **A new option, "Limit to single psalm per day", on by default.** A day of
  the custom split then never holds stanzas of two psalms, so some days hold
  fewer stanzas than the count chosen.
- **The list is shortened.** Ten days at a time, behind "Load more"; the last
  three sung days are shown at the top, with the earlier ones behind "Show
  previous".
- **Ticking a day takes the reader to the psalm.** The day is marked done and,
  half a second later, the psalm it holds opens in the singing view. The day
  no longer carries a hyperlink.
- **Progress can be reset**, with a confirmation, without losing the plan.

## Capabilities

### New Capabilities

None. Every change here is to behaviour that already exists.

### Modified Capabilities

- `daily/custom-plan`: the builder's modes, the plan options, the list, the
  day interaction and the reset.
- `navigation/daily-plan`: the daily plan's page becomes a two-tab page that
  offers both ways of reading the Psalter; the home page offers the custom
  version.
- `layout/page-tabs`: the daily page's tab strip joins the house tab strips,
  and a tab's selection is remembered and linkable.

## Impact

- `src/app/page.tsx`, `src/components/TodayPsalmBadge.tsx` — the home page's
  Daily card.
- `src/app/daily/page.tsx` — the daily plan's page becomes tabbed.
- `src/app/daily/custom/page.tsx`, `src/components/custom-plan/CustomPlanView.tsx`
  — the plan page and its client island.
- `src/lib/custom-plan.ts` — the cut gains the single-psalm rule.
- `src/app/api/custom-plan/route.ts`, `src/db/queries/custom-plan.ts` — the
  plan's settings gain a "built" flag and the single-psalm flag; the endpoint
  gains a reset.
- `src/db/schema.ts`, `src/lib/custom-plan-schema.ts` — `custom_plans` gains
  two columns. The tables are created on demand, so the DDL needs
  `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` as well as `CREATE TABLE IF NOT
  EXISTS`.
- No dependency, no breaking change to the standard 365-day plan.
