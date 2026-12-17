# Tasks

## 1. The date, in one place

- [x] 1.1 Add `src/lib/changelog-date.ts`: parse a 'YYYY-MM-DD' into the
      day at midnight UTC (refusing anything that is not a real day), the
      value for a date input, and the format the site shows (in UTC).
- [x] 1.2 Test it (`src/lib/changelog-date.test.ts`).

## 2. The routes

- [x] 2.1 `POST /api/changelog` accepts an optional date; a date that is
      not a day is refused with 400 and nothing is written.
- [x] 2.2 `PATCH /api/changelog/[id]` accepts an optional date; an edit
      without one keeps the post's date.
- [x] 2.3 `updateChangelogPost` can set the date.

## 3. The forms

- [x] 3.1 `ChangelogComposer`: a date field, starting at today.
- [x] 3.2 `ChangelogPostCard`'s edit form: a date field, holding the post's
      date; saving sends it.
- [x] 3.3 The date shown on a post is formatted in UTC, so it reads the same
      everywhere.

## 4. Test it

- [x] 4.1 The composer sends the date it was given.
- [x] 4.2 The edit form sends the post's date.
- [x] 4.3 `npx tsc --noEmit` — unchanged from `master`.
- [x] 4.4 `npx vitest run` — the failure set unchanged from `master`'s.

## 5. Verify in a browser

- [x] 5.1 On the preview: write a post dated in the past, and see it dated
      that day and in the right place in the list.
- [x] 5.2 Edit a post's date and see it move.

## 6. Land it

- [x] 6.1 Commit on a branch, open a PR, merge it.
      (`feature/changelog-post-date` → PR #213, merged.)
- [x] 6.2 Deploy to the preview and hand it to the operator for sign-off.
      (Deployed and verified; the operator's sign-off is still to come.)
- [x] 6.3 Comment the outcome on issue #212, and close it.
