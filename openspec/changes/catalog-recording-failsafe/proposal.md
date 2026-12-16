# Proposal

## Why

Every recording the site plays is somebody else's upload — the congregation
has no SoundCloud account of its own (issue #201). Nineteen of those links
have already died, and when one does the visitor is met with the SoundCloud
widget's own message:

> You have not provided a valid SoundCloud URL.

The repairs so far have been manual: an audit script, a record in the
repository, a data repair. That works when somebody remembers to run it.
This change makes the site notice by itself.

**A failsafe, in two parts:**

1. **The site disables the embed itself.** When a recording cannot play,
   the player is replaced by a plain line of text, rather than an error
   message from a third party.
2. **The congregation is told, once.** An email the first time a recording
   is found to be broken — not on every visit afterwards.

The trigger is the thing the operator asked for: **somebody rendering the
recording on the site**. A visitor opens a psalm whose recording has died;
the site checks, disables the player, and writes to the congregation.

## What Changes

- **The site checks a recording when it renders it.** The check is a single
  request to the site's own server, which answers from a record of what it
  already knows and only goes out to SoundCloud when that record is stale.
- **A recording that cannot play is not shown.** The player is replaced
  with a calm notice in its place; the page is otherwise unchanged.
- **The congregation is emailed once per broken recording.** The record of
  that is kept in the database, so it survives a restart and a deploy, and
  it is not sent again for a recording that has already been reported.
- **The recording's health is a record the site keeps.** Every recording it
  has looked at, when it last looked, and whether it was notified.

## Capabilities

### New Capabilities

- `catalog/recording-failsafe`: what happens when a recording cannot play,
  and how the congregation hears about it.

### Modified Capabilities

None.

## Impact

- **New database table** `recording_health` — the record of what has been
  checked, and what has been reported.
- **`src/app/api/recordings/health/route.ts`** — new: the check.
- **`src/lib/recording-check.ts`** — new: the probe.
- **`src/lib/recording-health-service.ts`** — new: the decisions (what to
  check, whether to check again, whether the notification is still owed).
- **`src/lib/recording-alert-email.ts`** — new: the notification.
- **`src/lib/recording-health-schema.ts`** — new: the table, created on
  demand.
- **`src/hooks/useRecordingHealth.ts`**, **`src/components/recording/RecordingEmbed.tsx`** —
  new: the client side, used by every place that embeds a recording.
- **`src/db/schema.ts`** — the new table.
- **`src/components/singing/PlayMiniBar.tsx`**, **`src/components/notation/NotationRenderer.tsx`**,
  **`src/components/tunes/TuneRowInlinePlayer.tsx`** — the three places
  that embed a recording now use the one component.
