/**
 * recording-health — which recording a tune offers.
 *
 * A tune's recording is a SoundCloud URL in `tunes.soundcloud_url`. The site
 * embeds it in an iframe and never checks it, so a deleted track leaves the
 * visitor with a player that opens and says:
 *
 *   "You have not provided a valid SoundCloud URL."
 *
 * An audit on 2026-12-15 found 19 of the 140 recorded URLs no longer resolve
 * (the tracks were deleted or made private) and 2 that resolve to a
 * recording of a different piece. The congregation's own account
 * (`soundcloud.com/connorq`, "ThePsalmsSung.org") still holds 561
 * recordings, and for 11 of the dead URLs there is a live recording **of the
 * same tune**.
 *
 * So this module holds the record of that knowledge:
 *
 *   - `RECORDING_URL_REPLACEMENTS` — a dead URL and the live recording of
 *     the same tune that stands in for it.
 *   - `UNUSABLE_RECORDING_URLS` — a URL that must never be offered: the
 *     track is gone and the catalogue has no recording of that tune, or the
 *     URL resolves to somebody else's recording of another piece.
 *
 * The database is NOT changed. The original URL stays where it is, so when
 * the congregation re-uploads a track, deleting one entry here restores the
 * original recording. The mapping is a diff a reviewer can read, which a row
 * edit in a database with no source in the repository is not.
 *
 * The keys are the URL's CANONICAL form — the URL without its query string.
 * SoundCloud share tokens (`?si=…`) and `utm_*` campaign parameters change
 * every time a link is re-shared, so keying on the full URL would break the
 * moment somebody re-shares it.
 */

/** The URL the site's recording player can actually play. */
const SOUNDCLOUD_URL_PATTERN = /^https:\/\/(?:[a-z0-9-]+\.)*soundcloud\.com\//i

/** What the site knows about a stored recording URL. */
export type RecordingHealth =
  /** The URL stands as it is; it is not in the records below. */
  | 'ok'
  /** The URL no longer resolves, and a live recording of the same tune stands in for it. */
  | 'replaced'
  /** The URL must not be offered: the track is gone and there is no replacement, or it is a recording of another piece. */
  | 'unusable'
  /** There is no recording URL at all. */
  | 'none'

export interface RecordingUrlResolution {
  /** The URL to offer, or null when there is no recording to offer. */
  url: string | null
  /** What the site knows about the stored URL. */
  health: RecordingHealth
  /** Why the recording is not offered, when it is not. */
  reason?: string
  /** The tune the stored recording belonged to, when it is recorded here. */
  tune?: string
}

/**
 * The canonical form of a recording URL: the URL without its query string
 * or fragment, without a trailing slash, lowercased.
 *
 * SoundCloud's paths are lowercased already; the host is not necessarily.
 * Two URLs that differ only by share token are the same recording.
 */
export function canonicalRecordingUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return ''
  const withoutQuery = trimmed.split('#')[0].split('?')[0]
  return withoutQuery.replace(/\/+$/, '').toLowerCase()
}

/**
 * A live recording of the same tune that stands in for a deleted one.
 *
 * Every replacement was checked against SoundCloud's oEmbed endpoint on
 * 2026-12-15, and the track's TITLE is the authority — the account reuses
 * slugs freely (176 of its 561 tracks have a slug whose tune segment
 * disagrees with the title).
 */
interface RecordingReplacement {
  /** The live recording of the same tune. */
  url: string
  /** The tune this replaces. */
  tune: string
  /** Why this replacement is the right one. */
  note: string
}

const RECORDING_URL_REPLACEMENTS: Record<string, RecordingReplacement> = {
  // The deleted track was a different versification of the same psalm.
  'https://soundcloud.com/connorq/psalm-4-tune-wallace': {
    url: 'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv',
    tune: 'Wallace',
    note: 'Psalm 4, version 8 — the same psalm, the same tune.',
  },
  'https://soundcloud.com/connorq/psalm-119-part-8-tune-erin-st-columba': {
    url: 'https://soundcloud.com/connorq/psalm-119-part-8-tune-st-columba',
    tune: 'St. Columba',
    note: 'Psalm 119 part 8, re-uploaded without the "erin-" prefix.',
  },
  'https://soundcloud.com/connorq/psalm-138-tune-tiverton-smv': {
    url: 'https://soundcloud.com/connorq/psalm-8-tune-tiverton',
    tune: 'Tiverton',
    note: 'Psalm 8 to the same tune.',
  },
  'https://soundcloud.com/connorq/psalm-85-tune-st-bernard': {
    url: 'https://soundcloud.com/connorq/psalm-17-tune-st-bernard-smv',
    tune: 'St. Bernard',
    note: 'Psalm 17 to the same tune.',
  },
  // The deleted track was a different psalm set to the same tune.
  'https://soundcloud.com/connorq/psalm-98-tune-st-magnus': {
    url: 'https://soundcloud.com/connorq/psalm-95-tune-bon-accord',
    tune: 'St. Magnus',
    note: 'Titled "Psalm 48 (Tune: St Magnus)" — the account reuses slugs, the title is what counts.',
  },
  'https://soundcloud.com/connorq/psalm-79-tune': {
    url: 'https://soundcloud.com/connorq/psalm-60-tune-culross',
    tune: 'Culross',
    note: 'Psalm 60 to the same tune.',
  },
  'https://soundcloud.com/connorq/psalm-103-tune-perfect-way': {
    url: 'https://soundcloud.com/connorq/psalm-34-tune-perfect-way-1',
    tune: 'Perfect Way',
    note: 'Psalm 34 to the same tune.',
  },
  'https://soundcloud.com/connorq/psalm-108-tune-university': {
    url: 'https://soundcloud.com/connorq/psalm-146-tune-university',
    tune: 'University',
    note: 'Psalm 146 to the same tune.',
  },
  'https://soundcloud.com/connorq/psalm-126-tune-spohr': {
    url: 'https://soundcloud.com/connorq/psalm-91-tune-sphor',
    tune: 'Spohr',
    note: 'Titled "Psalm 91 (Tune: Sphor)" — the congregation titles it "Sphor".',
  },
  'https://soundcloud.com/connorq/psalm-47-tune-rimington': {
    url: 'https://soundcloud.com/connorq/psalm-117-tune-rimington',
    tune: 'Rimington',
    note: 'Psalm 117 to the same tune.',
  },
  // 2026-12-16 (later): found by searching SoundCloud itself — the search
  // page, not an account — after it became clear that the congregation has
  // no SoundCloud account of its own and every link the site holds is to
  // somebody else's upload. Each of these names the tune in its title.
  'https://soundcloud.com/connorq/psalm-22c-tune-kingsfold': {
    url: 'https://soundcloud.com/jdgoodwyne/psalm-110-kingsfold',
    tune: 'Kingsfold',
    note: 'Psalm 110 to the same tune — found by searching SoundCloud, not by account.',
  },
  'https://soundcloud.com/connorq/psalm-25-tune-trentham-bopfs': {
    url: 'https://soundcloud.com/spoofus/psalm-45-lydias-tune-mp3',
    tune: 'Trentham',
    note: 'Psalm 45 to the same tune — the only recording of Trentham on SoundCloud.',
  },
  'https://soundcloud.com/piyapodder/amazing-grace': {
    url: 'https://soundcloud.com/iain-borowicz/psalm-3-new-britain-cm',
    tune: 'New Britain',
    note: 'Psalm 3 to the same tune, in the metre the site uses for it.',
  },
  // 2026-12-16: found by searching every SoundCloud account the site draws
  // on, not only the congregation's own (13 accounts, 1,662 tracks).
  'https://soundcloud.com/connorq/psalm-1-st-peter': {
    url: 'https://soundcloud.com/scottishpsalmody/psalm-1-st-peter-1650-sp-cm',
    tune: 'St. Peter',
    note: 'Psalm 1 to the same tune — the same psalm as the deleted recording.',
  },
  'https://soundcloud.com/connorq/psalm-36-tune-london-new': {
    url: 'https://soundcloud.com/scottishpsalmody/london-new-4-parts-cm-ps-36',
    tune: 'London New',
    note: 'London New in four parts, for Psalm 36 — the same psalm.',
  },
  'https://soundcloud.com/connorq/psalm-6-tune-soldau': {
    url: 'https://soundcloud.com/chris-rice-314936026/psalm6-mp3-soldau',
    tune: 'Soldau',
    note: 'Psalm 6 to the same tune — the same psalm as the deleted recording.',
  },
  'https://soundcloud.com/connorq/psalm-78-tune-tallis': {
    url: 'https://soundcloud.com/scottishpsalmody/tallis-4-parts-cm-ps-78',
    tune: 'Tallis',
    note: 'Tallis in four parts, for Psalm 78 — the same psalm.',
  },
  // One deleted URL stood for two tunes (Cleansing Fountain and Fountain),
  // so one replacement serves both — as the deleted one did.
  'https://soundcloud.com/connorq/psalm-107sz-1-6-tune-fountain': {
    url: 'https://soundcloud.com/connorq/psalm-72-tune-fountain',
    tune: 'Fountain',
    note: 'Psalm 72 to the same tune. The deleted URL was shared by two tune rows.',
  },
}

/**
 * A recording that must not be offered.
 *
 * Two kinds: the track is gone and the catalogue holds no recording of that
 * tune; or the URL resolves, but to somebody else's recording of another
 * piece.
 */
interface UnusableRecording {
  /** The tune the stored recording claimed to be. */
  tune: string
  /** Why it is not offered. */
  reason: string
}

const UNUSABLE_RECORDING_URLS: Record<string, UnusableRecording> = {
  'https://soundcloud.com/connorq/psalm-112-tune-elrig': {
    tune: 'Elrig',
    reason: 'The track is gone, and the congregation has no recording of Elrig.',
  },
  'https://soundcloud.com/dallaschristianadultconcertchoir/the-sands-of-time-are-sinking': {
    tune: 'Rutherford',
    reason: "A different choir's recording of a different hymn.",
  },
}

/**
 * A recording found by searching for a tune that has none.
 *
 * The congregation has no SoundCloud account: every recording the site
 * offers is somebody else's upload. So a recording for a tune that has none
 * can only be found by searching SoundCloud itself, and the search reaches
 * every track on the service.
 *
 * A candidate is judged by its **title** — the account, the folder and the
 * file extension are all noise, and the accounts that host these recordings
 * reuse names freely. A title that merely *contains* a word is not a
 * recording of the tune: "Holly Trance" is not the tune Holly, and
 * "Psalm 22 at Norwich" is a place, not the tune Norwich.
 */
interface FoundRecording {
  /** The recording. */
  url: string
  /** Why this recording is a recording of this tune. */
  note: string
}

/**
 * The recordings found for the tunes that hold none.
 *
 * Keyed by the tune, because a tune that never held a recording has no dead
 * address to key on — the record above is keyed by the address it replaces.
 *
 * Every entry was checked on 2026-12-16: the recording resolves
 * (SoundCloud's oEmbed endpoint answers), and its title names the tune.
 */
const RECORDINGS_FOUND_BY_SEARCH: Record<string, FoundRecording> = {
  Ebenezer: {
    url: 'https://soundcloud.com/scottishpsalmody/psalm-85-ebenezer-sing-psalms',
    note: 'Psalm 85 to Ebenezer — the title names the tune and the metre the site holds it in.',
  },
  Gabe: {
    url: 'https://soundcloud.com/kingsport-sovereign-grace/psalm-121-gabe-november-2018',
    note: 'Psalm 121 to Gabe — the title names the tune. The site holds no notation for Gabe.',
  },
  Norwich: {
    url: 'https://soundcloud.com/daniel-poe-317497902/psalm-140-v7-13-tune-norwich',
    note: 'Psalm 140 to Norwich — the same psalm the site sings to Norwich.',
  },
  Penitence: {
    url: 'https://soundcloud.com/psalm37/penitence-2019',
    note: 'A psalm account’s recording titled for the tune. The site holds no notation for Penitence.',
  },
  Rockingham: {
    url: 'https://soundcloud.com/scottishpsalmody/psalm-145-ii-v-4-10-rockingham',
    note: 'Psalm 145 to Rockingham in long meter — the metre the site holds Rockingham in.',
  },
  'St. James': {
    url: 'https://soundcloud.com/user-330254637/psalm-145-vv10-19-st-james',
    note: 'Psalm 145 to St. James — the title names the tune and the psalm.',
  },
  Stuttgart: {
    url: 'https://soundcloud.com/scottishpsalmody/psalm-135-v-13-21-stuttgart',
    note: 'Psalm 135 to Stuttgart — the title names the tune and the metre the site holds it in.',
  },
}

/**
 * An address held in a recording column that is not a recording of its tune.
 *
 * The `youtube_url` column holds 108 addresses. Ninety-five of them are
 * YouTube links; the other thirteen are not YouTube links at all: five
 * `hymnary.org` media addresses, a `hymnal.net` hymn page, a photograph, a
 * hymnology record page, four SoundCloud addresses that are the tune's own
 * recording, and one SoundCloud address that names a different tune.
 *
 * The YouTube links are checked too, and the audit found more: one video
 * that no longer resolves, and two that resolve to a recording of another
 * piece.
 *
 * None of them is offered as a recording, and each is recorded here so that
 * the reason is written down rather than re-discovered. What happens to the
 * row is the disposition:
 *
 *   - `clear`   — it carries no information about the tune.
 *   - `dead`    — the recording does not exist any more.
 *   - `misfiled` — it is a recording, but of another piece.
 *   - `unreviewed` — it has not been judged. It is left in place and
 *     reported, because an address nobody has looked at is not an address
 *     nobody may discard.
 */
export interface NonRecordingAddress {
  /** The address as the site holds it. */
  url: string
  /** The tune the address was held for. */
  tune: string
  /** Why the address is not a recording of that tune. */
  reason: string
  /** What to do with it. */
  disposition: 'clear' | 'dead' | 'misfiled' | 'unreviewed'
}

/**
 * The record of addresses that are not recordings of their tune.
 *
 * Keyed by the address's canonical form, so that an address is recognised
 * however it is written — the key is computed, not typed, because an
 * address with capitals in it (a photo link) would otherwise be recorded
 * under a key nothing could look up.
 */
const NON_RECORDING_ADDRESSES: Record<string, NonRecordingAddress> = {}

function recordNonRecordingAddress(
  url: string,
  tune: string,
  reason: string,
  disposition: NonRecordingAddress['disposition'],
): void {
  NON_RECORDING_ADDRESSES[canonicalRecordingUrl(url)] = {
    url,
    tune,
    reason,
    disposition,
  }
}

// The same address as the tune's own SoundCloud recording, in the wrong
// column. Nothing is lost by clearing it.
recordNonRecordingAddress(
  'https://soundcloud.com/connorq/psalm-89-tune-bishopthorpe',
  'Bishopthorpe',
  "The tune's own SoundCloud recording, held in the YouTube column.",
  'clear',
)
recordNonRecordingAddress(
  'https://soundcloud.com/connorq/psalm-15-tune-grafenberg-smv',
  'Gräfenberg',
  "The tune's own SoundCloud recording, held in the YouTube column.",
  'clear',
)
recordNonRecordingAddress(
  'https://soundcloud.com/connorq/psalm-34-tune-perfect-way-1',
  'Perfect Way',
  "The tune's own SoundCloud recording, held in the YouTube column.",
  'clear',
)
recordNonRecordingAddress(
  'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv',
  'Wallace',
  "The tune's own SoundCloud recording, held in the YouTube column.",
  'clear',
)
// A SoundCloud recording of a different tune entirely.
recordNonRecordingAddress(
  'https://soundcloud.com/connorq/psalm-1-tune-arlington',
  'Artaxerxes (EPC tune)',
  'A recording of Arlington, not of this tune.',
  'clear',
)

// Unreviewed: plausible addresses that identify no recording the site can
// play, and that have not been judged by a human. They are reported and
// left alone.
recordNonRecordingAddress(
  'https://hymnary.org/media/fetch/179495',
  'Crimond',
  'A hymnary.org media address, not a YouTube recording. Not judged.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://hymnary.org/media/fetch/183014',
  'Culross',
  'A hymnary.org media address, not a YouTube recording. Not judged.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://hymnary.org/media/fetch/179668',
  'French',
  'A hymnary.org media address, not a YouTube recording. Not judged.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://hymnary.org/media/fetch/180190',
  'Glasgow',
  'A hymnary.org media address, not a YouTube recording. Not judged.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://hymnary.org/media/fetch/108763',
  'Howard',
  'A hymnary.org media address, not a YouTube recording. Not judged.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://www.hymnal.net/en/hymn/h/371',
  'I Need Thee',
  'A page on a hymnary, not a recording. Not judged.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://photos.app.goo.gl/7X7qE7CKnvXDt1EL6',
  'Israel',
  'A photograph, not a recording.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://www.brethrenarchive.org/hymnology/recordings/hymn-tunes/rutherford/',
  'Rutherford',
  'A record page on a hymnology archive, not a recording. Not judged.',
  'unreviewed',
)

// Found by the audit on 2026-12-21, when the YouTube recordings were
// checked against YouTube's oEmbed endpoint for the first time.
recordNonRecordingAddress(
  'https://www.youtube.com/watch?v=-aBRcdD8noo',
  'Belgrave',
  'The video no longer resolves — it has been deleted or made private.',
  'dead',
)
recordNonRecordingAddress(
  'https://www.youtube.com/watch?v=z1WRt1Ag5gI',
  'Cleansing Fountain',
  'A recording of another hymn ("There Is A Fountain Filled With Blood").',
  'misfiled',
)
recordNonRecordingAddress(
  'https://www.youtube.com/watch?v=nWfZ-8s71-k',
  'Shepherd',
  'A recording of another hymn, to another tune ("Dominus Regit Me").',
  'misfiled',
)
// The title rule does not know that a tune can have two names, and that the
// title names one of them. Both of these play, so both are offered.
recordNonRecordingAddress(
  'https://youtu.be/UPm1IXF5YFE',
  'Azmon/Denfield',
  'The title names "Denfield", which is the tune\'s other name — the title rule does not know that.',
  'unreviewed',
)
recordNonRecordingAddress(
  'https://youtu.be/LB2efUp33B0',
  'Thanksgiving',
  'The title names no tune. Not judged.',
  'unreviewed',
)

/**
 * Is this address one the repository records as NOT a recording of a tune?
 *
 * The lookup is on the address's canonical form, so a re-shared link is
 * recognised as the same address.
 *
 * An address that has not been judged (`unreviewed`) is NOT excluded: it may
 * well be a recording, and it is left alone.
 */
export function isRecordedUnusableAddress(url: string | null | undefined): boolean {
  if (!url || !url.trim()) return false
  const entry = NON_RECORDING_ADDRESSES[canonicalRecordingUrl(url)]
  if (!entry) return false
  return entry.disposition !== 'unreviewed'
}

/**
 * Resolve a stored recording URL into the URL to offer.
 *
 * This is the ONE place the rule lives. A caller that turns a stored URL
 * into a player calls it, so the sing view, the tune page, the tune list
 * and the legacy view cannot disagree about which recording plays.
 */
export function resolveRecordingUrl(
  url: string | null | undefined,
): RecordingUrlResolution {
  if (!url || !url.trim()) return { url: null, health: 'none' }
  // Only a SoundCloud URL can be played: the site's recording player is the
  // SoundCloud widget, and handing it any other URL produces the same
  // "invalid SoundCloud URL" message the change exists to remove.
  if (!SOUNDCLOUD_URL_PATTERN.test(url.trim())) return { url: null, health: 'none' }

  const key = canonicalRecordingUrl(url)

  const replacement = RECORDING_URL_REPLACEMENTS[key]
  if (replacement) {
    return {
      url: replacement.url,
      health: 'replaced',
      tune: replacement.tune,
      reason: replacement.note,
    }
  }

  const unusable = UNUSABLE_RECORDING_URLS[key]
  if (unusable) {
    return { url: null, health: 'unusable', tune: unusable.tune, reason: unusable.reason }
  }

  return { url, health: 'ok' }
}

/**
 * The recorded replacements, for the audit script.
 *
 * Exported so `scripts/check-tune-recordings.ts` can report drift — a
 * replacement that no longer resolves, or an unusable URL that now works —
 * without a second copy of the record.
 */
export function recordedRecordingEntries(): {
  replacements: { deadUrl: string; liveUrl: string; tune: string; note: string }[]
  unusable: { url: string; tune: string; reason: string }[]
  found: { tune: string; url: string; note: string }[]
  notRecordings: {
    url: string
    tune: string
    reason: string
    disposition: 'clear' | 'dead' | 'misfiled' | 'unreviewed'
  }[]
} {
  return {
    replacements: Object.entries(RECORDING_URL_REPLACEMENTS).map(([deadUrl, r]) => ({
      deadUrl,
      liveUrl: r.url,
      tune: r.tune,
      note: r.note,
    })),
    unusable: Object.entries(UNUSABLE_RECORDING_URLS).map(([url, u]) => ({
      url,
      tune: u.tune,
      reason: u.reason,
    })),
    found: Object.entries(RECORDINGS_FOUND_BY_SEARCH).map(([tune, f]) => ({
      tune,
      url: f.url,
      note: f.note,
    })),
    notRecordings: Object.entries(NON_RECORDING_ADDRESSES).map(([, n]) => ({
      url: n.url,
      tune: n.tune,
      reason: n.reason,
      disposition: n.disposition,
    })),
  }
}
