# Proposal

## Why

A changelog post is dated, and the date is the one thing about a post the
admin cannot change. Writing a post about a deploy that happened last
Tuesday, the post says today. Correcting a typo is fine; moving the post's
date back to the day the change actually happened is not possible at all.

## What Changes

- **A post's date can be set when it is written, and changed afterwards.**
  The composer offers a date; the edit form offers the same field, holding
  the post's current date.
- **The date is a calendar day, and it reads the same everywhere.** It is
  stored as that day at midnight UTC and shown in UTC, so a post dated the
  16th says the 16th for every visitor, whatever their timezone.
- **The date is optional.** A post written without one is dated today, as it
  is now. An edit that leaves the field alone keeps the date the post has.
- **Editing a date moves the post.** The list is in date order, so a post
  dated earlier sits with the posts of that day.

Nothing else changes: the post's date is the column the site already
publishes as the post's date, so no schema change is needed — which matters,
because the deploy path does not push the schema.

## Capabilities

### New Capabilities

- `changelog/post-date`: what date a changelog post carries, and who sets it.

## Impact

- **`src/lib/changelog-date.ts`** — new: parsing and formatting a post's
  date, in one place.
- **`src/app/api/changelog/route.ts`** — accepts a date when a post is
  written.
- **`src/app/api/changelog/[id]/route.ts`** — accepts a date when a post is
  edited.
- **`src/db/queries/changelog.ts`** — the edit can set the date.
- **`src/components/ChangelogComposer.tsx`**, **`src/components/ChangelogPostCard.tsx`** —
  the date field.
