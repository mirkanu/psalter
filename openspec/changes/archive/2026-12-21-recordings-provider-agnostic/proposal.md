# Proposal

## Why

The site holds a second recording for most of its tunes and plays none of it. Every
recording a visitor can hear is a SoundCloud recording, because the SoundCloud widget
is the only recording player on the site — so when a SoundCloud track is deleted or
made private, the tune has **no recording at all**, even though another recording of
the same tune sits in the database, unplayed.

Every recording the site plays belongs to somebody else's account. The congregation has
no SoundCloud account of its own, so it cannot put a deleted recording back: the site's
only answer is to withdraw the player and tell the visitor the recording is gone. The
provider's hosting, not the tune, decides what the congregation can hear.

Measured on the development database, 2026-12-20: 172 tunes; 145 hold a SoundCloud
recording; 108 hold a `youtube_url`, of which **95 are YouTube links** that resolve and
identify the tune they claim to be, and **13 are not YouTube links at all** (five
`hymnary.org` media addresses, a `hymnal.net` page, a photo link, a hymnology record
page, and five SoundCloud addresses — two of which are the tune's own SoundCloud
recording and one of which points at a different tune). No tune today holds a YouTube
recording *without* a SoundCloud one, so the YouTube column is not a set of tunes that
would otherwise be silent; it is a set of **second recordings of tunes that already
have one**, which is exactly what is needed when the first one dies.

## What Changes

- **The recording a tune offers is resolved from a provider-agnostic list of
  sources** (#192). A tune's recordings are its SoundCloud recording and its YouTube
  recording, and the site offers whichever can play: the SoundCloud recording while it
  plays, the YouTube recording otherwise. The provider becomes an implementation
  detail of "the recording", the way the site's existing health, repair and audit
  machinery already treats the recording as one thing.
- **A YouTube recording is played through an embed that fits a phone** (#192). The
  fallback is played **inline, in the very slot the SoundCloud embed occupies** — the
  same position, the same disclaimer — on every surface that plays a recording: the
  sing view's mini bar, the legacy view's always-on embed, the tune row's inline
  player and the tune page. There is no panel and no modal — a recording that can
  only be heard behind an overlay that covers the lyrics is a recording that is not
  really offered. The fallback is never played below the provider's smallest
  working player (248×140, measured): a smaller embed is a poster with the video
  positioned off-screen, so it looks like a recording and does nothing when it is
  tapped. The sing view's mini bar therefore grows from 80 px to 144 px to hold it,
  which costs 64 px of the sing view's scroll region and no more.
- **The failsafe becomes provider-agnostic** (#192). The check that asks whether a
  recording can still play, the recorded health, the plain notice that replaces a
  recording which cannot play, and the once-per-recording email to the congregation
  all apply to a YouTube recording as well as to a SoundCloud one. A visitor is never
  met with a provider's own error message, whichever provider the recording is on.
- **A `youtube_url` that is not a recording of a tune is never offered** (#192). The
  thirteen non-YouTube rows are recorded in the repository, in the same place and the
  same way that unusable SoundCloud recordings are recorded today, and they are
  excluded from the fallback. Five of them — four duplicates of the tune's own
  SoundCloud recording and one link to a different tune — are cleared from the column
  by the existing repair script, which reports first and writes only when asked. The
  other eight are not known to be bad and are not known to be recordings either; they
  are left in place and reported.
- **The dead `TuneAudioPlayer` component is removed** (#192). It is the only
  component that could play a YouTube URL and no page renders it; the provider-agnostic
  player replaces it, and leaving it would be a second, untested recording path.

Out of scope, deliberately: hosting the recordings on the church's own account
(issue #201 — an operator decision, not a build); a third provider for the five
`hymnary.org` addresses (they are not YouTube links, they 403 a non-browser client,
and whether each is the tune is a human judgement — held back, with its reason, in the
design); any change to the digital (piano) playback rules; any change to the sing
view's choice of source.

## Capabilities

### New Capabilities

- `catalog/recording-providers`: which recording a tune offers and which provider
  plays it — a provider-agnostic resolution over the recordings a tune holds, the
  fallback from one provider to another, and the record of addresses that are not
  recordings of a tune.
- `layout/recording-inline`: the presentation of a recording on the second provider —
  the fallback is played in the slot the SoundCloud recording occupies, at that slot's
  height and the video's own aspect ratio.

### Modified Capabilities

- `catalog/recording-health`: the health record is about a recording, not about
  SoundCloud; the stored address resolves to a provider, and a second provider's
  recording is checked and recorded in the same way.
- `catalog/recording-failsafe`: the failsafe — the check, the plain notice, and the
  once-per-recording email — covers every provider.
- `singing/audio-sources`: the recording source is on offer when *any* provider holds
  a recording, and the visitor's remembered preference for "the recording" covers
  both providers.

## Impact

**New code**

- A provider-agnostic recording resolution (a new module beside
  `src/lib/recording-health.ts`), producing the ordered list of a tune's playable
  recordings with the provider each one is on.
- A YouTube recording player, playable inline in a recording slot.
- A YouTube health check (the YouTube oEmbed endpoint, mirroring the SoundCloud
  oEmbed check in `src/lib/soundcloud-urls.ts`), and a `provider` column on the
  `recording_health` table — created on demand, as `recording_health` itself is
  (`src/lib/recording-health-schema.ts`), because the deploy path does not push the
  schema.
- The existing `src/app/api/recordings/health/route.ts` extended to accept a YouTube
  address and to find the tune that holds it.

**Changed code**

- `src/components/singing/PlayMiniBar.tsx` — the recording slot gains the YouTube
  path; the 80 px profile and the 44 px piano profile are unchanged.
- `src/components/recording/RecordingEmbed.tsx` — stays the SoundCloud player; a
  sibling is added for YouTube, sharing the failsafe's contract.
- `src/lib/audio-sources.ts` — the recording source's availability is now
  "a recording exists on some provider".
- `src/app/tunes/[slug]/page.tsx`, `src/app/psalms/[id]/page.tsx`,
  `src/app/precent/[id]/sing/[pos]/page.tsx` — pass the tune's YouTube recording to
  the player where they pass the SoundCloud one today.
- `scripts/check-tune-recordings.ts` and `scripts/repair-tune-recordings.ts` — the
  hygiene report covers the YouTube column, and the repair can clear a
  `youtube_url` that is not a recording.
- `src/components/TuneAudioPlayer.tsx` — removed.

**Specs affected**: `catalog/recording-providers` (new),
`layout/recording-inline` (new), `catalog/recording-health`,
`catalog/recording-failsafe`, `singing/audio-sources`.

**Gate**: merge to `master` through a PR, deploy to the preview
(`psalter-preview deploy`), the operator tests it on `psalter-beta.gsdlabs.dev` — on
a phone, because the sing view is a phone surface — and only then a production
deploy.
