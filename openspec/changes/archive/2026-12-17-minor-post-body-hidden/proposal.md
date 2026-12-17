# Proposal

## Why

A Minor post shows a teaser: the first paragraph, clamped to two lines,
with a **Show more** button below it.

The operator's instruction (2026-12-17, after seeing it on the preview) is
that a Minor post should show **none** of its body until the visitor
clicks **Show more**.

The teaser was a compromise that did not earn its keep. A teaser is a
partial answer: the visitor sees the opening of a post and cannot tell
whether the rest is worth opening, so the fold helps nobody — it makes
the feed longer, not shorter. And for a post whose first paragraph is a
heading ("## Singing along"), the teaser *is* the heading, which is
exactly the part that says nothing on its own.

A Minor post is a post the church considers small. Hiding it entirely
says so honestly, and the title, the date and a **Show more** button are
all a visitor needs to decide.

## What Changes

- **A Minor post shows no body at all** until the visitor clicks **Show
  more**. The teaser goes.
- **Every Minor post has a Show more button**, including one whose
  description is a single paragraph. There is no longer a case where a
  Minor post's description is shown in full without being asked for; that
  was the exception the old rule made for a one-paragraph body, and it
  goes with the teaser.
- **Opening and closing it work as before**: **Show more** opens the
  whole description, **Show less** folds it away again.
- A **Major** post is unchanged: its description is always shown in full.

## Impact

- **`src/components/ChangelogPostCard.tsx`** — the folded view shows the
  button and nothing else.
- **`src/lib/changelog-body.ts`** — the two helpers that only existed to
  find and judge a teaser (`firstBodyParagraph`,
  `isSingleParagraphBody`) are no longer used, and go. The file keeps the
  Markdown-to-plain-text reduction, which the subscriber email uses.
- **`src/lib/changelog-body.test.ts`** — the tests for those helpers go
  with them.
