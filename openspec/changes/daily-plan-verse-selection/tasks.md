# Tasks

Covers tracker issue **#303** — *The daily plan should open the psalm on that
day's verses*.

## 1. The day's address

- [x] 1.1 (#303) Add `dailyVerseRange` and `dailyPsalmHref` to `src/lib/daily.ts`: the day's range as the address carries it, and the psalm's address with it. Verify with unit tests: both ends present, one end missing, the end before the start.
- [x] 1.2 (#303) Use it in the calendar cell (`src/components/DailyCalendarClient.tsx`), the day's own page (`src/app/daily/[day]/page.tsx`) and the homepage's badge (`src/components/TodayPsalmBadge.tsx`). Verify that all three carry the same address.

## 2. The psalm page

- [x] 2.1 (#303) Read the range from the psalm page's address in `SingingView`, and resolve it to the selection through `resolveSelection`, as the precenting set's range is resolved. Verify with a component test that a psalm page with `?verses=1-3` shows only those stanzas.
- [x] 2.2 (#303) Make the visitor's choice outrank the day's range, and drop the range from the address when the visitor confirms a selection. Verify with a component test that confirming replaces the range.
- [x] 2.3 (#303) Name the verses in force in the top bar, and keep a range that resolves to nothing visible. Verify with a component test that the label reads the verses.

## 3. Verification

- [ ] 3.1 (#303) Check the type check and the full test suite against the `master` baseline: no new failures.
- [ ] 3.2 (#303) Open a day's psalm on the preview and confirm that it shows that day's verses, and that the selector reopened from the top bar shows them as the current selection.
