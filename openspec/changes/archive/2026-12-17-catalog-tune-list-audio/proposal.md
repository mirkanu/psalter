# Proposal

## Why

The tunes list offers a tune's digital (ABC) audio whenever the tune has
digital notation. The rest of the site does not: the digital source exists
only where the tune's notation has been **explicitly approved** — a melisma
decision of `approved` and nothing else (`singing/audio-sources`).

So the list is the one place where the site plays notation it refuses to
publish. Sixty-nine of the hundred and forty-seven tunes that carry digital
notation can be heard there — including **Webb**, which is audible in the
list while its own tune page shows only the scanned score sheet and offers
no audio at all. A visitor hears two different things for the same tune
depending on where they are, and the one they hear in the list is the one
the site has not checked.

## What Changes

- **The list offers the audio the rest of the site offers.** A tune's
  digital audio appears in the list only where its notation is approved; a
  recording appears where one exists.
- **A row offers a player only where there is something to play.** A tune
  with neither an approved digital notation nor a recording has no player in
  the list, exactly as it has none on its tune page.
- **The switch between the two sources is offered only where there are two**,
  as everywhere else on the site.
- The list's rows carry the tune's melisma decision, so the rule can be
  applied to them.

## Capabilities

### New Capabilities

- `catalog/tune-list-audio`: what a tune's row in the tunes list offers.

## Impact

- **`src/db/queries/tunes.ts`** — the list's rows carry the tune's latest
  melisma decision, as the alternate-tune rows already do.
- **`src/components/TuneTable.tsx`** — the row carries it.
- **`src/components/tunes/TuneRowInlinePlayer.tsx`** — applies
  `resolveAudioSources`, the same helper the sing view and the tune page
  use.
