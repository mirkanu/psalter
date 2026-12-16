# Design — catalog-recording-failsafe

## Context

Every recording the site plays is somebody else's upload — the congregation
has no SoundCloud account of its own. Nineteen links have already died,
and the site's answer has been a manual audit (`npm run check:recordings`),
a record in the repository, and a data repair.

This change makes the site notice by itself, when a visitor renders the
recording.

Two facts shape the design:

1. **The recording service cannot be asked from the page.** The widget is
   an iframe on `w.soundcloud.com`; when the track is gone it says "You
   have not provided a valid SoundCloud URL" *inside* that frame, and a
   cross-origin frame cannot be read. So the failure has to be detected
   outside the iframe — by asking the site's own server.
2. **Nothing the congregation owns can be restored.** A dead link is a dead
   link; the site can hide it and say so, and tell the congregation, but
   only the congregation can decide what happens next (issue #201).

## Goals / Non-Goals

**Goals:**

- The visitor never sees a broken player.
- The congregation hears about a broken recording once, and knows which
  recording and which page.

**Non-Goals:**

- Restoring, re-recording or backing up the recordings. They are other
  people's.
- Checking every recording on a schedule. The trigger is a visitor.
- Telling the congregation about a recording that has already been
  reported, ever again.

## Decisions

### The check is the site's own server, not the page

The browser asks `/api/recordings/health` for the recording it is about to
show. The server answers from the `recording_health` table, and only goes
out to SoundCloud's oEmbed endpoint when its record is older than
**12 hours**. A broken recording is therefore noticed the first time
somebody renders it, and the answer costs nothing on every render after
that.

### Only recordings the site offers are checked

The route looks the address up in the `tunes` table and in the repository's
record before it checks anything. An address the site does not offer is
refused with a 404 and never contacted — which keeps the endpoint from
being a way to make the site fetch arbitrary things, and keeps the
congregation from being emailed about recordings that are not theirs.

### The player waits for the answer, but not for long

The embed asks the server before the player is visible, so a broken
recording never flashes an error message on the way to being replaced.
The wait is bounded: **two and a half seconds**, after which the player is
shown anyway. A site that cannot answer must not stop a visitor hearing
the tune — and the check is a same-origin request to a server that usually
answers from its own records in a few milliseconds.

A player that starts by itself is not mounted until the answer is in: an
invisible player making noise is worse than no player. A player that waits
for a tap is mounted but not visible, so the page's layout does not move
when the answer arrives.

### The record of what has been reported lives in the database

The `recording_health` table holds the canonical address, the tune's name,
whether the recording plays, when it was last checked, the title it
resolved to, and **when the congregation was told**. The last column is
what makes "once" exact: a restart, a deploy, or a hundred later visits do
not produce a hundred emails.

The claim to notify is taken from the row itself — a conditional update
that only succeeds when the row has never been notified — so two visitors
arriving at the same moment produce one email, not two. If the mail
outage stops the email going out, the claim is released and a later visit
tries again: a broken recording that nobody heard about is worse than a
duplicate email.

The table is created on demand, in an idempotent statement, because the
deploy path does not push the schema.

### The email is the same shape as the feedback notification

`src/lib/recording-alert-email.ts` follows `src/lib/feedback-email.ts`: a
pure builder (so the subject and body cannot be broken by the values in
them), the shared `sendEmail` primitive (which never throws), and the same
owner address, overridable by `PSALTER_RECORDING_ALERT_TO`.

### One embed component, used everywhere

The player is rendered in three places: the sing view's bar (which the
tune page reuses), the tune list's row, and the legacy view's frame.
`RecordingEmbed` is the one place that knows a recording can fail, so the
behaviour cannot differ between them. Each caller keeps its own height,
title and classes.

`TuneAudioPlayer` and `YouTubeEmbed` are dead code — no page renders them
— and are left alone.

### The check is answered from the site's own record

The server answers from `recording_health` when the record is younger than
**12 hours**, and only goes out to SoundCloud when it is missing or stale.
The first visitor to a recording pays the check; after that the answer is
a table read.

## Risks / Trade-offs

- **[The check is slow]** → The answer is usually a table read; a cold
  check is one request to SoundCloud, and the client gives up after four
  seconds and shows the player anyway.
- **[A false "dead"]** → The probe is SoundCloud's own oEmbed endpoint —
  the same one the audit script uses. A transient network failure would
  have to coincide with a visitor's render; the answer is written down, so
  the next check (12 hours later) corrects it, and the congregation is
  emailed at most once per recording either way.
- **[The site stops showing a recording that has come back]** → A link that
  is re-uploaded is checked again after 12 hours and comes back. The
  repository's record is what restores it deliberately.
