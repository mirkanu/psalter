# Design

## Markdown, and why not a rich-text editor

A rich-text editor (TipTap, Lexical) is a WYSIWYG box: the admin clicks
bold, and the box stores HTML. That is a lot of machinery for one field,
and it stores the *result* of an editing session rather than the text.

Markdown is a few characters of punctuation in the text itself, and it is
what the admin is typing anyway. The body stays a string in the same
column; there is no schema change for it.

## The renderer

`react-markdown`, with two remark plugins:

- **`remark-gfm`** — tables, strikethrough, task lists, autolinks.
- **a line-break rule of our own** (`src/lib/remark-breaks-outside-lists.ts`)
  — a single newline is a line break inside an ordinary paragraph, and a
  separator between list items. This is the detail that makes the change
  invisible to the existing post: the body is currently rendered with
  `whitespace-pre-wrap`, so a body written as plain lines shows those lines,
  and without the rule Markdown would join them.

  The usual plugin (`remark-breaks`) cannot do both: it turns the newline
  *between* two list items into a break, so "- one\n- two" becomes a single
  item with a line break in it. Ours leaves a list alone.

`react-markdown` is chosen over `marked` + `dangerouslySetInnerHTML` for
one reason: it builds React elements. It never hands a string to the
browser as HTML, and it **escapes raw HTML** unless a plugin explicitly
allows it — so a body containing `<script>` shows the script as text
without a sanitiser having to be trusted. The admin's content cannot become
markup it was not.

Links open in a new tab, with `rel="noreferrer noopener"`.

## The category

A new column on `changelog_posts`:

```
category text NOT NULL DEFAULT 'major'
```

with the values `major` and `minor`. Major is the default because it is the
safe one: a folded description might hide something, while a long one is
merely long. So a post written without choosing is shown in full — and the
one post that already exists keeps the full description it has now.

**The deploy path does not push the schema**, so the column is added on
demand by an idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, run
once per server process — the same pattern as the failsafe's
`recording_health` table (`src/lib/recording-schema.ts` beside
`src/lib/recording-health-schema.ts`). A migration file is written too, so
that the column is in the record for anyone who runs migrations rather
than letting the application add it.

The schema file and the statement must agree: drizzle's schema is what the
query builder uses, and the statement is what puts the column in the
database.

## What a Minor post shows

The description is folded away, not hidden: the first paragraph is shown as
a teaser, clamped to two lines by CSS, with a **Show more** button that
opens the whole description, and a **Show less** that folds it away again.

The teaser is the first paragraph **rendered as Markdown**, not as plain
text — so a Minor post's teaser can still be bold, and cannot show the
asterisks. The clamp is CSS (`line-clamp-2`) rather than a cut in the
text, so the Markdown is never truncated mid-syntax.

Where a Minor post's description is a single paragraph, there is nothing to
fold: it is shown in full and no button is offered.

## What does not change

- The **title** stays plain text. It is shown in the homepage banner, in a
  single line, truncated — a Markdown title would be a mess there.
- The **broadcast** to subscribers still says what changed. The email
  cannot render Markdown, so the body is reduced to plain text first
  (`markdownToPlainText`): the emphasis markers go, a link becomes
  "text (address)", and the words are untouched. Without that, subscribers
  would receive asterisks.
- The **homepage banner** shows the latest post's title, as before. Which
  post is latest now follows the category's date, unchanged.
