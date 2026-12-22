# Proposal

## Why

The daily reading plan divides the Psalter into 365 days, and each day has its
own psalm and its own verses — day 1 is Psalm 1 verses 1–6, day 3 is Psalm 2
verses 7–12. The plan shows the day and the verses, and links to the psalm.

But the link opens the psalm **whole**. So a visitor who follows the plan to
sing the day's verses finds the whole psalm in front of them, and has to work
out which verses the day covers — which the plan had just told them.

Now that a psalm can be opened with a selection of verses (the verse selector,
2026-12-22), the plan can say what it means: **the link carries the day's
verses, and the psalm opens on them.**

## What Changes

- The daily plan's links carry the day's verses: `/psalms/50?verses=1-8`. The
  calendar on `/daily`, the day's own page `/daily/[day]`, and the homepage's
  "Today's psalm" badge all carry them.
- The psalm page reads a verse range from its address and resolves it to the
  stanzas it covers — the same rule the precenting set's stored range uses, so
  a verse that runs past a stanza boundary selects the whole of that stanza.
  The sing view then shows those verses and nothing else, and the top bar
  names them.
- The visitor's own choice outranks the day's range: a `?stanzas=` in the
  address wins, and choosing in the selector replaces the day's range rather
  than fighting it.
- The verse selector, reopened from the top bar, shows the day's verses as
  the current selection, so the visitor can change them.

No schema change: the daily plan's verse ranges are already in the database.

## Capabilities

### Modified Capabilities

- `psalms/stanza-selection`: a selection may be expressed as a verse range in
  the address, not only as stanza indices.
- `singing/stanza-selector`: the selector shows the selection in force.
- `navigation/daily-plan`: the daily plan's links carry the day's verses.

## Impact

- **Changed**: `src/lib/daily.ts` (the day's range and the psalm's address),
  `src/components/singing/SingingView.tsx` (the range in the address, and the
  label that names it), `src/app/daily/page.tsx` and
  `src/components/DailyCalendarClient.tsx` (the calendar's links),
  `src/app/daily/[day]/page.tsx` (the day's link),
  `src/components/TodayPsalmBadge.tsx` (the badge's link).
- **No schema change**, **no data change**, **no route change**.
- The selection itself is unchanged: a set of 1-based stanza indices, derived
  from the range and never stored.
