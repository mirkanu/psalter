# Tasks

The first half implements **#138** (capture "this tune does not fit this psalm"
feedback); the second half implements **#96** (surface tune usage, so unused tunes are
visible). The design is in `design.md`; the behaviour is in `specs/`.

## 1. The store for the reports (#138)

- [x] 1.1 Add the `tune_fit_feedback` table to `src/db/schema.ts` — the psalm, the psalm version (nullable), the tune, the note (nullable), the source, the timestamp — and create it on demand in a new `src/lib/tune-fit-feedback-schema.ts`, following `src/lib/recording-health-schema.ts`; verify by running the DDL against the development database and confirming the table exists and that the module never throws.
- [x] 1.2 Add a query module that reads the reports grouped by psalm-and-tune pair, with the number of reports per pair and the notes, ordered so the pair reported most comes first; verify with unit tests covering: no reports, one report, two reports about the same pair, and two pairs with different counts.

## 2. The endpoint (#138)

- [x] 2.1 Add `POST /api/tune-fit-feedback`: unauthenticated, rate-limited with `src/lib/rate-limit.ts`, validating that the psalm and the tune are ones the site holds and that the psalm version, when given, belongs to that psalm; verify with `src/app/api/tune-fit-feedback/route.test.ts` covering a valid report, a report naming an unknown psalm, a report naming an unknown tune, a report naming a version that does not belong to the psalm, and a rate-limited request.
- [x] 2.2 Record the report and email the operator, through the site's shared mail primitive (`src/lib/email.ts`), naming the psalm, the tune and the note; verify with a unit test on the mail body that it names the psalm and the tune, and that the message goes to exactly one address — the feedback address (`PSALTER_FEEDBACK_TO_ADDRESS`, `manuelkuhs@gmail.com` by default) — and to no other recipient.

## 3. The capture surfaces (#138)

- [x] 3.1 Add the report control to the psalm page, beside the recommended tune — a small link that opens a short form with an optional note, and says plainly that the report will be passed on; verify with a component test that the control is present on a psalm page and that submitting it posts the psalm, the version and the tune.
- [x] 3.2 Add the report control to the precenting set's item row, beside the verse range the row already edits inline; verify with a component test that the control appears on an item row and that the report it makes names the psalm and the tune of that item.
- [x] 3.3 Make the control work on a phone: the form, its note field and its submit control are reachable at 390 px wide, and the keyboard does not cover the submit control; verify with a browser check at 390 / 768 / 1440 and screenshots.

## 4. Reviewing the reports (#138)

- [x] 4.1 Add an admin-only page under `src/app/admin-only/` listing each psalm-and-tune pair once, with its count, its notes and its newest report first within the pair, ordered so the pair reported most is first; verify with a component test that a pair with two reports is listed once with a count of two, and that a visitor without the administrator role is redirected to `/login` as the existing feedback page does.
- [x] 4.2 Link the new page from the admin area's index, beside the existing feedback page; verify by opening the index and following the link.

## 5. The usage figures (#96)

> **Withdrawn on the operator's word (2026-12-21).** 5.2, 5.3 and 5.4 were built,
> verified and deployed to the preview, and the operator then asked for the figures to be
> removed from the public pages — "Used in 25 recorded services" on the tune page and the
> Usage column in the tune list. They say little to a visitor and clutter the page, so the
> public half of this work is withdrawn; the query (5.1) stays, because the report of the
> tunes nothing references reads it, and 5.1's figures are still true.

- [x] 5.1 Add `src/db/queries/tune-usage.ts`: for each tune, the number of recorded services that sang it, the number of precenting sets that chose it, and whether anything references it at all — recommended link, backup link, historical link or a service; verify with unit tests over a small fixture: a tune sung in two services and chosen in one set, a tune recommended for a psalm, a tune with only a historical link, and a tune with nothing.
- [x] 5.2 Show the figures on the tune page, beside the psalms it recommends — the number of services that sang it and the number of sets that chose it, and a plain statement that nothing has sung it when that is the case; verify with a component test for all three cases. **Withdrawn 2026-12-21** — the figures were built and verified, then removed at the operator's word.
- [x] 5.3 Show the same usage signal in the tune list, so that the list and the tune page agree; verify with the existing `TuneTable` test extended for the signal, and with `npm test` passing. **Withdrawn 2026-12-21** — the column was built and verified, then removed at the operator's word, with the page's line (5.2), so the two surfaces still agree.
- [x] 5.4 Keep the usage figures inside the pages' existing cached reads, so that the pages stay prerendered and no request-time database query is added; verify with `grep` that the new query is called from the build-time path only, and with the type check (`node scripts/repro-typecheck.mjs`). **Withdrawn 2026-12-21** with 5.2 and 5.3; the query itself is still read only at build time, by the admin report.

## 6. The report of unreferenced tunes (#96)

- [x] 6.1 Add an admin-only page listing the tunes that nothing references — no psalm link, no historical link and no service — with the counts that say so; verify with a component test that a tune recommended for a psalm is not listed, a tune with only a historical link is not listed, and a tune with nothing is listed.
- [x] 6.2 Check the page against the development database and record the number it reports beside the 69 tunes this plan was written against; verify that the figure is 69, or that the difference is explained in the issue comment.
- [x] 6.3 Make the page read-only: it SHALL offer no way to delete, retire or hide a tune; verify by reading the page and confirming there is no mutating control, and by `grep` confirming that no delete or update call is made from it.

## 7. Verification and the gate (#138, #96)

- [x] 7.1 Run the full test suite (`npm test`) and the in-process type check (`node scripts/repro-typecheck.mjs`); verify both report no new failure against `master` — the 24 DB- and request-scope-dependent failures `master` reports are the known baseline.
- [x] 7.2 Deploy the preview (`psalter-preview deploy`) and check in a browser that a report made on a psalm page arrives in the admin area with its count, that the operator's email arrives naming the psalm and the tune, and that the usage figures appear on a tune page and in the tune list; verify by making a report on the preview and reading it back.
- [x] 7.3 Check the new surfaces at 390 / 768 / 1440 and on a phone on the preview — the report control is reached from a psalm page on a phone — and confirm nothing on the psalm page or the tune page has moved; verify with screenshots before and after.
- [x] 7.4 Record the outcome on issues #138 and #96 — what changed, what was measured, what was verified, and what was deliberately left out (the `referencedBy` column and the reasons in design.md D1; retiring or deleting a tune; re-sorting the precenting picker by usage; the revision-tracked repository under #11) — and close each issue when its half of the work lands.
