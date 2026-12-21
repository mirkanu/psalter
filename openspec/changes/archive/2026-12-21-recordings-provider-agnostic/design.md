# Design

## Context

The site has one recording player. `src/components/recording/RecordingEmbed.tsx`
builds a SoundCloud widget URL and mounts it in an iframe; the failsafe asks
`/api/recordings/health` whether that recording can still play and replaces the player
with a plain notice when it cannot. Everything downstream of that is SoundCloud-shaped:

- `src/lib/recording-health.ts` resolves a stored URL through a repository record of
  replacements and unusable recordings; a URL that is not a SoundCloud URL resolves to
  nothing at all.
- `src/lib/recording-health-service.ts` checks a recording against SoundCloud's oEmbed
  endpoint and keeps a 12-hour record in the `recording_health` table.
- `src/app/api/recordings/health/route.ts` refuses any address that is not a
  SoundCloud URL, and finds the tune that holds a recording by matching
  `tunes.soundcloud_url` only.
- `src/lib/audio-sources.ts` decides whether the "recording" source is on offer from a
  single boolean — "the tune has a recording URL" — which `PlayMiniBar` computes from
  the SoundCloud address alone.

The sing view's mini bar (`src/components/singing/PlayMiniBar.tsx`) is 80 px tall in
recording mode and 44 px in piano mode. The SoundCloud widget is 56 px tall and fits;
a 16:9 embed at 390 px wide is 219 px tall and does not. The bar's height is reported
to the sing view through `onHeightChange`, which reserves exactly that much space at
the bottom of the scrolling region — so a taller bar is not merely a visual problem,
it moves the sing view's layout arithmetic.

The `youtube_url` column holds 108 rows: 95 YouTube links that resolve, and 13 that do
not identify a YouTube recording at all. The 95 resolve to videos whose titles name
the tune — often a psalm sung to the tune ("Psalm 103 Tune: Ostend") rather than a bare
tune recording — so the lyrics-mismatch disclaimer the site already shows for
recordings applies to them as much as to a SoundCloud recording.

## Goals / Non-Goals

**Goals:**

- One recording concept in the site: the tune's recording, resolved from whatever
  provider holds it, with the provider recorded but not surfaced as a choice.
- The failsafe's promise kept intact on every provider — the visitor is never met with
  a provider's own error message, and the congregation is told once.
- A YouTube recording that is playable on a 390 px phone, without disturbing the sing
  view's layout, its scroll region, or the visitor's place in the psalm.
- The recording columns audited and honest about what they hold.

**Non-Goals:**

- Hosting recordings on the church's own account (issue #201 — an operator decision).
- A third provider for the five `hymnary.org` addresses.
- Changing the piano/digital playback rules, the source switch, or the one-time hint.
- Changing the shape of the visitor's remembered preference: "the recording" stays one
  preference, whichever provider plays it.

## Decisions

### D1 — The provider is a property of a recording, resolved once, in one module

A new module (`src/lib/recording-providers.ts`) resolves a tune's recordings into an
ordered list of `{ provider, url, embedUrl }`, and nothing else in the site knows which
columns a recording came from. `resolveRecordingUrl` keeps its job — it resolves the
*SoundCloud* recording against the repository record — and the new module composes it
with the YouTube address.

**Alternative considered:** a `recording_provider` column on `tunes`, holding one
provider per tune. Rejected: a tune may hold a recording on each provider (95 do), so
one column per tune cannot express it, and a second table of recordings would be a
schema change the deploy path does not push (`db:push` is not part of the deploy — see
`src/lib/recording-health-schema.ts`, which creates its table on demand for exactly
this reason). The two columns already in the schema are the record; the module is the
abstraction over them.

### D2 — The SoundCloud recording is preferred; the YouTube one is the fallback

The order is fixed: SoundCloud first, YouTube second. The SoundCloud recording is the
one the congregation's own curation has already reviewed — it is the recording the
repository record, the repair script and the health table were built around — so it
stays the one played whenever it works.

**Alternative considered:** offering both to the visitor as a choice. Rejected: it turns
a recording into two audio sources, which would change `singing/audio-sources`
(the source switch), the remembered preference, and the one-time hint — a much larger
change, for a benefit the congregation has not asked for. The fallback is invisible: the
visitor hears a recording either way.

### D3 — The YouTube health check mirrors the SoundCloud one, through the same endpoint

YouTube's oEmbed endpoint (`https://www.youtube.com/oembed?url=…&format=json`) resolves
for a public video and answers 404 for one that is gone or private — the same contract
the SoundCloud check already uses. The `recording_health` table gains a `provider`
column, created on demand in `src/lib/recording-health-schema.ts` alongside the
existing `CREATE TABLE IF NOT EXISTS`, and the check endpoint learns to accept a
YouTube address and to find the tune that holds it by matching `tunes.youtube_url` as
well as `tunes.soundcloud_url`.

**Alternative considered:** not checking YouTube at all, and letting the embed show its
own "Video unavailable". Rejected: the failsafe's whole promise is that the visitor is
never met with a provider's error message, and the once-per-recording email to the
congregation is what turns a dead recording into a repair. Without the check, a dead
YouTube recording would be silent — the visitor sees an empty box and the congregation
is never told.

**Cost:** the same 12-hour record per recording, and one outbound call per stale
recording. The check is only ever made for a recording the site itself offers, exactly
as today.

**The alert's recipient does not change.** The alert about a recording that cannot play
goes to exactly one address — the owner's, `manuelkuhs@gmail.com` by default and
overridable by a single environment variable (`PSALTER_RECORDING_ALERT_TO`), never a
list — and the YouTube check adds no second recipient. A dead recording is reported
once, to one person; the fallback that keeps the visitor hearing the tune changes
nothing about who is told.

### D4 — The fallback recording is played inline, in the slot the SoundCloud recording occupies

*(Supersedes the earlier D4 of this change, which put the fallback in a full-screen
recording panel. The operator rejected the panel on 2026-12-21: a panel covers the
lyrics, and the sing view exists so that the visitor can read the words and sing.)*

Every surface that plays a recording has exactly one recording slot: the place the
SoundCloud embed already occupies. When the SoundCloud recording cannot play, the
tune's YouTube recording is played **in that same slot** — same position in the
page, same disclaimer, same surrounding chrome. There is no panel, no modal, and no
second surface.

The rule in one sentence: **the fallback occupies the recording's own slot, at a size
the provider's player can actually play.**

**Why the size is not the slot's height (measured 2026-12-21).** The second
provider's embed is **not a player below 248×140**. At that size it renders a poster
with a "watch on YouTube" cue card, and its video element is positioned off-screen
(`top: -<height>`): the embed looks exactly like a recording and does nothing at all
when it is tapped. At 248×140 and above it renders a player that plays. 140 is 16:9
of 248, so the aspect ratio and the threshold agree.

That was measured by loading the embed at a range of sizes on the preview and
reading the provider's own player classes: 242×136 is a poster, 248×140 is a
player, and the video is off-screen in every poster.

So the fallback is played at **the slot's height where the slot is roomier than the
minimum, and at the minimum otherwise** — and a slot too small for a player grows to
hold one. The sing view's mini bar is 56 px tall in recording mode, so its slot
grows.

| Surface | The SoundCloud embed | The fallback | The slot |
|---|---|---|---|
| The sing view's mini bar | 342×56 | **256×144** | grows 80 px → 144 px |
| The legacy view's always-on embed | 342×166 | 295×166 | unchanged |
| A tune row's inline player | 342×96 | **256×144** | grows 96 px → 144 px |
| The tune page's bar | 342×56 | **256×144** | grows 80 px → 144 px |

The sing view's scroll region gives up 64 px when the fallback is playing. It still
scrolls, the lyrics are still on the page, and the document still does not scroll:
the bar's height is reported to the sing view by the bar's own ResizeObserver, and
the sing view reserves exactly that much space, so the bar's top edge and the
region's bottom edge move together.

The fallback is mounted only once the SoundCloud recording is *known* to be dead, so
a page whose SoundCloud recording is alive never loads the YouTube player at all —
and it is mounted a moment after the slot has grown, so that it never hangs out of a
bar that has not yet reached its full height.

**Alternatives considered:**

- *Make the mini bar taller when the fallback is a video.* Rejected **as a matter of
  proportion**, not of principle: the bar's height is reported to the sing view,
  which reserves that much space at the bottom of the scrolling region, and a 219 px
  bar would eat a third of the sing view on a 390 px phone. The bar does grow here —
  to 144 px, the smallest height at which the provider's player plays, which is
  64 px of the sing view rather than 139.
- *A full-screen recording panel (the earlier D4).* Rejected by the operator: it
  covers the lyrics, so the visitor cannot sing from the page while it is open. The
  sing view's whole purpose is the words and the staff being visible at once.
- *A modal sheet in the middle of the screen.* Rejected for the same reason — it
  covers the content the visitor is there to read.
- *Open the YouTube site in a new tab.* Rejected: it leaves the site, loses the
  sing view's context, and is blocked or awkward inside the installed iOS app.
- *A poster with the site's own play control, in the 80 px bar, and the player only
  when the visitor taps it.* Rejected: it defers the same cost rather than removing
  it — the bar still has to grow to hold a player — and it adds a second state to
  every surface's recording slot.

**The trade this makes.** The sing view's scroll region is 64 px shorter while the
fallback is playing. That is the cost of a recording that plays at all, and it is
far smaller than the panel the operator rejected, which covered the lyrics
completely.

### D5 — The addresses that are not recordings are recorded, and the empty ones cleared

`src/lib/recording-health.ts` gains a third map beside `RECORDING_URL_REPLACEMENTS` and
`UNUSABLE_RECORDING_URLS`: the addresses in the `youtube_url` column that do not
identify a YouTube recording of that tune. They are excluded from the fallback, which
is what keeps them from being offered — the same mechanism the unusable SoundCloud
recordings use today.

The repair script clears the ones that carry no information: four duplicates of
the tune's own SoundCloud address, and one SoundCloud address that points at a
different tune. The five `hymnary.org` addresses, the `hymnal.net` page, the photo
link and the `brethrenarchive.org` record page are left in place and reported. They
are not known to be bad — they are not known to be recordings either — and the check
now says so rather than leaving the operator to guess.

**What the first YouTube audit found (2026-12-21).** Checking the 95 YouTube links
against YouTube's oEmbed endpoint found more than the thirteen non-YouTube rows:
one video that no longer resolves (Belgrave), and two that resolve to a recording
of another piece — a hymn, in both cases. Those two videos were **shared across
many tunes**: one stood for "The King of Love My Shepherd Is", and the `youtube_url`
of Shepherd, Soldau, Lloyd, Eden and St. Asaph among others. So the column was not
only holding unplayed recordings; part of it held a *related* video, which is not a
recording of the tune it was filed under. Those rows are recorded and cleared too —
28 tunes, 33 rows in all — because offering a recording of another hymn as this
tune's recording is exactly what the misfiled rule forbids.

Two more were left alone: one whose title names "Denfield", the tune's other name
(the title rule does not know a tune can have two names), and one whose title names
no tune at all. Both play, so both are recorded as unreviewed and offered.

**Alternative considered:** clearing all thirteen. Rejected: the five `hymnary.org`
addresses are `hymnary.org/media/fetch/…` endpoints, which are plausibly audio of the
tune. They 403 a non-browser client, so neither this session nor an automated check
can tell. Discarding them would destroy the only pointer the site has to them.

**Held back, with its reason:** a third provider for those addresses — a plain audio
file the site could play in an `<audio>` element. It is not in this change because
whether each address is the tune is a human judgement that needs a browser, and because
a third provider would widen the recording model from "one provider, one embed shape"
to two. It stays on the tracker.

### D6 — `TuneAudioPlayer` is removed

`src/components/TuneAudioPlayer.tsx` is the only component that could play a YouTube
URL and no page renders it. It builds its own SoundCloud iframe URL by hand, which
bypasses the failsafe — a second recording path that would be wrong the moment it was
rendered. The new player replaces it, and the dead component goes.

**Alternative considered:** wiring it up. Rejected: it is a 2026-07 shape (an
expand-in-place button with a 96 px SoundCloud iframe and a `max-w-sm` YouTube box),
which does not fit the sing view's bar and does not carry the failsafe. Reusing it
would carry the wrong shape into the new surface.

### D7 — The visitor's preference stays "the recording"

`psalter.audioLastSelected` keeps its two values, `midi` and `soundcloud`. The second
now means "the recording", whichever provider plays it. The existing migration
(`psalter-audio-source` → `psalter.audioLastSelected`) is untouched, and the once-per-
session notice that tells a visitor their remembered source is not on offer keeps its
wording.

**Alternative considered:** renaming the stored value to `recording`. Rejected: it
would invalidate every visitor's stored preference for no behavioural gain.

### D8 — The public pages pass the YouTube address where they pass the SoundCloud one

`src/app/psalms/[id]/page.tsx`, `src/app/precent/[id]/sing/[pos]/page.tsx` and
`src/app/tunes/[slug]/page.tsx` already read `youtubeUrl` (`src/app/psalms/[id]/page.tsx`
holds it at line 1031 of `SingingView.tsx`'s props chain) and simply never hand it to
a player. They now hand it to the same player as the SoundCloud address, and the
player decides.

## Risks / Trade-offs

- **[The recording falls back to a different performance of the same tune.]** The
  SoundCloud and YouTube recordings of a tune are usually different performers, and
  the YouTube ones are often a psalm sung to the tune rather than the tune alone.
  → The lyrics-mismatch disclaimer travels with the recording and is shown beside
  the fallback, in the same slot; the operator's own judgement on the preview is the
  gate before production. The fallback is also *not* offered when the SoundCloud
  recording is merely "not yet checked" — only when it is known to be dead.
- **[A YouTube embed is heavier than the SoundCloud widget.]** The YouTube player
  loads third-party JavaScript, which the SoundCloud widget also does, but a video
  player loads more. → The fallback is mounted only once the SoundCloud recording is
  known to be dead, so the common case — a live SoundCloud recording — never loads
  the YouTube player, and the sing view's initial render is unchanged.
- **[The check endpoint now accepts a YouTube address.**] The endpoint refuses
  addresses the site does not offer, and the set of addresses it will check grows.
  → The guard is unchanged: the address must match a tune the site holds a recording
  for, on that provider. The rate limit (60/min per IP) is unchanged.
- **[The `recording_health` table gains a column, and the deploy path does not push
  the schema.]** → The column is added by the same on-demand DDL that creates the
  table (`src/lib/recording-health-schema.ts`), which already runs once per process
  and never throws. `scripts/recording-health-table.sql` is updated to match.
- **[The sing view's layout moves if the bar's height changes.]** → The fallback
  occupies the slot and the slot grows to hold it, so the bar's height does
  change: 80 px → 144 px, which is 64 px of the sing view's scroll region,
  and only while the fallback is playing. The bar reports its height by
  ResizeObserver and the sing view reserves exactly that much space, so the
  bar's top edge and the region's bottom edge move together and nothing is
  hidden behind the bar. `scripts/measure-document-scroll.mjs` is re-run at
  390×844 to confirm the sing view's document still does not scroll, and
  `scripts/probe-view-switch-position.mjs` to confirm the visitor's place is
  kept.
- **[The fallback is a poster, not a player, when it is too small.]** → The
  provider's minimum was measured on the preview (248×140) and the fallback is
  never played below it. A slot too small for a player grows to hold one.
- **[A tune whose only recording is a YouTube one has never existed.]** The measured
  95 tunes all hold a SoundCloud recording as well, so the fallback is exercised today
  only when a SoundCloud recording dies — which the audit has already seen happen
  eleven times (#122). → The change is still worth making for that reason, but the
  plan does not claim a larger win than that; the "no recording at all" case it
  prevents is a case that has not yet happened.

## Migration Plan

1. The code lands with no database change required: the new column is created on
   demand, and the `youtube_url` rows are already there.
2. The audit script is run against the development database; the duplicate,
   wrong-tune, dead and misfiled addresses are cleared with `--apply`, after the
   report has been read.
3. Merge to `master` through a PR; deploy to the preview (`psalter-preview deploy`).
4. The operator tests on `psalter-beta.gsdlabs.dev`, on a phone: a tune with a
   SoundCloud recording plays it; a tune whose SoundCloud recording is dead plays
   its YouTube recording in the same slot; the sing view keeps its place and does
   not scroll the document.
5. Only then a production deploy (`bash scripts/deploy.sh` on the VPS).
6. Rollback: the change adds a column and a table-free code path; reverting the
   commit leaves the extra column in place, which is harmless.

## Open Questions

- Whether the five `hymnary.org` addresses are audio of the tune. Deferred with its
  reason (D5): they 403 a non-browser client, so answering it needs a browser and a
  human judgement.
- Whether the operator would rather the church host its own recordings (issue #201).
  That is a decision, not a build, and it does not change anything in this design —
  the provider-agnostic resolution is exactly what would let the church add its own
  provider later.
