# Proposal

## Why

Two things about a changelog post are missing.

**The body is plain text.** The admin writes `**fixed** the search` and the
visitor sees the asterisks. The site renders the body as escaped text with
its line breaks preserved — deliberately, so that nothing pasted into the
box can become markup — which is right, but it means a post cannot say
anything with emphasis, a link or a list.

**Every post is shown in full.** A feed of updates reads better when the
small ones are folded away, and when the big ones are not.

## What Changes

- **A post's body is written in Markdown** — bold, italic, links, lists,
  headings, quotes, tables — and rendered as such.
- **Nothing written can become markup it was not.** Raw HTML in a body is
  shown as text. The renderer builds React elements; it never hands a string
  to the browser as HTML.
- **The line breaks stay.** A single newline is still a line break, so a body
  written as plain lines reads exactly as it did before, and the post that
  already exists is unchanged.
- **A post is marked Major or Minor.** A Major post's description is always
  shown in full. A Minor post's description is folded away behind a "Show
  more" — its first paragraph is shown as a teaser, and the rest is there
  for the visitor who asks for it.
- **Major is the default**, so a post written without choosing is shown in
  full.

The category lives in a new column. The deploy path does not push the
schema, so the column is added on demand, idempotently, exactly as the
failsafe's `recording_health` table is.

## Capabilities

### New Capabilities

- `changelog/markdown`: how a post's body is written and rendered.
- `changelog/post-categories`: Major and Minor, and what each shows.

## Impact

- **`src/components/changelog/ChangelogMarkdown.tsx`** — new: the renderer.
- **`src/lib/changelog-body.ts`** — new: the body helpers (the first
  paragraph, for the teaser).
- **`src/lib/changelog-schema.ts`** — new: the category column, added on
  demand.
- **`src/db/schema.ts`** — the category column.
- **`src/app/api/changelog/route.ts`**, **`src/app/api/changelog/[id]/route.ts`** —
  accept the category; refuse one that is not Major or Minor.
- **`src/components/ChangelogComposer.tsx`**, **`src/components/ChangelogPostCard.tsx`** —
  the Markdown hint, the category choice, and the folded description.
