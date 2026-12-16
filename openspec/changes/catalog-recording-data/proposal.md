# Proposal

## Why

The recording-health change (PR #191) fixed the *site*: a stored recording
link that cannot play is not offered, and eleven dead links were replaced
with the congregation's live recording of the same tune. It deliberately did
not touch the database, so that the change needed no production data run
and could be undone by deleting one entry.

That leaves the database itself wrong: **`tunes.soundcloud_url` still holds
21 links that cannot play.** Every other consumer of that column — the CSV
export, the dev comparison page, a future query, an admin's own screen —
sees a dead link, and the site's data is a record of what the congregation
uploaded rather than of what can be played.

And the search behind the change was narrower than it should have been: it
looked for replacements in the congregation's own SoundCloud account only,
while the site's recordings live across **13 accounts**. Searching all of
them (1,662 tracks) found **four more** recordings of the tunes that had
been given up on — including two of the same psalm as the deleted track.

## What Changes

- **The database is repaired.** Fifteen tunes get the live recording of the
  same tune; five are cleared, because there is no recording of that tune
  anywhere and the two that pointed at another piece are cleared for the
  same reason. The repair is a script (`scripts/repair-tune-recordings.ts`)
  that reports by default, writes with `--apply`, and is idempotent.
- **The record in the repository stays** — it is what the repair script
  reads, what the audit compares against, and the safety net that stops a
  dead link being offered if one is ever put back.
- **Four more recordings are found** by searching every account the site
  draws on: St. Peter, London New, Soldau and Tallis each have a live
  recording of the same tune on another account.

## Capabilities

### New Capabilities

- `catalog/recording-data`: what the database holds for a tune's recording,
  and how it is kept in order.

### Modified Capabilities

None.

## Impact

- **`scripts/repair-tune-recordings.ts`** — new: the repair.
- **`src/lib/recording-health.ts`** — four more replacements, and four
  entries removed from the "not offered" list.
- **The database** — 21 rows of `tunes.soundcloud_url`. The same script runs
  against production's database as part of the deploy.
- **No new dependency.**
