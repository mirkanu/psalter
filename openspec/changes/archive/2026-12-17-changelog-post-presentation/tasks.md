# Tasks

## 1. Markdown

- [x] 1.1 Add `src/components/changelog/ChangelogMarkdown.tsx`: render a body
      as Markdown (react-markdown + remark-gfm + a line-break rule of our
      own), raw HTML
      shown as text, links safe.
- [x] 1.2 `ChangelogPostCard` renders the body through it.
- [x] 1.3 `ChangelogComposer` says what the syntax is.
- [x] 1.4 Test it (`src/components/changelog/ChangelogMarkdown.test.tsx`):
      emphasis, a link, a list, raw HTML shown as text, and a plain-text
      body's line breaks preserved.

## 2. The category

- [x] 2.1 `src/db/schema.ts`: `changelogPosts.category`, defaulting to
      `major`.
- [x] 2.2 `src/lib/changelog-schema.ts`: the column added on demand,
      idempotently (the deploy path does not push the schema).
- [x] 2.3 A migration file for the record, and a `.sql` file for operators
      who would rather run it themselves.
- [x] 2.4 The routes accept a category, and refuse anything but Major or
      Minor.
- [x] 2.5 `ChangelogComposer` and `ChangelogPostCard`'s edit form offer the
      choice.
- [x] 2.6 A Minor post's description is folded away behind "Show more",
      with the first paragraph as the teaser; a Major post's is always in
      full.
- [x] 2.7 Test it: the categories the routes accept and refuse, the
      default, and the folding.

## 3. Verify

- [x] 3.1 `npx tsc --noEmit` — unchanged from `master`.
- [x] 3.2 `npx vitest run` — the failure set unchanged from `master`'s.
- [x] 3.3 In a browser (preview, as an admin): write a post in Markdown,
      marked Minor, and see it folded; open it; edit both.

## 4. Land it

- [x] 4.1 Commit on a branch, open a PR, merge it.
      (`feature/changelog-post-presentation` → PR #216, merged.)
- [x] 4.2 Deploy to the preview and hand it to the operator for sign-off.
      (Deployed and verified in a browser; the operator's sign-off is still
      to come.)
- [x] 4.3 Comment the outcome on issue #215, and close it.
