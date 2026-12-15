# Design — tune-recording-health

## Context

A tune's recording is a SoundCloud URL in `tunes.soundcloud_url`. The site
embeds it in an iframe and never checks it, so a deleted track leaves a
player that opens and says:

> You have not provided a valid SoundCloud URL. Learn more about using
> SoundCloud players.

An audit of the 140 recorded URLs on 2026-12-15 found:

- **19 that no longer resolve** (SoundCloud's oEmbed answers 404). They are
  deleted or private.
- **2 that resolve to a recording of a different piece** — a Dallas choir's
  "The Sands of Time Are Sinking" for Rutherford, and a stranger's a cappella
  "Amazing Grace" for New Britain.
- The rest resolve to a recording of the right tune.

The congregation's own account (`soundcloud.com/connorq`, "ThePsalmsSung.org")
holds **561** public recordings. Their titles name the tune
("Psalm 48 (Tune: St Magnus)"), so the catalogue can be matched against the
tune table.

**The catalogue's slugs are not trustworthy.** 176 of the 561 tracks have a
slug whose tune segment disagrees with the title — `psalm-3-tune-toronto-bopfw`
is titled "Psalm 144 (Tune: Lennox)", `psalm-131-tune-spohr` is titled
"Psalm 131 (Tune: Humility)", and `psalm-95-tune-bon-accord` is titled
"Psalm 48 (Tune: St Magnus)". The title is the authority; the slug is a label
the uploader copied and reused.

## Goals / Non-Goals

**Goals:**

- The visitor never meets a player that says the URL is invalid.
- A tune whose recording was deleted gets the congregation's recording of
  the same tune, where one exists.
- The fix is reviewable and reversible, and the data stays auditable.

**Non-Goals:**

- Finding recordings for the 32 tunes that have none at all. The catalogue
  has a recording for 2 of them (Ebenezer, Stuttgart); the rest are a content
  gap, not a bug.
- Playing a recording of the right tune but the wrong psalm's words. The
  recordings are psalm-by-psalm, so this already happens throughout the
  catalogue, and the player says "lyrics may not match".
- Changing the database.

## Decisions

### The replacements live in the repository, not in the database

The alternative is to rewrite `tunes.soundcloud_url` in place. That was
rejected: a rewrite is invisible to review (it is a row edit in a database
with no source in the repository), it destroys the original URL, and it cannot
be undone without a restore. Keeping the original URL and resolving it
through a recorded map means:

- the change is a diff a reviewer can read;
- the original URL is still there, so when the congregation re-uploads the
  track, removing one entry restores the original recording;
- no production data run is needed, and the change is not tied to a deploy.

### The map is keyed by the canonical URL

The stored URLs carry SoundCloud share tokens (`?si=…`) and `utm_*` campaign
parameters, which change every time somebody re-shares a link. The key is the
URL without its query string, lowercased — so `…/psalm-1-st-peter?si=abc` and
`…/psalm-1-st-peter?si=xyz` are the same recording.

### The resolution happens where the recording is used, not in the query layer

The recording URL reaches the app through several paths: the sing view, the
tune page, the tune list, the legacy view's iframe. Patching each query
would mean finding every one of those paths, and a path that is missed shows
a broken player. So the resolution is a single function, called where the
URL is turned into a player, and the sing view resolves it once and passes
the resolved URL down.

### A recording of another piece is treated as no recording

Rutherford's URL resolves to "The Sands of Time Are Sinking" — a different
hymn, by a different choir. New Britain's resolves to a stranger's a cappella
cover of "Amazing Grace": the right tune, but not a psalm recording and not
the congregation's. Neither is a recording the site should offer as the
tune's recording, so both are recorded as unusable and the tune falls back to
its YouTube recording where it has one.

### The replacement for a deleted track may be a different psalm

Eleven of the dead URLs have a live recording of the same tune. In most cases
the deleted track was a different versification of the same psalm
(Wallace: `psalm-4-tune-wallace` deleted, `psalm-4-v8-tune-wallace-smv`
live); in others it is a different psalm set to the same tune (St. Magnus:
"Psalm 48 (Tune: St Magnus)"). The site's model is already "a recording of
this tune" — the player says "lyrics may not match" — so this is the same
kind of substitution the catalogue already contains.

### Seven dead recordings have no replacement

St. Peter, Kingsfold, Elrig, Trentham, London New, Soldau and Tallis have
no recording of that tune in the catalogue. Their URLs are recorded as
unusable: the site offers no recording for them rather than a broken player.
Four of the seven (St. Peter, Kingsfold, London New, Soldau) have a YouTube
recording in the database — which the site does not offer on any surface
today (see below).

### The recording source stays SoundCloud-only, and the YouTube recordings stay unplayed

The site's recording player is the SoundCloud widget: the sing view's mini
bar and the tune page both use it. Four of the seven tunes with no usable
recording (St. Peter, Kingsfold, London New, Soldau) have a YouTube
recording in the database, and 108 of the 172 tunes have one, but the site
offers none of them — the widget cannot play them, and no other player is
rendered on those surfaces.

Wiring YouTube into the sing view is a feature of its own — a second player
in an 80-pixel bar, and a layout that has to work on a phone — and it is
left out of a bug fix. What this change does is to make sure the site never
opens a player that says the URL is invalid. Offering the YouTube recordings
the site already holds is tracked separately (issue #192).

(The site's other recording player, `TuneAudioPlayer`, does fall back to
YouTube — but no page renders it today. It is kept correct for when it is
used again.)

## Risks / Trade-offs

- **[A recording of the wrong tune]** → Every replacement was checked
  against SoundCloud's oEmbed title, and the title's "Tune:" field is the
  authority (the slug is not). The one replacement whose slug disagrees with
  its title — St. Magnus, filed under a "bon-accord" slug but titled
  "Psalm 48 (Tune: St Magnus)" — was checked against the track's own page
  metadata, which says the same.
- **[A track is deleted after this ships]** → The audit script reports it;
  the entry is added and the player stops offering it.
- **[The share token in the stored URL stops working]** → The canonical key
  ignores the query string, so a re-shared track is still recognised.
- **[The map grows stale]** → The audit script reports drift in both
  directions: a recorded replacement that has died, and a recorded unusable
  URL that now works.
