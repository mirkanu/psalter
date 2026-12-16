# Proposal

## Why

Thirty-three of the site's tunes have no recording at all. For those the
site offers nothing: no player, and — since the failsafe — a plain notice
that there is no recording. The visitor is told the truth, but the truth is
that nobody has ever looked for a recording of those tunes.

Nobody can look for one on the congregation's behalf, because the
congregation has no SoundCloud account: every recording the site offers is
somebody else's upload. But SoundCloud's own search reaches every track on
the service, and searching it for these tunes finds a recording for seven of
them.

## What Changes

- **The site records what was found.** For each tune that gains a
  recording, the repository holds the tune, the recording's address and the
  reason that recording is the tune — a diff a reviewer can read, not a row
  edit in a database with no source.
- **The same repair script writes it.** The script that puts the database's
  recording links back in order also gives a tune with no recording the
  recording that was found for it. It still reports before it writes, and it
  is still idempotent.
- **Nothing else changes.** The site already plays whatever address the
  database holds; the failsafe already watches the ones that die.

Seven tunes gain a recording: Ebenezer, Gabe, Norwich, Penitence, Rockingham,
St. James and Stuttgart. The other twenty-six have none anywhere on
SoundCloud — the search is recorded, so that a tune can be looked for again
when SoundCloud has changed.

## Capabilities

### Modified Capabilities

- `catalog/recording-data`: the database holds the recording found for a
  tune that had none, and the record of it lives in the repository.

## Impact

- **`src/lib/recording-health.ts`** — the record of the recordings found by
  searching.
- **`scripts/repair-tune-recordings.ts`** — applies that record to the rows
  that hold no recording.
- **`scripts/check-tune-recordings.ts`** — audits the new addresses like the
  rest.
