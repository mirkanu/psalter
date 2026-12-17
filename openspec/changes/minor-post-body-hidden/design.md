# Design

## The rule

A Minor post's body is not rendered until the visitor asks for it. The
post still shows its title, its date, its mark and a **Show more** button.

The rule is one line, and it is deliberately the same for every Minor
post — including one whose description is a single paragraph. The old
rule made an exception for those ("nothing to fold, so show it"), and the
exception is what made the behaviour hard to describe: a visitor could
not tell from the post whether the body was hidden or simply short. One
rule, applied to every Minor post, is easier to reason about and easier
to use.

## What this removes

The teaser was the first paragraph, clamped by CSS. Two things go with
it:

- **`firstBodyParagraph`** and **`isSingleParagraphBody`** in
  `src/lib/changelog-body.ts` existed only to find and judge the teaser.
  Neither has another caller, so both go. The file keeps
  `markdownToPlainText`, which the subscriber email uses.

## What this does not change

- **A Major post** is untouched: the description is always in full.
- **The body is still Markdown** when it is shown, with the same
  typography.
- **The mark, the date and the edit form** are untouched.
- **The subscriber email** is untouched: it sends the whole body,
  whichever mark the post has. The mark is about how a post is *read on
  the site*, not about what the church is told.

## The rendering

The folded view renders the **Show more** button and nothing else — no
body element at all, not an empty one. That is what "none of it is shown"
means in the markup, and it is what a reader of the page source sees.
