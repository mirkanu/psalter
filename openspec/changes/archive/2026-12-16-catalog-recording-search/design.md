# Design — catalog-recording-search

## Context

The congregation has no SoundCloud account. Every recording the site offers
is somebody else's upload, and nineteen of them have already been deleted or
made private by their hosts.

The site's answer has been to look for another upload of the same tune, and
it has done that in two ways:

1. **By crawling the accounts the site links to** — thirteen of them, 1,662
   tracks, matched on the track's title. That found four replacements.
2. **By searching SoundCloud itself** — the search page, which reaches
   every track on the service rather than the ones on a list of accounts.
   That found three more, on accounts the site had never touched.

## Goals / Non-Goals

**Goals:**

- Find a recording of a tune wherever it is.
- Leave a searchable trail, so the answer can be checked again.

**Non-Goals:**

- Deciding whether the congregation should keep depending on other people's
  uploads. That is a question for the congregation, and it is recorded as an
  issue rather than answered here.
- Deciding which of several candidates is *best*. The site's rule is "a
  recording of this tune", and the player already says "lyrics may not
  match" where the recording is of another psalm's words.

## Decisions

### The search page, not a list of accounts

SoundCloud's search page reaches every track on the service. Reading it
means driving a browser (the results are rendered client-side), which is
what `scripts/find-tune-recordings.ts` does.

The alternative — crawling an account's public track list — only ever finds
what that account hosts, and the accounts that host psalms are numerous and
not all of them are in the site's data.

### A candidate is judged by its title

A track's title names the tune ("Psalm 110 - Kingsfold", "Psalm 45(2),
Trentham.MP3", "Psalm 3 (New Britain CM)"). The account it sits on, the
folder it was uploaded from and the file extension are all noise: the same
account hosts "Psalm6 - .mp3 - Soldau", and the same uploader's other
tracks are raw `.m4a` files.

The site's own title matcher (`soundcloudTitleMatches`) decides whether a
candidate names the tune, and every candidate is then checked twice more:
that SoundCloud's oEmbed endpoint resolves it, and that the player actually
plays it.

### A cleared row can be given a recording later

The repair script matches a row by its stored link. Once a link has been
cleared, there is nothing to match — so a row whose link is empty is also
matched by its tune name. That is what lets a tune given up on in one round
be given a recording found in the next.

### What was found

| Tune | Was | Now plays | Found by |
|---|---|---|---|
| Kingsfold | `connorq/psalm-22c-tune-kingsfold` | "Psalm 110 - Kingsfold" (Jeremy Goodwyne) | searching SoundCloud |
| Trentham | `connorq/psalm-25-tune-trentham-bopfs` | "Psalm 45(2), Trentham.MP3" (RoofM) | searching SoundCloud |
| New Britain | `piyapodder/amazing-grace` | "Psalm 3 (New Britain CM)" (Ian B) | searching SoundCloud |

**Elrig and Rutherford have no recording anywhere on SoundCloud.** Searches
for "Elrig", "Elrin", "Elrick" and "Rutherford" — with and without "psalm",
"tune" and "1650" — return nothing that names the tune. (The searches for
"Elrin" do return recordings of **Elgin**, which is a different tune in the
site's table.) Their links stay cleared: the site offers no recording for
them, which is honest, rather than a recording of something else.

## Risks / Trade-offs

- **[A recording disappears again]** → Every recording on the site is
  somebody else's, so this will happen again. `npm run check:recordings`
  reports it, and the search can be run again.
- **[A candidate is not really the tune]** → The title has to name it, the
  oEmbed endpoint has to resolve it, and the player has to play it. Three
  checks, all automated except the last, which is verified by hand on the
  preview.
- **[The recording is of another psalm's words]** → The player's "lyrics may
  not match" notice covers it, and every recording on the site already has
  that caveat.
