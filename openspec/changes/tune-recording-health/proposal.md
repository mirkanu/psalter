# Proposal

## Why

Pressing play on Psalm 1 or Psalm 4 gives the visitor this, where the tune
should be:

> You have not provided a valid SoundCloud URL. Learn more about using
> SoundCloud players.

The recording is gone. SoundCloud answers **404** for 19 of the 140 recording
URLs the site holds — the tracks were deleted or made private, and nothing in
the site noticed, because the URL is only ever embedded, never checked. Two
more URLs resolve, but to somebody else's recording of a different piece.

The consequence for the congregation is a player that opens and then says
nothing useful, on 21 of the 172 tunes — including the primary tunes of
Psalm 1 (St. Peter) and Psalm 4 (Wallace), which are among the most-used
psalms in the service.

The recordings themselves are not lost. The congregation's own SoundCloud
account (`ThePsalmsSung.org`) still holds **561** recordings, and for 11 of
the dead URLs there is a live recording **of the same tune** — the deleted
track was usually a different versification of the same psalm, or a different
psalm set to the same tune. For the other 7 there is no recording of that
tune at all.

## What Changes

- **A dead recording is replaced with a live one** where the congregation's
  catalogue has a recording of the same tune. The replacement is recorded in
  the repository, keyed by the dead URL, so it is reviewable and reversible.
- **A dead recording with no replacement is not offered.** The site never
  opens a player that will say the URL is invalid. The site's recording
  player plays SoundCloud recordings, so a tune whose recording cannot play
  is offered no recording; the YouTube recordings the database also holds
  are not offered on any surface today, and that is a separate piece of
  work (issue #192).
- **A recording of the wrong piece is not offered.** Two URLs point at a
  stranger's recording of a different hymn.
- **The recording data is auditable.** A script checks every recording URL
  against SoundCloud and reports the ones that have died, the ones that point
  at the wrong recording, and the entries in the repository that no longer
  match reality.

The database is not changed: the original URL stays in place, so a
re-upload by the congregation restores the original recording by removing one
entry from the repository.

## Capabilities

### New Capabilities

- `catalog/recording-health`: which recording a tune offers, and how a
  recording that cannot play is kept from being offered.

### Modified Capabilities

None.

## Impact

- **`src/lib/recording-health.ts`** — new: the canonical form of a recording
  URL, the reviewed replacements, the recordings that are not usable, and the
  one function that resolves a stored URL into the URL to offer.
- **`src/components/singing/SingingView.tsx`**, **`PlayMiniBar.tsx`**,
  **`TuneAudioPlayer.tsx`**, **`TuneRowInlinePlayer.tsx`**,
  **`NotationRenderer.tsx`**, **`src/app/tunes/[slug]/page.tsx`** — offer the
  resolved recording, not the stored one.
- **`scripts/check-tune-recordings.ts`** — new: the audit.
- **No database change. No new dependency.**
