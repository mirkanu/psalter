# Tasks

## 1. The folded view

- [x] 1.1 `ChangelogPostCard`: a folded Minor post shows the **Show more**
      button and nothing else — no teaser, no body element.
- [x] 1.2 Every Minor post has the button, including one whose
      description is a single paragraph.
- [x] 1.3 **Show more** opens the whole description; **Show less** folds it
      away again. A Major post is unchanged.

## 2. What goes with it

- [x] 2.1 `src/lib/changelog-body.ts`: remove `firstBodyParagraph` and
      `isSingleParagraphBody`, which only existed for the teaser.
- [x] 2.2 `src/lib/changelog-body.test.ts`: remove their tests.

## 3. Verify

- [x] 3.1 `npx tsc --noEmit` — no errors outside `*.test.*`/`*.spec.*`.
- [x] 3.2 `npx vitest run` — the failure set unchanged.
- [x] 3.3 In a browser (preview, as an admin): a Minor post shows no body
      until **Show more** is clicked.

## 4. Land it

- [x] 4.1 Commit on a branch, open a PR, merge it.
      (`fix/minor-post-body-hidden` → PR #221, merged.)
- [x] 4.2 Deploy to the preview and hand it to the operator for sign-off.
      (Deployed and verified in a browser; the operator's sign-off is still
      to come.)
- [x] 4.3 Comment the outcome on issue #220, and close it.
