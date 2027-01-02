'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { RotateCcw } from 'lucide-react'
import { NotationRendererClient } from '@/components/notation/NotationRendererClient'
import { PsalmTopBarClient } from './PsalmTopBarClient'
import { GlassBottomBar } from './GlassBottomBar'
import { PlayMiniBarClient } from './PlayMiniBarClient'
import { PlaybackHighlightProvider } from './playback-highlight-context'
import { GearPopoverClient } from './GearPopoverClient'
import { OnboardingTourClient } from './OnboardingTourClient'
import { StanzaDotIndicator } from './StanzaDotIndicator'
import { PsalmPickerModalClient } from '@/components/PsalmPickerModalClient'
import { StanzaSelectorModal } from './StanzaSelectorModal'
import { useStanzaSelectorLauncher } from './useStanzaSelectorLauncher'
import { TunePickerDialog } from '@/components/tune-picker/TunePickerDialog'
import { useReaderLibrary } from '@/components/reader/useReaderLibrary'
import { ReaderLibraryScope } from '@/components/reader/ReaderLibraryProvider'
import { ReaderOpenWithTuneDialog } from '@/components/reader/ReaderOpenWithTuneDialog'
import type { TuneOption } from './types'
import type { AlternateTune } from '@/db/queries/tunes'
import type { TuneRow } from '@/components/TuneTable'
import type { PsalmDetail } from '@/db/queries/psalms'
import type { PsalmRow } from '@/components/PsalmListingGrid'
import type { ViewMode } from '@/components/notation/NotationRenderer'
import { buildNotationRendererProps } from '@/lib/notation-renderer-props'
import { deriveStanzaLabels } from '@/lib/stanza-verse-labels'
import { readSkipStanzaSelector } from '@/lib/stanza-selector-preference'
import {
  readLyricsSyllablesPreference,
  writeLyricsSyllablesPreference,
} from '@/lib/lyrics-syllables-preference'
import {
  STANZA_PARAM,
  VERSE_RANGE_PARAM,
  filterStanzasBySelection,
  resolveSelection,
} from '@/lib/stanza-selection'
import { setChromeHidden } from '@/lib/chrome-hidden-store'
import {
  REGION_HEIGHT_CLASS,
  REGION_HEIGHT_CLASS_MD,
  singViewRegionStyle,
} from '@/lib/sing-view-region'
import { FullscreenOverlay } from '@/components/notation/FullscreenOverlay'
import { phrasesForMeter } from '@/lib/abc-phrase-meter-map'
import { resolveStaffInlineApproved, shouldFallbackToSplit } from '@/lib/inline-staff-gating'
import { resolveAudioSources } from '@/lib/audio-sources'
import {
  recordingSourceFor,
  resolveRecordingSources,
} from '@/lib/recording-providers'
import { isIOSDevice, isStandaloneDisplayMode, isPhoneDevice } from '@/lib/device'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useSwipeGesture } from '@/hooks/useSwipeGesture'
import { toast } from 'sonner'

const STORAGE_MODE_KEY = 'psalter-score-mode'
// Tracks the last non-'lyrics' viewMode separately from STORAGE_MODE_KEY
// (which is overwritten with 'lyrics' the moment the user switches to Lyrics
// Only). GearPopover's "Music Notes" toggle reads THIS key to restore the
// exact prior Music Notes selection (e.g. staff-split) instead of always
// falling back to plain 'staff'.
const STORAGE_LAST_MUSIC_MODE_KEY = 'psalter-score-mode-last-music'
// Split-leaf (staff-split/solfege-split) + inline solfège share one stored
// size; Lyrics Only has its own — see `readStoredSize`/`activeBaseSize` below.
const STORAGE_SIZE_KEY = 'psalter-staff-size'
const STORAGE_LYRICS_SIZE_KEY = 'psalter-lyrics-size'
// Phase 20-01 (D-16): new tour flags. The three `*Done` keys gate the
// three independent OnboardingTour triggers (initial / audio-step /
// swipe-step). `handleRestartTour` clears all three so "Restart tour" in
// the gear popover re-prompts every step. The first-visit modal was
// removed in Phase 21 (D-02) — its storage key is gone and the tour now
// fires on first visit without a modal gate.
const STORAGE_TOUR_INITIAL_DONE = 'psalter.tour.initialDone'
const STORAGE_TOUR_AUDIO_STEP_DONE = 'psalter.tour.audioStepDone'
const STORAGE_TOUR_SWIPE_STEP_DONE = 'psalter.tour.swipeStepDone'
// Phase 20-02 (D-11/D-12/D-13): bottom-right play-button open/closed state +
// which audio source (MIDI vs SoundCloud) the user last selected. Both
// persist across psalm navigation (prev/next, jump, picker). audioPlayerOpen
// resets to false when LEAVING Legacy view (D-13); entering Legacy forces
// closed (D-09/D-14). STORAGE_AUDIO_SOURCE_LEGACY is the pre-Phase-20 key
// 'psalter-audio-source' that used values 'abc' | 'soundcloud'; the new
// namespace uses 'midi' | 'soundcloud' (Pitfall 1: migrate, don't duplicate).
const STORAGE_AUDIO_PLAYER_OPEN = 'psalter.audioPlayerOpen'
const STORAGE_AUDIO_LAST_SELECTED = 'psalter.audioLastSelected'
const STORAGE_AUDIO_SOURCE_LEGACY = 'psalter-audio-source'
// 2026-08-23 (row-count knob): upper bound on `rowDelta` for the Inline Staff
// A+/A− knob. 3 lets a CM stanza subdivide from 4 rows (A+0) to 7 rows (A+3),
// which is the most the dynamic solver can fill without leaving rows so sparse
// that syllables look isolated. Above 3 the per-row lyric count drops below
// ~3 syllables and the user reads "tiny islands of words" rather than phrases.
// 2026-08-25: lowered from 8 → 3 per user feedback ("let's disable after
// A+3"). Higher zoom levels produced unreadably small fonts even with the
// no-overlap cap, because the per-pair gap is huge and the cap never fires.
const MAX_ROW_DELTA = 3

interface Props {
  psalm: PsalmDetail
  currentSlug: string
  prevSlug: string | null
  nextSlug: string | null
  primaryTune: TuneOption | null
  alternateTunes: TuneOption[]
  /** @deprecated superseded by tuneTiers in Phase 11; retained for the route call sites */
  editoriallyLinkedTuneIds: number[]
  /**
   * TSEL-01/D-13: per-psalm-version Backup/Historical tune ids, fetched by the route via
   * fetchPsalmVersionTuneTiers. Undefined when there is no active psalm version — the tune switcher then
   * renders every tune in the 'other' tier.
   */
  tuneTiers?: import('@/db/queries/tunes').PsalmVersionTuneTiers
  /**
   * 2026-08-17: true tune-catalog size — alternateTunes here is already meter-scoped
   * (fetchTunesByMeter), so alternateTunes.length isn't the total the tune-picker's "filtered
   * from N" count text needs. See TuneTable's totalTuneCount doc.
   */
  totalTuneCount?: number
  meter: string | null
  stanzaMeter: string | null
  lyrics: string
  /** Plan 04.9.6-05 (D-01): canonical structured-lyrics payload for the active
   *  psalm-version. Null for the 6 quarantined rows (D-15 legacy fallback). */
  lyricsStructured: import('@/lib/lyrics-structured').StructuredLyrics | null
  psalmListRows: PsalmRow[]
  studyHref: string
  /** Verse range for individual Psalm 119 (etc) versifications, e.g. "45-85". */
  versePartLabel?: string | null
  /** Precenting mode: override left arrow href. Null = disabled, undefined = not precenting. */
  precentingPrevHref?: string | null
  /** Precenting mode: override right arrow href. Null = disabled, undefined = not precenting. */
  precentingNextHref?: string | null
  /** Precenting mode: verse range from the set item (e.g. "1-6"), shown in the topbar. */
  precentingVerseRange?: string | null
  /** For multi-version psalms (a/b), the full list of versions with slugs and current marker. */
  versionSiblings?: { slug: string; displayLabel: string; isCurrent: boolean }[]
  /**
   * Whether the active psalm-version's `psalterNumber` field contains the
   * 'Recommended' marker — see `deriveVersionSlug` in `src/lib/psalm-slugs.ts`.
   * Drives the "no tune selected yet" message when no active tune exists.
   * Default true (single-version psalms / unknown = treat as recommended,
   * keep the existing generic message).
   */
  isRecommendedVersion?: boolean
  /**
   * 2026-09-21 (m2-followups): psalm superscription / subtitle (e.g.
   * "To the chief Musician… A Song upon Alamoth") — surfaced from
   * `psalms.bibleTitle` by the /precent route's PsalmRow. Rendered in the
   * orange accent above the lyrics (lyrics-only + split-leaf + inline
   * staff digital) so it mirrors the title bar.
   */
  subtitle?: string | null
  /**
   * Issue #138: the active psalm-version's id — the versification a
   * "this tune does not fit" report would name.
   */
  psalmVersionId?: number | null
  /**
   * Issue #138: whether the "this tune does not fit" report control is
   * offered on this page. Off by default; the psalm page turns it on.
   */
  showTuneFitReport?: boolean
}

function readStoredViewMode(showLyrics: boolean): ViewMode {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_MODE_KEY) : null
    if (raw === 'staff' || raw === 'solfege' || raw === 'staff-split' || raw === 'solfege-split' || raw === 'lyrics' || raw === 'legacy') {
      if (raw === 'lyrics' && !showLyrics) return 'staff'
      return raw
    }
  } catch { /* ignore */ }
  // Phase 21 (D-01): fresh visitors default to 'legacy' (was 'staff' in
  // Phase 20). Returning visitors with a stored value already returned
  // above — this fallback is only hit for first-ever / cleared-storage.
  return 'legacy'
}

function readStoredSize(key: string): number {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null
    const n = raw ? Number(raw) : NaN
    if (Number.isFinite(n) && n >= 4 && n <= 120) return n
  } catch { /* ignore */ }
  // UI-SPEC §3 defaults: 13 mobile, 14 ≥768px
  if (typeof window !== 'undefined' && window.innerWidth < 768) return 13
  return 14
}

export function SingingView({
  psalm,
  subtitle: subtitleProp = null,
  currentSlug,
  prevSlug,
  nextSlug,
  primaryTune,
  alternateTunes,
  editoriallyLinkedTuneIds,
  tuneTiers,
  totalTuneCount,
  meter,
  stanzaMeter,
  lyrics,
  lyricsStructured,
  psalmListRows,
  studyHref,
  versePartLabel = null,
  precentingPrevHref,
  precentingNextHref,
  precentingVerseRange,
  versionSiblings,
  isRecommendedVersion = true,
  psalmVersionId = null,
  showTuneFitReport = false,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const tuneParam = searchParams?.get('tune') ?? null
  const stanzasParam = searchParams?.get(STANZA_PARAM) ?? null
  // A verse range in the address — `?verses=1-6` — is the selection's other
  // form: the daily reading plan opens a psalm on the verses of that day.
  // It is an input to the selection, not a second kind of it; the stanzas it
  // resolves to are what is in force.
  const versesParam = searchParams?.get(VERSE_RANGE_PARAM) ?? null

  // The stanza selection in force on this psalm.
  //
  // A selection is a set of stanza indices within this psalm version, carried
  // in the URL as `?stanzas=2,5`. A precenting set item's stored verse range
  // is the other source: it resolves to the stanzas it covers, which is what
  // makes the precenting set's verse range functional.
  //
  // The labels are derived from the psalm's own lyrics, so the top bar's
  // description and the selector's boxes both come from the same source.
  const stanzaLabels = useMemo(
    () => deriveStanzaLabels(lyricsStructured),
    [lyricsStructured],
  )
  // The verse range in force: the one in the address, or the precenting set
  // item's stored range. `?stanzas=` outranks both — `resolveSelection`
  // reads it first.
  const verseRangeInForce = versesParam ?? precentingVerseRange ?? null

  const stanzaSelection = useMemo(
    () =>
      resolveSelection({
        labels: stanzaLabels,
        paramValue: stanzasParam,
        verseRange: verseRangeInForce,
      }),
    [stanzaLabels, stanzasParam, verseRangeInForce],
  )

  /**
   * The label the top bar shows.
   *
   * It names the verses the selected stanzas carry, and reads `all vv.` when
   * nothing is selected. A precenting set item's stored range that resolves to
   * no stanza of this psalm — a range the psalm does not have, or one typed
   * for a different numbering — keeps its own text, so the precentor can see
   * that their range did not land rather than being told nothing is
   * selected.
   */
  const stanzaSelectionLabel = useMemo(() => {
    if (stanzaSelection.hasSelection) return stanzaSelection.description
    // A precenting set item's stored range that names no verse of this psalm
    // keeps its own text, so the precentor can see that their range did not
    // land rather than being told nothing is selected.
    if (verseRangeInForce) return `vv.${verseRangeInForce}`
    return stanzaSelection.description
  }, [stanzaSelection, verseRangeInForce])
  // The stanzas the sing view shows. With no selection in force, every
  // stanza of the psalm is shown, as before.
  const selectedLyricsStructured = useMemo(
    () =>
      lyricsStructured
        ? filterStanzasBySelection(lyricsStructured, stanzaSelection.indices)
        : null,
    [lyricsStructured, stanzaSelection.indices],
  )

  // Build whitelist for ?tune= validation — include current primary AND all alts
  const allTuneOptions = useMemo<TuneOption[]>(() => {
    const list: TuneOption[] = []
    if (primaryTune) list.push(primaryTune)
    for (const t of alternateTunes) {
      if (!primaryTune || t.id !== primaryTune.id) list.push(t)
    }
    return list
  }, [primaryTune, alternateTunes])

  const overrideTune = useMemo<TuneOption | null>(() => {
    if (!tuneParam) return null
    const asNum = Number(tuneParam)
    if (!Number.isFinite(asNum)) return null
    return allTuneOptions.find((t) => t.id === asNum) ?? null
  }, [tuneParam, allTuneOptions])

  // Issue #325 — the reader's own library: the heart, the note, the tune
  // they keep for this psalm, and the preference about how their psalms
  // open. One fetch serves the whole view — the Gear menu, the picker, the
  // hint and the question all read the same state.
  const readerLibrary = useReaderLibrary({ psalmVersionId })

  // The name the note's heading carries — the psalm's own label, so the
  // reader can tell at a glance which psalm the note is about.
  const psalmLabelForReader = currentSlug || subtitleProp || null

  // Issue #325 / #337 — the first time a reader opens a psalm they have their
  // own tune for, they are asked whether their psalms should open with their
  // own tune or with the recommended one. The dialog says it can be changed
  // in the Gear menu.
  //
  // The pairing is the one the reader had when the psalm was *opened* — not
  // the one they have just kept from the ⚙ menu. The question is about how
  // psalms open, so it is asked about opening one, not about the act of
  // keeping a tune.
  const [openWithModalOpen, setOpenWithModalOpen] = useState(false)
  // The question is asked once, and the reader's own flag says whether it
  // has been. This says which psalm it was shown for, so that moving to
  // another psalm with a pairing does not show it a second time in the same
  // sitting.
  const openWithModalShownForRef = useRef<number | null>(null)
  useEffect(() => {
    const onLoad = readerLibrary.ownTuneOnLoad
    if (!onLoad) return
    if (openWithModalShownForRef.current === onLoad.psalmVersionId) return
    if (!readerLibrary.signedIn) return
    if (!readerLibrary.state) return
    if (readerLibrary.state.settings.seenOpenModal) return
    openWithModalShownForRef.current = onLoad.psalmVersionId
    setOpenWithModalOpen(true)
  }, [
    readerLibrary.signedIn,
    readerLibrary.ownTuneOnLoad,
    readerLibrary.state?.settings.seenOpenModal,
  ])

  // The tune the reader keeps for this psalm versification, if it is one
  // of the tunes this page can play.
  const ownTuneOption = useMemo<TuneOption | null>(() => {
    const ownId = readerLibrary.state?.ownTuneId ?? null
    if (ownId == null) return null
    return allTuneOptions.find((t) => t.id === ownId) ?? null
  }, [readerLibrary.state?.ownTuneId, allTuneOptions])

  // The reader's answer to "open psalms with my own tune, or with the
  // recommended one?". Until they have answered, the recommended tune is
  // what plays.
  const preferOwnTune = readerLibrary.state?.settings.preferOwnTune ?? false

  // An explicit `?tune=` in the address always wins: the reader asked for
  // that tune, so it plays. Otherwise their own tune plays when they have
  // asked for that and this page can play it.
  const activeTune: TuneOption | null =
    overrideTune ?? (preferOwnTune ? ownTuneOption : null) ?? primaryTune

  // Plan 04.9.15-04 (MOBILE-08): explicit-approval gate for inline Staff —
  // derived from the active tune's latest tuneMelismaDecisions.status.
  const staffInlineApproved = resolveStaffInlineApproved(activeTune?.melismaStatus ?? null)

  // 260712-tmm bug (b): page arrays now travel WITH each tune (server-derived
  // in fetchTunesByMeter / page.tsx builders), so a client-side tune switch
  // always reflects the ACTIVE tune's own arrays instead of stale page props.
  const activeStaffPages = activeTune?.staffPages ?? []
  const activeSolfegePages = activeTune?.solfegePages ?? []

  // Bugs 2 & 3 (quick task 260717-mwv): hasAnyNotation distinguishes "tune
  // has zero staff/solfège notation in any form" (force Lyrics Only, Bug 3)
  // from "no tune is active at all" (Bug 2's "not recommended" messaging).
  const staffAvailable = !!(activeTune?.abcNotation || activeTune?.abcSatb)
  const solfegeSplitAvailable = !!(activeTune?.solfegeJpgUrl || activeSolfegePages.length > 0)
  const hasAnyNotation = staffAvailable || solfegeSplitAvailable

  // ViewMode + baseSize state (owned here; passed controlled to NotationRenderer)
  const showLyrics = !!lyrics
  // Phase 21 (D-01): default for fresh visitors is 'legacy' — returning
  // visitors get their stored mode via the hydrate effect below.
  const [viewMode, setViewMode] = useState<ViewMode>('legacy')
  // Quick task 260822-di9: voluntary "view the original scan" swap. Separate
  // from viewMode's staff-split/solfege-split states ON PURPOSE — those encode
  // LAYOUT and, via shouldFallbackToSplit, the MOBILE-08 approval gate, which
  // is a forced fallback, not a user preference. This boolean is the user's own
  // choice to look at the scan of a tune whose digital rendering is working fine.
  const [showOriginal, setShowOriginal] = useState(false)
  const isStaffMode = viewMode === 'staff' || viewMode === 'staff-split'
  // Leaving Staff (to Lyrics/Solfège) or switching tune invalidates the choice —
  // the scan belongs to the tune and only renders in the staff branch.
  useEffect(() => {
    setShowOriginal(false)
  }, [activeTune?.id, isStaffMode])
  // `baseSize` = solfège (inline) + both split-leaf modes (staff-split,
  // solfege-split); `lyricsBaseSize` = Lyrics Only, stored separately so
  // zooming one doesn't affect the other. `activeBaseSize` below picks
  // whichever applies to the current viewMode.
  const [baseSize, setBaseSize] = useState<number>(18)
  const [lyricsBaseSize, setLyricsBaseSize] = useState<number>(14)
  // 2026-12-23 (#309): whether the lyrics print the syllable split
  // ("shep-herd"). Off until the visitor turns it on in the settings menu,
  // and remembered on their own device.
  const [lyricsSyllables, setLyricsSyllables] = useState<boolean>(false)
  // 2026-12-23 (#309): the inline views (the inline staff and the inline
  // solfege) are not offered the syllable split — the inline staff already
  // prints the syllables under the notes — so the control does nothing
  // there. The choice itself is remembered across views; what the inline
  // views print is not changed by it.
  const inlineNotation = viewMode === 'staff' || viewMode === 'solfege'
  // 2026-08-23 (row-count knob): A+/A− in Inline Staff mode drives THIS state
  // directly — it sets the row COUNT (added to the meter baseline) rather than
  // font size. The dynamic lyric solver then picks the largest viable font
  // per row. Meter baseline (e.g. 4 for CM/LM/SM) is enforced as the floor;
  // A− disables when rowDelta hits 0. Other view modes ignore this state.
  const [rowDelta, setRowDelta] = useState<number>(0)
  // 04.9.15-02: notationBaseSize is a SECOND, independent size state driving
  // ONLY the chromeless inline-Staff abcjs scale (via computeNotationScale).
  // It is seeded at the pre-existing inline-Staff mobile default (13, matches
  // NotationRenderer's MOBILE_DEFAULT_SIZE_CHROMELESS) and is driven EXCLUSIVELY
  // by the viewport-resize proportional-zoom heuristic below — never by A+/A−
  // button presses. `baseSize` (above) is now lyric-only: driven ONLY by A+/A−.
  const [notationBaseSize, setNotationBaseSize] = useState<number>(13)
  const [mounted, setMounted] = useState(false)
  // Phase 20-02 (D-05/D-12/D-13): audio persistence state. audioPlayerOpen is
  // the bottom-right Play button's open/closed state — replaces the legacy
  // play/pause semantics (D-05). It persists across psalm navigation; the
  // open state resets to closed when leaving Legacy view (D-13).
  //
  // 2026-12-15 (singing/audio-sources): the sibling `audioLastSelected`
  // state is GONE. It defaulted to 'midi' and was written to
  // `psalter.audioLastSelected` on every psalm page load, which made the
  // site's DEFAULT look like a choice the visitor had made — and, because
  // the rule can now withhold the digital source, that default surfaced as
  // "the piano isn't available" on every tune whose notation is not
  // approved. The key now means one thing only: the source the visitor
  // explicitly chose. PlayMiniBar owns it (it is the only component that
  // offers the choice); this view only migrates the legacy key.
  const [audioPlayerOpen, setAudioPlayerOpen] = useState(false)

  // 04.9.4-03: Proportional zoom heuristic — refs avoid stale closures in the
  // debounced resize handler. `referenceWidthRef` tracks the viewport width at
  // the moment of the last manual A+/A− override (or initial mount).
  // 04.9.15-02: this reference width now belongs to the NOTATION heuristic
  // (notationBaseSize), not the lyric baseSize — see handleBaseSizeChange below.
  const referenceWidthRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerWidth : 375
  )
  const baseSizeRef = useRef<number>(baseSize)
  const notationBaseSizeRef = useRef<number>(notationBaseSize)

  // Checkpoint round 4 (item 3 refinement): tracks whether the user's
  // most-recently-used view mode (BEFORE the current transition) was a Music
  // Notes mode (not Lyrics Only) — decides whether the zero-notation
  // auto-toast below should fire. Two distinct "before" signals feed it:
  //   - Seeded from the PERSISTED localStorage preference in the
  //     mount-hydration effect below, which is the only reliable source at
  //     that exact moment (that same effect may itself force viewMode to
  //     'lyrics' for a zero-notation tune, which would otherwise clobber the
  //     signal before anything else gets to read it).
  //   - Kept in sync afterward by the small effect further below, which only
  //     updates it while hasAnyNotation is true (i.e. only ever records a
  //     GENUINE, non-forced viewMode as "the last real preference").
  const wasMusicNotesBeforeRef = useRef<boolean>(false)
  // #137: the visitor's own Lyrics Only preference (seeded on mount).
  const lyricsOnlyPreferredRef = useRef<boolean>(false)

  // Hydrate from localStorage AFTER first paint to avoid SSR mismatch — this
  // component itself is server-rendered (the notation child is dynamic ssr:false).
  // Runs ONCE on mount; we don't want re-hydration to clobber the user's
  // in-memory viewMode when showLyrics flips. (WR-01)
  useEffect(() => {
    const stored = readStoredViewMode(showLyrics)
    wasMusicNotesBeforeRef.current = stored !== 'lyrics'
    // #137: whether the visitor's OWN preference is the words alone. This is
    // the exception to the proactive tune picker: a psalm with no default
    // tune is forced into Lyrics Only by the no-notation fallback, and that
    // forced mode must not be mistaken for the visitor asking for it.
    lyricsOnlyPreferredRef.current = stored === 'lyrics'
    // Bug 3 (260717-mwv): never restore a stored Staff/Split preference for a
    // tune with no notation at all — the forced-Lyrics-Only effect below
    // would immediately override it anyway, but this avoids a flash of a
    // broken Split-Leaf view before that effect fires.
    setViewMode(hasAnyNotation ? stored : 'lyrics')
    setBaseSize(readStoredSize(STORAGE_SIZE_KEY))
    setLyricsBaseSize(readStoredSize(STORAGE_LYRICS_SIZE_KEY))
    setLyricsSyllables(readLyricsSyllablesPreference())
    setMounted(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Phase 20-02 (D-11, Pitfall 1): audio persistence hydrate. Runs AFTER the
  // mount effect above so the `mounted` flag is already true; this effect's
  // `[mounted]` dependency triggers it on the next tick. Reads the legacy
  // `psalter-audio-source` key and, when the canonical
  // `psalter.audioLastSelected` key is absent, migrates it ('abc' → 'midi',
  // 'soundcloud' stays) and removes the old one. `audioPlayerOpen` reads the
  // new boolean key directly.
  useEffect(() => {
    if (!mounted) return
    try {
      const oldRaw = localStorage.getItem(STORAGE_AUDIO_SOURCE_LEGACY)
      const newRaw = localStorage.getItem(STORAGE_AUDIO_LAST_SELECTED)
      if (newRaw !== 'midi' && newRaw !== 'soundcloud' && (oldRaw === 'abc' || oldRaw === 'soundcloud')) {
        // Migrate the legacy key. This is a past EXPLICIT choice, so it is
        // worth keeping: the new key means "the source the visitor chose",
        // and a value nobody chose must not be written there.
        const resolved = oldRaw === 'abc' ? 'midi' : 'soundcloud'
        localStorage.setItem(STORAGE_AUDIO_LAST_SELECTED, resolved)
        localStorage.removeItem(STORAGE_AUDIO_SOURCE_LEGACY)
      }
      setAudioPlayerOpen(localStorage.getItem(STORAGE_AUDIO_PLAYER_OPEN) === 'true')
    } catch { /* ignore */ }
  }, [mounted])

  // Phase 21 (D-03): audio player UI restore. The hydrate effect above reads
  // `psalter.audioPlayerOpen` into the `audioPlayerOpen` state, but
  // `PlayMiniBar.tsx:220` returns `null` whenever the `mounted` prop is
  // false — and `miniBarMounted` / `miniBarVisible` are never seeded from the
  // hydrated value. Without this effect, a user who previously had the player
  // open sees the bottom-right icon flip to inverted colours on the next
  // psalm, but the PlayMiniBar player UI itself never renders.
  //
  // The `audioRestoreAppliedRef` guard ensures this runs ONCE post-mount —
  // subsequent re-runs (driven by the user's own toggles via
  // `handlePlayToggle`) must NOT clobber their in-memory state.
  //
  // We deliberately read localStorage DIRECTLY here instead of using the
  // hydrated `audioPlayerOpen` state: the audio-hydrate effect above and this
  // effect both run in the same effect phase, and React's effect order isn't
  // guaranteed to give us the freshly-hydrated value before our ref guard
  // latches. Reading localStorage again is cheap (single useEffect call) and
  // guarantees we see the same value the hydrate effect did.
  const audioRestoreAppliedRef = useRef<boolean>(false)
  useEffect(() => {
    if (!mounted) return
    if (audioRestoreAppliedRef.current) return
    audioRestoreAppliedRef.current = true
    let storedOpen = false
    try {
      storedOpen = localStorage.getItem(STORAGE_AUDIO_PLAYER_OPEN) === 'true'
    } catch { /* ignore */ }
    setMiniBarMounted(storedOpen)
    // Phase 21 fqz2: `miniBarVisible` now mirrors `storedOpen` directly.
    // The D-03-era gate `storedOpen && hadLastSelected` was meant to hide
    // the popup for users who opened the player without selecting a source,
    // but in practice it left the popup invisible across psalm navigation
    // even for users who had the player fully open — the play button was
    // correctly inverted (miniBarMounted=true) but the popup itself
    // (miniBarVisible=false) didn't render until the user tapped the
    // play button twice (close then open). The PlayMiniBar already
    // handles the no-source case by rendering a "Loading recording…"
    // placeholder or a default MIDI piano when hasAbc is true, so the
    // user always sees something inside the bar.
    setMiniBarVisible(storedOpen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted])

  // Keeps wasMusicNotesBeforeRef in sync for LATER (mid-session) tune
  // switches into a zero-notation tune — see the ref's declaration above for
  // the full rationale. Deliberately excludes updates while hasAnyNotation is
  // false so a forced 'lyrics' state is never mistaken for a real preference.
  useEffect(() => {
    if (!mounted) return
    if (!hasAnyNotation) return
    wasMusicNotesBeforeRef.current = viewMode !== 'lyrics'
  }, [viewMode, hasAnyNotation, mounted])

  // Fallback: if showLyrics flips off while user is in 'lyrics' mode, drop to staff.
  useEffect(() => {
    if (mounted && !showLyrics && viewMode === 'lyrics') setViewMode('staff')
  }, [showLyrics, viewMode, mounted])

  // Item 2a (260717-mwv checkpoint round 1): no tune is active at all on a
  // non-recommended versification (e.g. Ps 45a) — real lyrics render in
  // Lyrics Only mode by default (see the top-level render below), but we
  // still surface the "not recommended" context as a one-time toast rather
  // than blocking the actual lyrics content behind a message.
  const notRecommendedToastShownRef = useRef(false)
  useEffect(() => {
    if (!mounted) return
    if (activeTune) return
    if (isRecommendedVersion) return
    if (notRecommendedToastShownRef.current) return
    notRecommendedToastShownRef.current = true
    toast('Please select a tune. Note that this versification of this psalm is not recommended.')
  }, [mounted, activeTune, isRecommendedVersion])

  // Plan 04.9.15-04 (MOBILE-08): if navigation (next/prev psalm, tune switch,
  // or a stale localStorage restore) lands the user in inline Staff on a
  // non-approved tune, fall back to Split-Leaf and surface the locked toast.
  // Guarded by a ref keyed to the active tune id so the toast fires once per
  // transition into this state, not on every render while it persists.
  const lastFallbackTuneIdRef = useRef<number | null>(null)
  useEffect(() => {
    if (!mounted) return
    // Bug 3 (260717-mwv): a tune with no notation at all takes the dedicated
    // forced-Lyrics-Only effect below instead — Split-Leaf would have
    // nothing to render.
    if (!hasAnyNotation) return
    if (!shouldFallbackToSplit({ viewMode, staffInlineApproved })) return
    if (lastFallbackTuneIdRef.current === (activeTune?.id ?? null)) return
    lastFallbackTuneIdRef.current = activeTune?.id ?? null
    setViewMode('staff-split')
    toast('Inline Staff not available for this tune — showing Split-Leaf. Pick a different view in Settings.')
  }, [activeTune, staffInlineApproved, viewMode, mounted, hasAnyNotation])

  // Bug 3 (260717-mwv): a tune with NO notation source at all (no staff
  // ABC/JPG, no solfège JPG in any form) must force Lyrics Only rather than
  // the above effect's Split-Leaf fallback, which would render a blank
  // notation slot. Guarded by a tune-id ref (same pattern as
  // lastFallbackTuneIdRef) so it only fires once per transition.
  //
  // Checkpoint round 1 (item 3a) removed this toast on load/tune-switch;
  // checkpoint round 2 (item 3, REVERSAL) restored it unconditionally;
  // checkpoint round 4 (item 3 refinement) narrowed it further — only
  // auto-show it if the user's most-recently-used view mode (before this
  // transition — see wasMusicNotesBeforeRef above) was a Music Notes mode.
  // If they were already in Lyrics Only, they weren't expecting notation, so
  // there's nothing to explain. The tap-triggered message in GearPopover's
  // musicNotesBlocked handling always fires regardless of this check.
  const lastNoNotationTuneIdRef = useRef<number | null>(null)
  useEffect(() => {
    if (!mounted) return
    if (hasAnyNotation) return
    if (lastNoNotationTuneIdRef.current === (activeTune?.id ?? null)) return
    lastNoNotationTuneIdRef.current = activeTune?.id ?? null
    setViewMode('lyrics')
    if (wasMusicNotesBeforeRef.current) {
      toast('No staff or solfège notation available for this tune — showing Lyrics Only. Audio may still be available via Play.')
    }
  }, [activeTune, hasAnyNotation, mounted])

  // Persist (skip pre-mount window so we don't clobber storage with defaults)
  useEffect(() => {
    if (!mounted) return
    try { localStorage.setItem(STORAGE_MODE_KEY, viewMode) } catch { /* ignore */ }
  }, [viewMode, mounted])
  useEffect(() => {
    if (!mounted) return
    if (viewMode === 'lyrics') return
    try { localStorage.setItem(STORAGE_LAST_MUSIC_MODE_KEY, viewMode) } catch { /* ignore */ }
  }, [viewMode, mounted])
  useEffect(() => {
    if (!mounted) return
    try { localStorage.setItem(STORAGE_SIZE_KEY, String(baseSize)) } catch { /* ignore */ }
  }, [baseSize, mounted])
  useEffect(() => {
    if (!mounted) return
    try { localStorage.setItem(STORAGE_LYRICS_SIZE_KEY, String(lyricsBaseSize)) } catch { /* ignore */ }
  }, [lyricsBaseSize, mounted])
  // 2026-12-23 (#309): the syllable split in the lyrics is remembered on the
  // visitor's own device, like the view mode and the sizes.
  useEffect(() => {
    if (!mounted) return
    writeLyricsSyllablesPreference(lyricsSyllables)
  }, [lyricsSyllables, mounted])
  // Phase 20-02 (D-12): audio persistence. Both keys persist across psalm
  // navigation (prev/next, jump, picker). audioPlayerOpen is gated by the
  // `mounted` flag to prevent stale-snapshot writes during SSR/initial render;
  // a separate reset effect below handles the viewMode-driven reset on Legacy
  // exit (D-13) so it can't be clobbered here.
  // Phase 21 fqz2 (fix 3): `audioPlayerOpen` is persisted inside
  // `handlePlayToggle` and the prevViewModeRef effect below — the places
  // that actually mutate it from a user-driven action. A separate
  // [audioPlayerOpen, mounted]-watching persist effect ran on first mount
  // with `audioPlayerOpen` still at its initial `false` value (setState is
  // async, so the audio-hydrate effect's queued `setAudioPlayerOpen(true)`
  // hadn't been committed yet), clobbered localStorage to "false", and
  // made the next mount's restore look like nothing happened. Moving the
  // persist to the action sites removes the race entirely.
  // 04.9.4-03: Keep baseSizeRef in sync with state so the resize handler always
  // reads the latest value without re-binding listeners.
  useEffect(() => {
    baseSizeRef.current = baseSize
  }, [baseSize])
  // 04.9.15-02: Keep notationBaseSizeRef in sync — mirrors the baseSizeRef
  // pattern above, but for the notation-only viewport-resize heuristic.
  useEffect(() => {
    notationBaseSizeRef.current = notationBaseSize
  }, [notationBaseSize])

  // When switching to lyrics-only, auto-close the mini-bar and reset playback.
  // Split-leaf and solfege modes still use the abcjs synth, so the mini-bar stays.
  const prevViewModeRef = useRef<ViewMode>(viewMode)
  // Phase 21 fqz2 (fix 3): see the prevViewModeRef effect below — used to
  // suppress the D-13 reset on the initial viewMode hydration.
  const viewModeHydratedRef = useRef<boolean>(false)
  useEffect(() => {
    const prev = prevViewModeRef.current
    prevViewModeRef.current = viewMode
    if (prev === viewMode) return
    // Phase 21 fqz2 (fix 3) plus regression patch: skip ALL three reset
    // branches (lyrics auto-close + Legacy D-13 enter + Legacy D-13 leave)
    // on the initial viewMode hydration. The viewMode hydrate below sets
    // viewMode from its default `'legacy'` to whatever the user last stored
    // — without this guard, the prev/current diff looks like a real
    // user-driven transition and clobbers the in-memory audioPlayerOpen /
    // miniBarVisible state to "false", which makes the popup silently
    // disappear on every fresh page load for users whose stored view is
    // `'lyrics'` (the bottom-right play button stays inverted because
    // audioPlayerOpen is hydrated separately by the audio-hydrate effect,
    // but PlayMiniBar's `visible` prop = miniBarVisible collapses to false,
    // requiring a second tap to actually reopen the popup — the "tap twice"
    // symptom). The ref latches on the first effect run so only real
    // user-driven viewMode changes trigger any of the resets below.
    if (!viewModeHydratedRef.current) {
      viewModeHydratedRef.current = true
      return
    }
    if (viewMode === 'lyrics') {
      setIsPlaying(false)
      setMiniBarVisible(false)
    }
    // Phase 20-02 (D-09/D-13/D-14): Legacy view is the only view-mode
    // transition that stops audio playback (D-14). Other view switches keep
    // audio playing across the chrome change (audio continues; only the
    // visible chrome differs — D-09). When LEAVING Legacy, reset
    // audioPlayerOpen to closed (D-13) so the user must re-open the bottom-
    // right play button on return.
    if (viewMode === 'legacy' && prev !== 'legacy') {
      setIsPlaying(false)
      setAudioPlayerOpen(false)
      setMiniBarVisible(false)
      // Phase 21 fqz2 (fix 3): persist the closed state so a return-from-Legacy
      // navigation doesn't re-open the player.
      try { localStorage.setItem(STORAGE_AUDIO_PLAYER_OPEN, 'false') } catch { /* ignore */ }
    } else if (viewMode !== 'legacy' && prev === 'legacy') {
      setAudioPlayerOpen(false)
      // Phase 21 fqz2 (fix 3): same persist-on-action pattern.
      try { localStorage.setItem(STORAGE_AUDIO_PLAYER_OPEN, 'false') } catch { /* ignore */ }
    }
  }, [viewMode])

  // 04.9.4-03: Proportional zoom heuristic.
  // On viewport width change (resize / orientation flip / visualViewport),
  // recompute notationBaseSize as clamp(current * newWidth / refWidth, 8, 40).
  // Debounced 150ms; ignores deltas < 8px to suppress mobile URL-bar churn.
  // 04.9.15-02: REPURPOSED from driving `baseSize` to driving `notationBaseSize`
  // — the lyric-only baseSize is no longer touched by viewport resize, only by
  // A+/A−. This keeps the inline-Staff notation rescaling on resize/orientation
  // change exactly as before, decoupled only from the A+/A− lyric control.
  useEffect(() => {
    if (typeof window === 'undefined') return
    // Replace the SSR fallback (375) with the real viewport width post-hydration.
    referenceWidthRef.current = window.innerWidth

    let timeoutId: ReturnType<typeof setTimeout> | null = null
    const handler = () => {
      if (timeoutId) clearTimeout(timeoutId)
      timeoutId = setTimeout(() => {
        const newWidth = window.innerWidth
        const refWidth = referenceWidthRef.current
        if (refWidth <= 0) {
          referenceWidthRef.current = newWidth
          return
        }
        if (Math.abs(newWidth - refWidth) < 8) return
        const current = notationBaseSizeRef.current
        const computed = current * (newWidth / refWidth)
        const clamped = Math.max(8, Math.min(40, computed))
        const rounded = Math.round(clamped)
        referenceWidthRef.current = newWidth
        if (rounded !== current) {
          setNotationBaseSize(rounded)
        }
      }, 150)
    }
    window.addEventListener('resize', handler)
    window.addEventListener('orientationchange', handler)
    window.visualViewport?.addEventListener('resize', handler)
    return () => {
      if (timeoutId) clearTimeout(timeoutId)
      window.removeEventListener('resize', handler)
      window.removeEventListener('orientationchange', handler)
      window.visualViewport?.removeEventListener('resize', handler)
    }
  }, [])

  // Best-effort portrait lock — the singing view's landscape layout is
  // unusable (chromeless notation was never designed for it), so we try to
  // keep the device pinned to portrait. Works on some Android Chrome
  // versions; silently no-ops on iOS Safari, which doesn't expose the API.
  useEffect(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(screen.orientation as any)?.lock?.('portrait')?.catch?.(() => {})
    } catch { /* ignore */ }

    return () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(screen.orientation as any)?.unlock?.()
      } catch { /* ignore */ }
    }
  }, [])

  // iOS Safari never exposes screen.orientation.lock, so the lock above is a
  // no-op there. But landscape is only actually broken in a plain browser
  // tab — once "Added to Home Screen" as a standalone PWA, iOS renders the
  // singing view fine in landscape. Gate a blocking rotate-prompt overlay to
  // exactly that unsupported case: iOS + browser tab + phone-width landscape.
  // (iPad landscape is intentionally excluded — max-width below is narrower
  // than any iPad's landscape viewport.)
  const [blockLandscapeOnIOS, setBlockLandscapeOnIOS] = useState(false)
  useEffect(() => {
    setBlockLandscapeOnIOS(isIOSDevice() && !isStandaloneDisplayMode())
  }, [])
  const isPhoneLandscape = useMediaQuery('(orientation: landscape) and (max-width: 926px)')
  const showRotatePrompt = blockLandscapeOnIOS && isPhoneLandscape

  // Phones (not tablets) get the chrome bars hidden immediately on rotating
  // into a landscape that's actually supported (i.e. not blocked above),
  // rather than only via the scroll-driven hide below — landscape has too
  // little vertical room to spare on the bars regardless of scroll position.
  // They come back only on rotating back to portrait (see the merge into the
  // scroll-hide effect below), not via scroll-up — landscape has no "reveal"
  // gesture, by design.
  const [isPhone, setIsPhone] = useState(false)
  useEffect(() => {
    setIsPhone(isPhoneDevice())
  }, [])
  const isLandscapeOrientation = useMediaQuery('(orientation: landscape)')
  const phoneLandscapeChromeHide = isPhone && isLandscapeOrientation && !showRotatePrompt

  // MOBILE-10: SSR-safe touch-capability detection (mirrors isPhone above) —
  // read in a mount-only effect, never in the render body, so the first
  // client render matches SSR output (false) and no hydration mismatch
  // occurs. Combined with totalStanzas > 1 below (render-body derivation,
  // no window/navigator access there).
  const [isTouchDevice, setIsTouchDevice] = useState(false)
  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0)
  }, [])

  // 04.9.15-02: A+/A− now drives ONLY the lyric-only baseSize. It no longer
  // resets referenceWidthRef — that ref belongs exclusively to the
  // notationBaseSize resize heuristic above, and a lyric-only A+/A− press
  // must not perturb the notation scale's resize reference.
  // 2026-08-23 (row-count knob): in Inline Staff mode, A+/A− does NOT change
  // font size at all — it increases/decreases `rowDelta`, which lifts the
  // staff into additional sub-staves so each sub-stave has more horizontal
  // room. The dynamic lyric solver then picks the largest font that fits.
  // Other chromeless modes (Solfège, staff-split, solfege-split) still drive
  // baseSize as before.
  //
  // GlassBottomBar sends `meterMin + rowDelta` (absolute total row count) —
  // we convert to a delta by subtracting the meter minimum so the parent's
  // `rowDelta` state tracks the OFFSET from baseline, not the total. This
  // keeps NotationRenderer's `phraseSubdivisionsFor(i)` distribution logic
  // (round-robin from the last phrase) operating on a clean delta.
  const handleBaseSizeChange = useCallback((newValue: number) => {
    if (viewMode === 'lyrics') {
      setLyricsBaseSize(newValue)
    } else if (viewMode === 'staff') {
      const min = phrasesForMeter(activeTune?.meter ?? null)
      const maxTotal = min + MAX_ROW_DELTA
      const clampedTotal = Math.max(min, Math.min(maxTotal, newValue))
      setRowDelta(clampedTotal - min)
    } else {
      setBaseSize(newValue)
    }
  }, [viewMode, activeTune?.meter])

  // 2026-08-23 (row-count knob): snap rowDelta back to the meter baseline when
  // leaving Inline Staff mode so the next entry into Staff starts from 0
  // (otherwise the user could switch to Lyrics, then back to Staff, and find
  // their prior A+ subdivision silently re-applied — confusing).
  useEffect(() => {
    if (viewMode !== 'staff' && rowDelta !== 0) setRowDelta(0)
  }, [viewMode, rowDelta])

  // The size that drives A+/A− for the current view:
  //   - Lyrics Only: its own `lyricsBaseSize` bucket (separate from music so
  //     users can tune each independently).
  //   - Everything else (Inline Staff, Solfège, both split-leaf modes):
  //     shares `baseSize`. A+/A− drives the lyric MIN/POST_BUMP window in
  //     Inline Staff (via AbcPlayer's dynamic solver) and the
  //     --staff-base-size CSS var in the other modes (via NotationRenderer).
  // The notation scale itself stays decoupled — computeNotationScale reads
  // `notationBaseSize` (viewport-resize-driven) for chromeless inline Staff,
  // so A+/A− only resizes text, never the staff glyphs.
  const activeBaseSize = viewMode === 'lyrics' ? lyricsBaseSize : baseSize
  // Quick task 260822-di9: stanza pagination is meaningless while the scanned
  // original is displayed (NotationRenderer's own pagination row already
  // hides for exactly this reason — see its `showPagination` derivation).
  const staffPaginationActive = viewMode === 'staff' && !showOriginal

  // Sheet open state
  const [psalmSelectorOpen, setPsalmSelectorOpen] = useState(false)
  const [stanzaSelectorOpen, setStanzaSelectorOpen] = useState(false)
  const [tuneSwitcherOpen, setTuneSwitcherOpen] = useState(false)

  /**
   * Choosing stanzas for the psalm being shown.
   *
   * The selection is carried in the URL as `?stanzas=`, so it survives a
   * reload, can be shared, and belongs to the visit rather than to the psalm.
   * Choosing "all" removes the parameter.
   *
   * A verse range in the address — `?verses=1-6`, which the daily reading
   * plan uses — is *dropped* when the visitor chooses: the choice is theirs
   * now, and the day's suggestion has done its job. Leaving it in the
   * address would leave two things in it, of which only one would be in
   * force.
   */
  const handleStanzaConfirm = useCallback(
    (selection: number[] | null) => {
      const params = new URLSearchParams(searchParams?.toString() ?? '')
      if (selection && selection.length > 0) {
        params.set(STANZA_PARAM, selection.join(','))
      } else {
        params.delete(STANZA_PARAM)
      }
      params.delete(VERSE_RANGE_PARAM)
      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname)
    },
    [pathname, router, searchParams],
  )

  const stanzaLauncher = useStanzaSelectorLauncher({
    onChosen: (target, selection) => {
      const query = selection && selection.length > 0 ? `?stanzas=${selection.join(',')}` : ''
      router.push(`/psalms/${target.slug}${query}`)
    },
  })

  /**
   * The sing view's own psalm picker: choosing a psalm there opens the
   * Stanza Selector for it first, so the visitor chooses the stanzas the same
   * way as from the listing.
   */
  const handlePickerNavigate = useCallback(
    (p: PsalmRow) => {
      setPsalmSelectorOpen(false)
      // A visitor who has chosen to skip the selector gets the psalm
      // directly, from the picker as well as from the listing.
      if (readSkipStanzaSelector()) {
        router.push(`/psalms/${p.slug}`)
        return
      }
      stanzaLauncher.openFor(p)
    },
    [stanzaLauncher, router],
  )
  // 260717-mwv checkpoint round 1 (items 2b/2c): when the user tries to open
  // Music Notes or Play with no active tune, we proactively open the tune
  // switcher instead of showing a dead-end message. This tracks WHY it was
  // opened so the post-selection effect below can route correctly: picking a
  // tune from the "Music Notes" path loads INLINE Staff; picking one from the
  // "Play" path stays in Lyrics Only and opens the Play panel.
  const [pendingTuneIntent, setPendingTuneIntent] = useState<'music-notes' | 'play' | 'keep-tune' | null>(null)

  // 04.9.4-02 lifted state: audio + gear drawer + stanza indicator
  const [isPlaying, setIsPlaying] = useState(false)
  // Note: audioPlayerOpen + audioLastSelected are declared near the
  // top of the component (before the hydrate + persist effects) so they
  // can be referenced by useEffect closures below.
  const [gearOpen, setGearOpen] = useState(false)
  const [miniBarMounted, setMiniBarMounted] = useState(false)
  const [miniBarVisible, setMiniBarVisible] = useState(false)
  // Task 3 (04.9.14-03): scroll-driven auto-hide, kept separate from the
  // user's manual visibility toggle (collapse button / play state) so a
  // manual collapse is NOT undone by scrolling up — see effective visibility
  // derivation below.
  const [miniBarAutoHidden, setMiniBarAutoHidden] = useState(false)
  // Task 4 (04.9.14-03): actual rendered height of PlayMiniBar, reported via
  // ResizeObserver — used to reserve exact bottom padding in the scrollable
  // notation region (0 when the bar isn't effectively visible).
  const [miniBarHeight, setMiniBarHeight] = useState(0)
  const [currentStanza, setCurrentStanza] = useState<number | null>(null)
  const [totalStanzas, setTotalStanzas] = useState<number | null>(null)
  const [stanzaPage, setStanzaPage] = useState<number>(1)
  const [tourKey, setTourKey] = useState<number>(0)

  // Task 3 (04.9.14-01): scroll-hide navigation state + ref. See the effect
  // below (after `abc` is derived) for the scroll-listener wiring.
  const mainRef = useRef<HTMLElement | null>(null)
  const [topBarHidden, setTopBarHidden] = useState(false)
  const [bottomBarHidden, setBottomBarHidden] = useState(false)
  // Fullscreen overlay state — toggled by the bottom-bar fullscreen button.
  // Hides all chrome (top bar, bottom bar, header) and renders just the
  // notation+lyrics, with an "Exit fullscreen" affordance in the overlay's
  // own top bar.
  const [isFullscreen, setIsFullscreen] = useState(false)

  const handleRestartTour = useCallback(() => {
    try {
      localStorage.removeItem('psalter_tour_v1')
      // Task 5 (04.9.14-01): tour version bumped to v2 (scroll-hide steps
      // added) — clear both keys so restart works regardless of which
      // version a given browser last completed.
      localStorage.removeItem('psalter_tour_v2')
      // 04.9.15.1-03: bumped v2 → v3 (swipe step added) — clear the current
      // key too, same precedent, so "Restart tour" keeps working.
      localStorage.removeItem('psalter_tour_v3')
      // Phase 20-01 (D-16, Pitfall 5): the new tour has 3 keys
      // (psalter.tour.{initial,audioStep,swipeStep}Done). Without extension,
      // "Restart tour" wouldn't re-trigger the audio or swipe steps.
      // (Phase 21 D-02: the first-visit modal is gone — no modal key to clear.)
      localStorage.removeItem(STORAGE_TOUR_INITIAL_DONE)
      localStorage.removeItem(STORAGE_TOUR_AUDIO_STEP_DONE)
      localStorage.removeItem(STORAGE_TOUR_SWIPE_STEP_DONE)
    } catch {
      /* ignore */
    }
    // The 3 tour flags live in OnboardingTour's own state — bumping
    // tourKey forces a remount so it re-hydrates from the cleared keys.
    setTourKey((k) => k + 1)
  }, [])

  const handleStanzaChange = useCallback((current: number, total: number) => {
    setCurrentStanza(current)
    setTotalStanzas(total)
    setStanzaPage(current)
  }, [])

  // Checkpoint round 3 (post-commit slide/fade stanza transition): tracks
  // WHICH direction the most recent handleStanzaNext/handleStanzaPrev call
  // was, so the animation effect below (keyed on stanzaPage) knows which way
  // to slide from. Set INSIDE the handler, read+cleared inside the effect —
  // deliberately NOT derived by diffing old/new stanzaPage in the effect
  // itself (avoids off-by-one edge cases at the first/last page, where the
  // clamped setStanzaPage updater may be a no-op and never actually change
  // stanzaPage). Left null (no animation) for any stanzaPage change that
  // did NOT originate from these two handlers — e.g. NotationRenderer's
  // onStanzaChange sync-back on tune switch, or its own auto-advance during
  // synth playback (both call setStanzaPage directly, bypassing these
  // handlers) — matching the requested scope (swipe + bottom-bar buttons
  // only, both of which route through these same two handlers).
  const stanzaAnimDirectionRef = useRef<'next' | 'prev' | null>(null)

  const handleStanzaPrev = useCallback(() => {
    stanzaAnimDirectionRef.current = 'prev'
    setStanzaPage((p) => Math.max(1, p - 1))
  }, [])
  const handleStanzaNext = useCallback(() => {
    stanzaAnimDirectionRef.current = 'next'
    setStanzaPage((p) => (totalStanzas ? Math.min(totalStanzas, p + 1) : p + 1))
  }, [totalStanzas])

  // Checkpoint round 3: brief (180ms) post-commit slide+fade on the
  // notation region when stanzaPage changes via the handlers above. Applied
  // via the Web Animations API to a STABLE wrapper (notationAnimRef) that
  // never unmounts/remounts the NotationRendererClient subtree — a
  // transform/opacity-only .animate() call never touches layout (no effect
  // on any clientHeight/offsetHeight measurement, including the compact-fit
  // height-fit-scale pass in AbcPlayer.tsx / the padding wrapper in
  // NotationRenderer.tsx), so it's safe to fire regardless of view mode or
  // orientation. `<main>` already has overflow-hidden, so the brief
  // horizontal offset never causes a page-level scroll/overflow.
  const notationAnimRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const direction = stanzaAnimDirectionRef.current
    stanzaAnimDirectionRef.current = null
    if (!direction) return
    const el = notationAnimRef.current
    if (!el || typeof el.animate !== 'function') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const offset = direction === 'next' ? 24 : -24
    el.animate(
      [
        { transform: `translateX(${offset}px)`, opacity: 0.4 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 180, easing: 'ease-out' },
    )
  }, [stanzaPage])

  // MOBILE-10: swipe left/right over the notation region pages stanza-sets,
  // reusing the SAME handlers already wired to GlassBottomBar's prev/next
  // buttons — no parallel pagination path. Touch-only (desktop mouse-only
  // never attaches); disabled entirely when there's only one stanza-set.
  const enableSwipe = isTouchDevice && (totalStanzas ?? 0) > 1
  useSwipeGesture(mainRef, {
    onSwipeLeft: handleStanzaNext,
    onSwipeRight: handleStanzaPrev,
    enabled: enableSwipe,
  })

  const handlePlayToggle = useCallback(() => {
    // Item 2c: no tune active at all — open the tune selector instead of
    // toggling a play state with nothing to play (audio needs a tune).
    if (!activeTune) {
      setPendingTuneIntent('play')
      setTuneSwitcherOpen(true)
      return
    }
    // Phase 20-02 (D-05): open/close toggle, NOT play/pause. First press
    // opens the embed player (MIDI or SoundCloud, whichever audioLastSelected
    // points at). Pressing again closes it. D-08: MIDI explicit stop on close
    // — flipping isPlaying to false propagates to AbcAudioControls via its
    // useEffect cleanup, which calls synth.stop(). SoundCloud is stopped by
    // the PlayMiniBar subtree unmounting (see viewMode !== 'legacy' gate on
    // the PlayMiniBarClient mount site below — entering Legacy unmounts the
    // bar entirely; closing while in a non-legacy view hides it via the
    // visible prop, but the iframe stays mounted so no auto-stop there).
    // D-09: switching TO Legacy is the only view-mode transition that stops
    // audio (handled in the prevViewModeRef effect above); non-Legacy view
    // changes keep audio playing across the chrome change.
    setAudioPlayerOpen((prev) => {
      const nextOpen = !prev
      if (nextOpen) {
        if (!miniBarMounted) {
          setMiniBarMounted(true)
          requestAnimationFrame(() => {
            setMiniBarVisible(true)
            setIsPlaying(true)
          })
        } else {
          setMiniBarVisible(true)
          setIsPlaying(true)
        }
      } else {
        setMiniBarVisible(false)
        setIsPlaying(false)
      }
      // Phase 21 fqz2 (fix 3): persist open/close to localStorage here, not
      // via a separate audioPlayerOpen-watching effect (which clobbered the
      // value on first mount — see comment on the removed persist effect).
      try { localStorage.setItem(STORAGE_AUDIO_PLAYER_OPEN, nextOpen ? 'true' : 'false') } catch { /* ignore */ }
      return nextOpen
    })
  }, [miniBarMounted, activeTune])

  // Item 2b: opens the tune switcher when the user taps "Music Notes" with
  // no active tune (passed to GearPopover).
  const handleRequestTuneSelection = useCallback(() => {
    setPendingTuneIntent('music-notes')
    setTuneSwitcherOpen(true)
  }, [])

  // Issue #339: the ⚙ menu's "Change tune" opens this same picker, and the
  // tune the reader chooses there is kept for the psalm as well as put in
  // play. The intent says so, and the selection below reads it.
  const handleRequestTunePicker = useCallback(() => {
    setPendingTuneIntent('keep-tune')
    setGearOpen(false)
    setTuneSwitcherOpen(true)
  }, [])

  // Issue #339: "Make active" — the reader's own tune becomes the tune in
  // play, by the same change the picker makes.
  const handleMakeTuneActive = useCallback(
    (tuneId: number) => {
      const params = new URLSearchParams(searchParams?.toString() ?? '')
      params.set('tune', String(tuneId))
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    },
    [router, pathname, searchParams],
  )

  // #137: a psalm with NO DEFAULT TUNE has nothing to show but its lyrics,
  // and the visitor had no way to know that a tune was the missing piece.
  // The picker opens by itself, with the reason on screen (the dialog's
  // `explanation`), once per psalm.
  //
  // Lyrics Only is the exception: a visitor who has asked for the words
  // alone is not asking for a tune, and a modal in the way is an
  // interruption.
  const noDefaultTunePromptedRef = useRef<number | null>(null)
  useEffect(() => {
    if (!mounted) return
    if (activeTune) return
    // The exception: the visitor's own preference is the words alone. A
    // psalm with no tune is FORCED into Lyrics Only by the no-notation
    // fallback, and that forced mode is not the visitor asking for it.
    if (lyricsOnlyPreferredRef.current) return
    if (noDefaultTunePromptedRef.current === psalm.id) return
    noDefaultTunePromptedRef.current = psalm.id
    setTuneSwitcherOpen(true)
  }, [mounted, activeTune, psalm.id])

  // If the tune switcher closes WITHOUT a tune having been picked (activeTune
  // is still null at close time), drop any pending intent so a later,
  // unrelated tune change doesn't retroactively trigger the item 2b/2c
  // routing below.
  const handleTuneSwitcherOpenChange = useCallback((open: boolean) => {
    setTuneSwitcherOpen(open)
    // Issue #339: the "keep-tune" intent is dropped when the picker closes
    // without a tune having been chosen — the psalm may well have a tune in
    // play already, so "no active tune" is not the test for that.
    if (!open && (!activeTune || pendingTuneIntent === 'keep-tune')) {
      setPendingTuneIntent(null)
    }
  }, [activeTune, pendingTuneIntent])

  // 2026-08-16 (Sing-view picker parity): the tune switcher is now
  // TunePickerDialog (the same /tunes-table modal /precent and the Study tab
  // use), which — unlike the old TuneSwitcherSheet — calls its `onClose` prop
  // synchronously right after `onSelect`, with no built-in delay. Without a
  // delay, `router.replace` hasn't landed yet, so `activeTune` in THIS
  // closure is still stale/null when onClose's check above runs — it would
  // wrongly treat a successful pick as "closed without picking" and clear
  // pendingTuneIntent before the activeTune-watching effect (below) gets a
  // chance to resolve it. tuneJustSelectedRef distinguishes the two cases
  // instead of relying on activeTune's (still-stale) value at close time.
  const tuneJustSelectedRef = useRef(false)
  const handleTuneSelect = useCallback((tune: AlternateTune & TuneRow) => {
    tuneJustSelectedRef.current = true
    const params = new URLSearchParams(searchParams?.toString() ?? '')
    params.set('tune', String(tune.id))
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })

    // Issue #339: the picker opened from the ⚙ menu's "Change tune" row.
    // The tune the reader chose there is the tune they keep for this
    // psalm, as well as the one in play.
    if (pendingTuneIntent === 'keep-tune' && readerLibrary.signedIn) {
      void readerLibrary.setOwnTune(tune.id, tune.name).catch(() => {})
      toast(`“${tune.name}” is now your tune for this psalm`)
    }

    // Issue #325 — the first time a reader changes a psalm's tune, they are
    // told that the pairing can be kept. The hint is shown once; the
    // `seen_tune_change_hint` flag records that it has been. It is not
    // shown when the change came from the ⚙ menu's "Change tune" row,
    // because the pairing was made in the same breath (issue #339).
    if (
      readerLibrary.signedIn &&
      pendingTuneIntent !== 'keep-tune' &&
      !readerLibrary.state?.settings.seenTuneChangeHint
    ) {
      void readerLibrary.setSettings({ seenTuneChangeHint: true }).catch(() => {})
      toast('You can keep this pairing', {
        description:
          'Open the ⚙ menu on this psalm and choose "Change tune" to have it every time.',
        duration: 6000,
      })
    }
  }, [router, pathname, searchParams, readerLibrary, pendingTuneIntent])
  const handleTunePickerClose = useCallback(() => {
    if (tuneJustSelectedRef.current) {
      tuneJustSelectedRef.current = false
      setTuneSwitcherOpen(false)
      return
    }
    handleTuneSwitcherOpenChange(false)
  }, [handleTuneSwitcherOpenChange])

  // Resolves pendingTuneIntent once a real tune becomes active (i.e. the user
  // picked one from the tune switcher opened by handleRequestTuneSelection /
  // handlePlayToggle above). Keyed off activeTune?.id actually CHANGING (not
  // merely re-rendering) via a ref, since activeTune is re-derived every
  // render from searchParams.
  const prevActiveTuneIdRef = useRef<number | null>(activeTune?.id ?? null)
  useEffect(() => {
    const prevId = prevActiveTuneIdRef.current
    const currentId = activeTune?.id ?? null
    prevActiveTuneIdRef.current = currentId
    if (prevId === currentId) return
    if (!pendingTuneIntent) return
    if (currentId == null) return // still no tune — nothing to resolve yet
    if (pendingTuneIntent === 'music-notes') {
      // Checkpoint round 2 (item 2, REVERSAL of round-1 item 2b): do NOT
      // silently commit to inline Staff. Set Music Notes as the active
      // category (so the popover shows it selected) and hand control back
      // to the Gear popover — re-open it so the user explicitly picks
      // Staff/Solfège and Inline/Split-Leaf themselves.
      setViewMode('staff')
      setGearOpen(true)
    } else if (pendingTuneIntent === 'play') {
      // Item 2c: stay in Lyrics Only, but open the Play panel immediately.
      if (!miniBarMounted) {
        setMiniBarMounted(true)
        requestAnimationFrame(() => setMiniBarVisible(true))
      } else {
        setMiniBarVisible(true)
      }
      setIsPlaying(true)
    }
    setPendingTuneIntent(null)
  }, [activeTune, pendingTuneIntent, miniBarMounted])

  const handlePlayingChange = useCallback((p: boolean) => {
    setIsPlaying(p)
    if (p && !miniBarMounted) {
      setMiniBarMounted(true)
      requestAnimationFrame(() => setMiniBarVisible(true))
    } else if (p) {
      setMiniBarVisible(true)
    }
  }, [miniBarMounted])

  // TSEL-01/D-13: one flat, tier-sorted list. The active tune is included so it can sort into its real tier
  // (Backup/Historical/Other) with an isCurrent highlight, instead of being hoisted into its own section.
  const switcherTunes = useMemo<TuneOption[]>(() => {
    const list = [...alternateTunes]
    // A precenting override can assign a tune outside the psalm's meter, so it may be absent from the
    // meter-filtered alternates. Make sure the active tune is always selectable.
    if (activeTune && !list.some((t) => t.id === activeTune.id)) list.push(activeTune)
    return list
  }, [activeTune, alternateTunes])

  // ABC sources
  const abc = activeTune?.abcNotation ?? ''
  const scoreJpgUrl = activeTune?.scoreJpgUrl ?? null
  const solfegeJpgUrl = activeTune?.solfegeJpgUrl ?? null
  // Quick task 260822-di9 (Rule 1 bug fix): scoreJpgUrl/solfegeJpgUrl are the raw
  // DB columns, which are NULL for every tune — mirror solfegeSplitAvailable's
  // existing pattern (line above) of falling back to the server-derived page
  // arrays, which is what NotationRenderer's AbcPlayer call site actually renders.
  const originalScanAvailable = !!(
    scoreJpgUrl ||
    solfegeJpgUrl ||
    activeStaffPages.length > 0 ||
    activeSolfegePages.length > 0
  )
  const tuneName = activeTune?.name ?? ''
  // 2026-12-15 (catalog/recording-health): the stored recording URL is
  // resolved before it is offered — a deleted track is replaced by the
  // congregation's live recording of the same tune where one exists, and
  // offered as nothing where none does. The resolved URL is what every
  // child component gets, so the sing view, the player and the legacy
  // embed cannot disagree about which recording plays.
  //
  // 2026-12-21 (catalog/recording-providers): the recording is resolved from
  // EVERY recording the tune holds — the SoundCloud one and the YouTube one
  // — so the recording survives the loss of one provider. The YouTube
  // recording is the fallback, and it plays in the mini bar's own slot.
  const recordingSources = resolveRecordingSources({
    soundcloudUrl: activeTune?.soundcloudUrl,
    youtubeUrl: activeTune?.youtubeUrl,
  })
  const soundcloudUrl = recordingSourceFor(recordingSources, 'soundcloud')?.url ?? null
  const youtubeUrl = recordingSourceFor(recordingSources, 'youtube')?.url ?? null

  // 2026-12-15 (singing/audio-sources): the SAME rule the player applies —
  // the digital (piano) source exists only when the tune's digital notation
  // is APPROVED; the recording source exists only when there is a
  // recording. A tune with neither offers no audio at all, so the Play
  // button is hidden rather than opening an empty player (the bar itself
  // renders nothing in that case).
  const audioResolution = resolveAudioSources({
    hasAbc: abc.trim().length > 0,
    melismaStatus: activeTune?.melismaStatus ?? null,
    hasRecording: recordingSources.length > 0,
  })
  const hasAudio = audioResolution.sources.length > 0

  // Task 3 (04.9.14-03): final visibility passed to PlayMiniBar combines the
  // manual toggle (collapse button / play state) with scroll-driven
  // auto-hide. A manual collapse (miniBarVisible=false) is NOT restored by
  // scrolling up — only the auto-hide layer reacts to scroll.
  const effectiveMiniBarVisible = miniBarVisible && !miniBarAutoHidden

  // Task 3 (04.9.14-01, hardened in quick task 260712-kd1): scroll-hide
  // navigation. Top bar hides past 40px of scroll (while scrolling down),
  // bottom bar past 100px. Both reappear immediately on any upward scroll.
  // The actual scrollable region is the NotationRenderer chromeless viewarea
  // (`[data-notation-viewarea]`) in non-split modes, OR one of the two
  // independent split-leaf inner scroll regions — the page itself never
  // scrolls at the window level (fixed-height flex layout), so
  // `window.scrollY` never fires here.
  //
  // 260712-kd1 fix: attach a single CAPTURE-phase listener directly on
  // `mainRef` instead of querySelector-ing a single target. Capture phase
  // catches `scroll` events bubbling (in capture terms, trickling down then
  // triggered) from ANY descendant scroll container — the non-split
  // `[data-notation-viewarea]` AND both split-leaf inner `overflow-y-auto`
  // regions — which is why the previous single-target listener never fired
  // in split-leaf modes. A WeakMap tracks last scrollTop per scrolling
  // element since split-leaf has two independent regions; a single scalar
  // would corrupt direction detection when the user alternates between them.
  //
  // Checkpoint round 1 (items 3c/4 + follow-up clarification): two additional
  // fixes layered onto the above:
  //   - 3c root cause: this effect used to gate on `if (!abc) return`, so it
  //     NEVER attached at all for a tune with no ABC (Ps 45b, or no tune at
  //     all) — scroll-hide silently did nothing regardless of content height.
  //     Now keyed off `[activeTune?.id, viewMode]` instead, so it (re)attaches
  //     for every real state transition, abc or not.
  //   - Item 4 (content-fits-viewport gating): when the active scrollable
  //     region's content actually FITS inside its own viewport slot
  //     (scrollHeight <= clientHeight, small tolerance for sub-pixel
  //     rounding), scrolling is disabled entirely for that region (forced
  //     `overflow-y: hidden`) and the hide-on-scroll behavior never activates
  //     — there's nothing to scroll against. This is deliberately MOBILE-ONLY
  //     (matches the rest of this feature's scope — desktop never hides bars).
  //     Forcing overflow:auto unconditionally in the "barely fits" case was
  //     the root cause of the "last lines unreachable" bug: a sliver of
  //     accidental scroll range (from bottom padding reserved for the bars)
  //     had hide/show math that broke right at that boundary. Disabling
  //     scroll entirely when content fits sidesteps the boundary case rather
  //     than trying to patch its arithmetic.
  useEffect(() => {
    // CR-03 fix: reset the scroll-hide flags whenever this effect (re)attaches
    // — e.g. on a tune switch or view-mode change, which detaches/reattaches
    // the listener on a fresh scroll container. Without this, hidden chrome
    // from the previous state's scroll position could stay hidden after
    // switching, since the container starts at scrollTop 0 and may never
    // produce the upward-scroll delta needed to reveal it again.
    setTopBarHidden(false)
    setBottomBarHidden(false)
    setMiniBarAutoHidden(false)

    // 2026-09-02: phoneLandscapeChromeHide forced-hide removed — mobile now
    // behaves identically to desktop (chrome always visible, user can hide
    // manually via the fullscreen button). Keeping the flag referenced below
    // for the handleMql guard.

    const main = mainRef.current
    if (!main) return

    // Quick task 260712-sny (bug b fix): scroll-hide must only apply below
    // the `md` 768px breakpoint. Desktop has ample vertical room and hiding
    // chrome there is jarring — gate the handler so it's a no-op above 767px,
    // and force-reset all hidden flags if the viewport crosses into desktop
    // while scrolled down (resize / orientation flip while hidden).
    const mql = window.matchMedia('(max-width: 767px)')
    const SCROLL_FIT_TOLERANCE = 2

    // Split-leaf has two INDEPENDENT scroll regions (notation half, lyrics
    // half); non-split modes (Lyrics Only, inline Staff/Solfège) share one.
    // The non-split outer wrapper (`data-notation-viewarea`) is intentionally
    // excluded in split mode — it's already `overflow-hidden` there by design
    // (its two children scroll independently), so measuring ITS scrollHeight
    // would spuriously read as "needs scroll" and defeat the fits-viewport
    // gate below. `data-lyrics-scroll` (not `data-lyrics-slot`) is used for
    // the lyrics half specifically because `data-lyrics-slot` is only a
    // structural wrapper that always matches its child's height via `h-full`
    // — the REAL scroll container is the inner StanzaList wrapper div, which
    // is what needs measuring (found empirically via Playwright: the outer
    // wrapper's scrollHeight always equalled its clientHeight regardless of
    // actual lyrics length, defeating the fits-viewport check entirely).
    const isSplitViewMode = viewMode === 'staff-split' || viewMode === 'solfege-split'
    const selector = isSplitViewMode
      ? '[data-notation-slot], [data-lyrics-scroll]'
      : '[data-notation-viewarea]'

    const observedEls = new Set<HTMLElement>()

    function applyScrollGate() {
      const candidates = main!.querySelectorAll<HTMLElement>(selector)
      let anyNeedsScroll = false
      // 2026-08-24 (row-count knob): when the user has subdivided the
      // staff via A+/A−, the staff is now LARGER than the viewport — the
      // mobile no-scroll rule must be DISABLED so the user can scroll
      // vertically through the enlarged rows. We bypass the fits-viewport
      // gate (don't force overflow:hidden) and keep the chrome visible
      // (don't auto-hide on scroll-down) so the user always has access to
      // A− to step back if they want to fit on screen again.
      const rowCountBypass = viewMode === 'staff' && rowDelta > 0
      candidates.forEach((el) => {
        if (!observedEls.has(el)) {
          observedEls.add(el)
          ro.observe(el)
        }
        // Checkpoint round 2 (item B): `el`'s OWN border-box is fixed by the
        // surrounding flex layout, so it never itself resizes when its
        // CONTENT grows/shrinks asynchronously (e.g. abcjs finishing an SVG
        // render after mount, or a scanned JPEG's intrinsic size arriving
        // after `onload`) — only `el.scrollHeight` changes, which
        // ResizeObserver does not track on `el` itself. Observing the first
        // child (the actual, naturally-sized content wrapper: AbcPlayer's
        // wrapper div for Staff, the image/StanzaList wrapper for split-leaf)
        // means THIS callback re-fires the moment that async content settles,
        // instead of only ever measuring the pre-render snapshot.
        const child = el.firstElementChild
        if (child instanceof HTMLElement && !observedEls.has(child)) {
          observedEls.add(child)
          ro.observe(child)
        }
        if (!mql.matches) {
          // Desktop: never touch overflow — this mobile-only feature simply
          // doesn't apply; leave the existing CSS classes in control.
          el.style.overflowY = ''
          return
        }
        if (rowCountBypass) {
          // 2026-08-24 (row-count knob scroll fix): the CSS for this region
          // sets overflow:hidden to enforce the mobile no-scroll rule. We
          // must explicitly override to overflow-y:auto so the user can
          // actually scroll the now-larger staff. We also mark
          // anyNeedsScroll=true so the chrome-stays-visible path below
          // runs on the very first measurement (not just after the user
          // scrolls).
          el.style.overflowY = 'auto'
          anyNeedsScroll = true
          return
        }
        const fits = el.scrollHeight <= el.clientHeight + SCROLL_FIT_TOLERANCE
        el.style.overflowY = fits ? 'hidden' : ''
        if (!fits) anyNeedsScroll = true
      })
      if (!anyNeedsScroll && !phoneLandscapeChromeHide) {
        setTopBarHidden(false)
        setBottomBarHidden(false)
        setMiniBarAutoHidden(false)
      }
    }

    const ro = new ResizeObserver(() => applyScrollGate())
    ro.observe(main)
    applyScrollGate()
    // Defensive re-checks: abcjs's SVG render and image `onload` sizing can
    // settle on a timer that occasionally lands between ResizeObserver
    // callback batches (e.g. a font swap reflowing text width without a
    // height change at the observed node). A couple of delayed re-runs catch
    // anything the observer-driven path alone might miss.
    const settleTimers = [300, 800, 1500].map((ms) => setTimeout(applyScrollGate, ms))

    const lastByEl = new WeakMap<EventTarget, number>()
    const handleScroll = (e: Event) => {
      // 2026-09-02: mobile scroll-hide-UI disabled per user request — mobile
      // scrolling now behaves identically to desktop (chrome always visible).
      // The `hidden` state still exists for API stability but is never set
      // from scroll. We still record scrollTop in `lastByEl` for any future
      // diagnostic use (e.g. detecting scroll direction at tune switch).
      if (!mql.matches) return
      const el = e.target as HTMLElement | null
      if (el && typeof el.scrollTop === 'number') {
        lastByEl.set(el, el.scrollTop)
      }
      // Force-reset to visible in case a previous render left them hidden.
      setTopBarHidden(false)
      setBottomBarHidden(false)
      setMiniBarAutoHidden(false)
    }

    const handleMql = () => {
      applyScrollGate()
      if (!mql.matches && !phoneLandscapeChromeHide) {
        setTopBarHidden(false); setBottomBarHidden(false); setMiniBarAutoHidden(false)
      }
    }
    mql.addEventListener('change', handleMql)

    main.addEventListener('scroll', handleScroll, { capture: true, passive: true })
    return () => {
      main.removeEventListener('scroll', handleScroll, { capture: true } as EventListenerOptions)
      mql.removeEventListener('change', handleMql)
      ro.disconnect()
      settleTimers.forEach(clearTimeout)
      observedEls.forEach((el) => { el.style.overflowY = '' })
    }
  }, [activeTune?.id, viewMode, phoneLandscapeChromeHide, rowDelta])

  // Quick task 260712-kd1 (bug b fix): drive the shared chrome-hidden store
  // from the top-bar hidden flag so the root-layout SiteHeader hides together
  // with the singing view's own top bar. The tune-switch reset above already
  // sets topBarHidden(false), which propagates here on the next commit — no
  // extra call needed there.
  useEffect(() => {
    setChromeHidden(topBarHidden)
  }, [topBarHidden])

  // Always restore the global header on unmount (e.g. navigating away from
  // the singing view while scrolled down/hidden) so it never gets stuck
  // hidden on a non-singing page.
  useEffect(() => {
    return () => setChromeHidden(false)
  }, [])

  // Checkpoint round 4 (item 5, real root cause): the singing view is meant
  // to be a fixed, app-shell-style experience with its own internal bottom
  // bar — never page-scrollable. Found via Playwright that
  // document.documentElement.scrollTop moved on a wheel scroll even after
  // every data-notation-viewarea/slot-level content-fit check reported no
  // overflow, and even after <main data-notation-region> itself got
  // overflow-hidden. Root cause: the ROOT LAYOUT unconditionally renders
  // <SiteFooter> as a SIBLING immediately after <main>{children}</main> —
  // its height still contributes to the total document height regardless of
  // this page's own fixed-height design, so the window/html itself remained
  // scrollable to reveal it. Locking documentElement's overflow while this
  // component is mounted is the correct, targeted fix — restored on
  // unmount so every other (normally page-scrolling) route is unaffected.
  useEffect(() => {
    const prevOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = prevOverflow
    }
  }, [])

  // iOS Safari URL-bar shrink: SingingView's locked-to-staff layout (overflow:
  // hidden on html, fixed-height <main>, nested overflow-y-auto on the
  // notation viewarea) means the document body never receives a scroll event,
  // so iOS refuses to shrink its bottom URL bar. A single 1px scrollTo on the
  // user's first touch promotes the page to iOS's "scrolling document" state
  // so subsequent scrolls (even inside nested containers) trigger the bar
  // shrink. The onceRef ensures we only do this once per mount — repeated
  // calls would cause visible micro-jitter. Pairs with the
  // `overscroll-behavior-y: contain` baseline in globals.css.
  //
  // The sibling effect above locks documentElement.style.overflow = 'hidden',
  // which would normally swallow the first-touch scrollTo (no scrollable
  // document → iOS doesn't see a scroll target). Briefly unset overflow for
  // one paint frame so iOS observes a real scroll, then re-lock. The blink
  // is invisible (~16ms) and the lock is restored on the very next frame.
  const onceRef = useRef(false)
  useEffect(() => {
    const handler = () => {
      if (onceRef.current) return
      onceRef.current = true
      window.removeEventListener('touchstart', handler)
      window.removeEventListener('pointerdown', handler)
      // Unlock documentElement for one paint so iOS sees a scroll target
      document.documentElement.style.overflow = ''
      requestAnimationFrame(() => {
        window.scrollTo(0, 0)
        requestAnimationFrame(() => {
          document.documentElement.style.overflow = 'hidden'
        })
      })
    }
    window.addEventListener('touchstart', handler, { passive: true, once: false })
    window.addEventListener('pointerdown', handler, { passive: true, once: false })
    return () => {
      window.removeEventListener('touchstart', handler)
      window.removeEventListener('pointerdown', handler)
    }
  }, [])

  return (
    // The channel between the staff the visitor reads and the player they
    // hear — the player tells it which note is sounding, and it marks that
    // note on the staff. See `singing/playback-highlight-context.tsx`.
    <ReaderLibraryScope library={readerLibrary}>
    <PlaybackHighlightProvider>
    <div data-singing-view className="relative">
      {showRotatePrompt && (
        // Layered on top rather than replacing the tree below — swapping out
        // <main ref={mainRef}> here would unmount/remount it on every
        // rotation, silently detaching the scroll-hide listener effect below
        // (keyed on [activeTune?.id, viewMode], not on this overlay).
        <div
          role="alert"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background px-8 text-center"
        >
          <RotateCcw className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <p className="text-base font-medium">Please rotate your device to portrait</p>
          <p className="text-sm text-muted-foreground">
            Landscape isn&apos;t supported here yet. Tip: adding this site to your Home Screen lets it work in landscape too.
          </p>
        </div>
      )}
      <PsalmTopBarClient
        prev={prevSlug}
        next={nextSlug}
        currentSlug={currentSlug}
        psalmId={psalm.id}
        versePartLabel={versePartLabel}
        tuneName={tuneName || null}
        tuneId={activeTune?.id ?? null}
        psalmVersionId={psalmVersionId}
        showTuneFitReport={showTuneFitReport}
        tuneFitReportSource={precentingPrevHref !== undefined ? 'precentor' : 'visitor'}
        onOpenPsalmSelector={() => setPsalmSelectorOpen(true)}
        onOpenTuneSwitcher={() => setTuneSwitcherOpen(true)}
        precentingPrevHref={precentingPrevHref}
        precentingNextHref={precentingNextHref}
        precentingVerseRange={precentingVerseRange}
        stanzaSelectionLabel={stanzaSelectionLabel}
        onOpenStanzaSelector={() => setStanzaSelectorOpen(true)}
        versionSiblings={versionSiblings}
        hidden={topBarHidden}
      />

      {/* Body — single scroll container, hard horizontal clamp.
         IMPORTANT: this wrapper deliberately has NO horizontal padding.
         AbcPlayer's outer wrapper (Plan 01 hardening) is the padded element
         (`px-2` → 8px L+R) and its staffwidth derivation subtracts 16px to
         account for that. Adding `px-N` here would double-pad and force
         horizontal clipping. The `overflow-x-hidden` is defensive only. */}
      {/*
         104 = 56 SiteHeader + 48 topbar (mobile).
         116 = 56 SiteHeader + 60 topbar (≥md).
         --psalter-precent-inset is the precenting bar's height, which is
         chrome stacked above the top bar on the precenting route. It is
         subtracted for the same reason the other two are: without it the
         region's bottom runs under the fixed bottom bar and the last line
         of the lyrics is covered. The geometry lives in
         src/lib/sing-view-region.ts, because the three cases — the height,
         the hidden-chrome height and the hidden-chrome margin — have to agree
         with each other.
         260723-cpt: both the height calc and the hide-margin also subtract
         the reserved top space (--psalter-top-inset),
         so the layout accounts for the iOS standalone/notch safe area
         (SiteHeader reserves it as top padding — see SiteHeader.tsx and
         src/app/globals.css). This collapses to the exact old 104/116/-104
         math whenever the reserved space is 0 (any browser tab, and iPhone
         landscape — the notch becomes inset-left/right there, not inset-top),
         so there is zero visual change outside standalone portrait mode.
         Glass bottom bar is fixed (z-40), accounted via pb-14/pb-15.
         overflow-y is controlled by NotationRenderer's chromeless wrapper —
         BUT 260717-mwv round 4 (item 5) found this assumption breaks
         whenever the wrapper's measured height doesn't PERFECTLY match its
         content (any small mismatch, or the dynamic PlayMiniBar spacer div
         also inside <main>, tipping the total over): without its own
         overflow constraint, <main> let that excess silently spill into the
         page, growing <body> taller than the viewport and making the WHOLE
         PAGE scrollable at the window/html level — invisible to every
         data-notation-viewarea/slot-level content-fit check, since none of
         those measure <main> itself. overflow-hidden here is a hard outer
         backstop: <main> now NEVER leaks overflow into the page regardless
         of any inner measurement being slightly off.
      */}
      <main
        ref={mainRef}
        data-notation-region
        data-tour-target="scroll-area"
        aria-label={enableSwipe ? 'Swipe left or right for previous or next stanza group' : undefined}
        className={`overflow-hidden flex flex-col ${REGION_HEIGHT_CLASS} ${REGION_HEIGHT_CLASS_MD} pb-11 md:pb-13 transition-[height,margin-top,padding-bottom] duration-200 ease-out motion-reduce:transition-none`}
        style={singViewRegionStyle({ topBarHidden, bottomBarHidden })}
      >
        {/* Item 2a (260717-mwv checkpoint round 1): lyrics come from the psalm
           VERSION (lyrics/lyricsStructured), not the tune — so real Lyrics
           Only content renders identically whether or not a tune is active.
           Rendering unconditionally means a psalm-version with no active tune
           at all gets the exact same Lyrics Only render path (no special
           casing) as any other Lyrics Only view; viewMode is kept at 'lyrics'
           until a tune is chosen (see the hasAnyNotation-gated effects above
           and GearPopover's tune-selection-request flow). */}
        {/* 2026-09-02: when fullscreen is active, unmount the inline
           NotationRendererClient (display:none alone wasn't enough — both
           renderers still mounted their abcjs SVGs, doubling svgCount 13 → 19
           with two competing split-half viewAreas). Unmounting means the
           inline abcjs state is rebuilt on the next toggle; the overlay's
           renderer handles the fullscreen view and vice versa. */}
        {!isFullscreen && (
        <div ref={notationAnimRef} className="flex-1 min-h-0 flex flex-col">
          <NotationRendererClient
            {...buildNotationRendererProps(
              activeTune
                ? {
                    abcNotation: activeTune.abcNotation ?? null,
                    abcSatb: activeTune.abcSatb ?? null,
                    name: activeTune.name ?? null,
                    // TUNE-02 fix (commit 9a23059): this is the ACTIVE TUNE's meter, never the psalm's `meter`
                    // prop — otherwise isMeterMismatch() compares the psalm meter against itself and the
                    // mismatch banner can never fire. The shared helper is what stops this fix from drifting
                    // out of the other call sites again.
                    meter: activeTune.meter ?? null,
                    phraseShapeOverride: activeTune.phraseShapeOverride ?? null,
                    doubleLength: activeTune.doubleLength ?? false,
                    meterVariant: activeTune.meterVariant ?? null,
                    solfegeOcrText: activeTune.solfegeOcrText ?? null,
                    scoreJpgUrl: scoreJpgUrl,
                    solfegeJpgUrl: solfegeJpgUrl,
                  }
                : null,
              { lyrics, stanzaMeter, lyricsStructured: selectedLyricsStructured, subtitle: subtitleProp },
              { showLyrics, onViewModeChange: setViewMode, fallbackTuneName: '' },
            )}
            // SingingView deliberately renders the RAW abcNotation rather than the helper's
            // pickAbcWithMarkers/sopranoOnly pick. Changing that is a notation-behaviour change and is out of
            // Phase 11's locked scope (D-02/D-03 cover prop plumbing only), so the override is explicit here.
            abc={abc}
            melismaPositions={activeTune?.melismaPositions ?? null}
            // 2026-12-23 (#309): the sing view's settings menu owns the
            // syllable split in the lyrics. The inline views are unaffected —
            // the inline staff prints the syllables under the notes either
            // way, so the control does not reach them.
            showLyricsSyllables={lyricsSyllables && !inlineNotation}
            viewMode={viewMode}
            showOriginal={showOriginal}
            onShowOriginalChange={setShowOriginal}
            baseSize={activeBaseSize}
            onBaseSizeChange={handleBaseSizeChange}
            // 2026-08-23 (row-count knob): parent-owned row count knob. Only
            // meaningful in Inline Staff (`viewMode === 'staff'`) — NotationRenderer
            // adds rowDelta to baseSubdivisions to compute phraseSubdivisions,
            // and the dynamic solver picks the largest viable font per row.
            // Other modes pass 0 (meter baseline) since the prop is only consulted
            // when extraSubdivisions is read, which the non-staff path already
            // gates. We pass it unconditionally here to keep the prop wiring
            // simple; downstream gating is at the consume site.
            rowDelta={rowDelta}
            notationBaseSize={notationBaseSize}
            chromeless={true}
            onStanzaChange={handleStanzaChange}
            stanzaPage={stanzaPage}
            onStanzaPageChange={setStanzaPage}
            youtubeUrl={youtubeUrl}
            soundcloudUrl={soundcloudUrl}
            staffPages={activeStaffPages}
            solfegePages={activeSolfegePages}
            staffInlineApproved={staffInlineApproved}
          />
        </div>
        )}
        {/* Task 4 (04.9.14-03): dynamic spacer reserving exact room for
           PlayMiniBar (on top of the pb-11/md:pb-13 already reserved for
           GlassBottomBar), so content never sits hidden behind the two
           stacked fixed bars. Height comes from PlayMiniBar's own
           ResizeObserver report (0 when collapsed/auto-hidden). */}
        <div
          aria-hidden
          style={{ height: effectiveMiniBarVisible ? miniBarHeight : 0 }}
          className="shrink-0 transition-[height] duration-200 ease-out"
        />
      </main>

      <PsalmPickerModalClient
        open={psalmSelectorOpen}
        onClose={() => setPsalmSelectorOpen(false)}
        psalms={psalmListRows}
        onSelectNavigate={handlePickerNavigate}
        stanzaDataHref={(p) => {
          const version = p.versionId ? `?version=${p.versionId}` : ''
          return `/api/psalms/${p.id}/stanzas${version}`
        }}
      />
      {/* The Stanza Selector for the psalm being shown — opened from the top
          bar's selection label. Its labels are already derived, so nothing is
          fetched. */}
      <StanzaSelectorModal
        open={stanzaSelectorOpen}
        onClose={() => setStanzaSelectorOpen(false)}
        psalmLabel={`Psalm ${psalm.id}`}
        labels={stanzaLabels}
        selection={stanzaSelection.indices}
        onConfirm={handleStanzaConfirm}
      />
      {/* The Stanza Selector for a psalm the visitor picked from the sing
          view's own picker — a psalm that is not open yet, so its labels are
          fetched. */}
      {stanzaLauncher.modal}
      {/* 2026-08-16 (Sing-view picker parity, user sign-off): the tune switcher
          is now the SAME modal /precent and the Study tab use — TunePickerDialog
          in Mode A (full /tunes TuneTable: search, Advanced Filters, Recommended/
          Backup/Historical/Other tiering) — replacing the old TuneSwitcherSheet
          bottom-sheet list. useTable implies hideExport internally. */}
      <TunePickerDialog
        useTable
        open={tuneSwitcherOpen}
        onClose={handleTunePickerClose}
        tunes={switcherTunes}
        currentTuneId={activeTune?.id ?? null}
        tuneTiers={tuneTiers}
        psalmMeter={meter}
        psalmId={psalm.id}
        totalTuneCount={totalTuneCount}
        onSelect={handleTuneSelect}
        explanation={
          activeTune
            ? null
            : 'This psalm has no default tune yet. Pick one to see its notation — the words below are all it has for now.'
        }
      />

      <GlassBottomBar
        // 2026-08-23 (row-count knob): in Inline Staff, A+/A− drives the
        // row count (meter baseline + rowDelta). For everything else, it
        // still drives font size (lyric baseSize, or --staff-base-size
        // CSS var in split-leaf modes).
        value={
          viewMode === 'staff'
            ? phrasesForMeter(activeTune?.meter ?? null) + rowDelta
            : activeBaseSize
        }
        onValueChange={handleBaseSizeChange}
        step={viewMode === 'staff' ? 1 : undefined}
        minValue={viewMode === 'staff' ? phrasesForMeter(activeTune?.meter ?? null) : undefined}
        maxValue={viewMode === 'staff' ? phrasesForMeter(activeTune?.meter ?? null) + MAX_ROW_DELTA : undefined}
        // 2026-08-26: A+/A− buttons removed from Staff-inline view entirely —
        // pressing them in staff-inline only subdivides rows (which makes
        // per-row lyrics smaller, not bigger), so the controls were useless
        // (and visually noisy) in that view. Center stanza indicator and
        // right-side buttons stay.
        hideZoom={viewMode === 'staff'}
        // A+/A− controls now shown in all chromeless views (see comment on
        // `activeBaseSize` above) — Inline Staff uses them to shift the
        // lyric MIN/POST_BUMP window, other modes use them to drive the
        // --staff-base-size CSS var.
        currentStanza={staffPaginationActive ? currentStanza : null}
        totalStanzas={staffPaginationActive ? totalStanzas : null}
        onStanzaPrev={handleStanzaPrev}
        onStanzaNext={handleStanzaNext}
        // Phase 20-02 (D-05/D-06/D-03): playerOpen replaces isPlaying for the
        // bottom-right play button. The bar still receives isPlaying for its
        // own internal sync, but the play button itself renders purely on the
        // playerOpen state (open/close semantics — see GlassBottomBar edits).
        // hidePlayButton hides the button entirely in Legacy view (D-03) where
        // the embeds are always-on at the top of the notation area.
        isPlaying={isPlaying}
        playerOpen={audioPlayerOpen}
        hidePlayButton={viewMode === 'legacy' || !hasAudio}
        onPlayToggle={handlePlayToggle}
        onGearOpen={() => setGearOpen(true)}
        // 2026-09-02: fullscreen button (icon-only) sits just left of Play.
        // The same GlassBottomBar instance is also rendered inside the
        // FullscreenOverlay so Play/Gear/Fullscreen controls stay available
        // there too — the overlay's own top-bar just adds the Exit button.
        onFullscreenToggle={() => setIsFullscreen((v) => !v)}
        isFullscreen={isFullscreen}
        hidden={bottomBarHidden}
        gear={
          // 2026-09-04: only mount the gear popover in the inline (non-FS)
          // bottom-bar — the FullscreenOverlay renders its OWN bottom-bar
          // with its own GearPopoverClient instance below. Mounting both
          // produced two Popovers sharing the same controlled `open` state
          // and Radix refused to open either one (probably confused about
          // which is the "real" one). Inline bottom-bar is hidden behind the
          // dialog in fullscreen anyway, so its gear isn't reachable — only
          // the FS one needs the popover in fullscreen.
          isFullscreen ? null : (
            <GearPopoverClient
              open={gearOpen}
              onOpenChange={setGearOpen}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              studyHref={studyHref}
              onRestartTour={handleRestartTour}
              showLyricsOption={!!showLyrics}
              staffAvailable={staffAvailable}
              // Inline Solfège rendering is not built yet (abcjs has no tonic
              // sol-fa) — permanently disabled until real rendering exists.
              solfegeInlineAvailable={false}
              solfegeSplitAvailable={solfegeSplitAvailable}
              staffInlineApproved={staffInlineApproved}
              hasActiveTune={!!activeTune}
              onRequestTuneSelection={handleRequestTuneSelection}
              originalScanAvailable={originalScanAvailable}
              showOriginal={showOriginal}
              onShowOriginalChange={setShowOriginal}
              lyricsSyllables={lyricsSyllables}
              onLyricsSyllablesChange={setLyricsSyllables}
              readerPsalmLabel={psalmLabelForReader}
              readerActiveTuneId={activeTune?.id ?? null}
              readerCanPairTune={switcherTunes.length > 0}
              onRequestTunePicker={handleRequestTunePicker}
              onMakeTuneActive={handleMakeTuneActive}
            />
          )
        }
      />
      {viewMode !== 'legacy' && (abc || recordingSources.length > 0) && (
        <PlayMiniBarClient
          abc={abc}
          mounted={miniBarMounted}
          visible={effectiveMiniBarVisible}
          onCollapse={() => setMiniBarVisible(false)}
          isPlaying={isPlaying}
          onPlayingChange={handlePlayingChange}
          soundcloudUrl={soundcloudUrl}
          youtubeUrl={youtubeUrl}
          tuneName={tuneName}
          onHeightChange={setMiniBarHeight}
          variant="inline"
          melismaStatus={activeTune?.melismaStatus ?? null}
          surface="sing"
        />
      )}
      {/* GearDrawer removed — settings now via GearPopover rendered in GlassBottomBar gear slot */}
      {/* MOBILE-10: dot indicator replaces GlassBottomBar's (now-invisible)
         stanza display exactly when the bar auto-hides in phone landscape —
         the two are mutually exclusive by construction. */}
      {phoneLandscapeChromeHide && (totalStanzas ?? 0) > 1 && (
        <StanzaDotIndicator current={currentStanza ?? 1} total={totalStanzas as number} />
      )}
      <OnboardingTourClient
        key={tourKey}
        totalStanzas={totalStanzas}
        viewMode={viewMode}
      />

      {/* 2026-09-02: fullscreen overlay — replaces the old scroll-hide-UI
         pattern. Renders just the notation+lyrics at full bleed; the SAME
         GlassBottomBar is reused at the bottom so the fullscreen button
         becomes the Exit control (Minimize2) in the same spot where the
         Enter button lives in the normal view (immediately left of Play).
         Escape key, body scroll lock, and landscape-orientation lock are
         handled by FullscreenOverlay itself. */}
      <FullscreenOverlay
        open={isFullscreen}
        onClose={() => setIsFullscreen(false)}
        bottomBar={
          <GlassBottomBar
            value={
              viewMode === 'staff'
                ? phrasesForMeter(activeTune?.meter ?? null) + rowDelta
                : activeBaseSize
            }
            onValueChange={handleBaseSizeChange}
            step={viewMode === 'staff' ? 1 : undefined}
            minValue={viewMode === 'staff' ? phrasesForMeter(activeTune?.meter ?? null) : undefined}
            maxValue={viewMode === 'staff' ? phrasesForMeter(activeTune?.meter ?? null) + MAX_ROW_DELTA : undefined}
            hideZoom={viewMode === 'staff'}
            currentStanza={staffPaginationActive ? currentStanza : null}
            totalStanzas={staffPaginationActive ? totalStanzas : null}
            onStanzaPrev={handleStanzaPrev}
            onStanzaNext={handleStanzaNext}
            // Phase 20-02 (D-05/D-03): mirror the inline GlassBottomBar edits —
            // playerOpen replaces isPlaying semantics for the play button,
            // hidePlayButton hides it entirely in Legacy view.
            isPlaying={isPlaying}
            playerOpen={audioPlayerOpen}
            hidePlayButton={viewMode === 'legacy' || !hasAudio}
            onPlayToggle={handlePlayToggle}
            onGearOpen={() => setGearOpen(true)}
            onFullscreenToggle={() => setIsFullscreen(false)}
            isFullscreen={true}
            // Show the fullscreen button (becomes Minimize2 = exit) so the
            // exit control sits in the same place as the entry button.
            hideFullscreenButton={false}
            hidden={false}
            gear={
              <GearPopoverClient
                open={gearOpen}
                onOpenChange={setGearOpen}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                studyHref={studyHref}
                onRestartTour={handleRestartTour}
                showLyricsOption={!!showLyrics}
                staffAvailable={staffAvailable}
                solfegeInlineAvailable={false}
                solfegeSplitAvailable={solfegeSplitAvailable}
                staffInlineApproved={staffInlineApproved}
                hasActiveTune={!!activeTune}
                onRequestTuneSelection={handleRequestTuneSelection}
                originalScanAvailable={originalScanAvailable}
                showOriginal={showOriginal}
                onShowOriginalChange={setShowOriginal}
                lyricsSyllables={lyricsSyllables}
                onLyricsSyllablesChange={setLyricsSyllables}
                readerPsalmLabel={psalmLabelForReader}
                readerActiveTuneId={activeTune?.id ?? null}
                readerCanPairTune={switcherTunes.length > 0}
                onRequestTunePicker={handleRequestTunePicker}
                onMakeTuneActive={handleMakeTuneActive}
              />
            }
          />
        }
      >
        {/* 2026-09-02: h-full + min-h-0 + flex flex-col gives the chromeless
            viewArea (which uses `flex-1 min-h-0` internally) a definite
            parent height so the SVG renders at full size instead of
            collapsing to 0×0. */}
        <div className="w-full h-full min-h-0 flex flex-col">
          <NotationRendererClient
            {...buildNotationRendererProps(
              activeTune
                ? {
                    abcNotation: activeTune.abcNotation ?? null,
                    abcSatb: activeTune.abcSatb ?? null,
                    name: activeTune.name ?? null,
                    meter: activeTune.meter ?? null,
                    phraseShapeOverride: activeTune.phraseShapeOverride ?? null,
                    doubleLength: activeTune.doubleLength ?? false,
                    meterVariant: activeTune.meterVariant ?? null,
                    solfegeOcrText: activeTune.solfegeOcrText ?? null,
                    scoreJpgUrl: scoreJpgUrl,
                    solfegeJpgUrl: solfegeJpgUrl,
                  }
                : null,
              { lyrics, stanzaMeter, lyricsStructured: selectedLyricsStructured, subtitle: subtitleProp },
              { showLyrics, onViewModeChange: setViewMode, fallbackTuneName: '' },
            )}
            abc={abc}
            melismaPositions={activeTune?.melismaPositions ?? null}
            // 2026-12-23 (#309): the sing view's settings menu owns the
            // syllable split in the lyrics. The inline views are unaffected —
            // the inline staff prints the syllables under the notes either
            // way, so the control does not reach them.
            showLyricsSyllables={lyricsSyllables && !inlineNotation}
            viewMode={viewMode}
            showOriginal={showOriginal}
            onShowOriginalChange={setShowOriginal}
            baseSize={activeBaseSize}
            onBaseSizeChange={handleBaseSizeChange}
            rowDelta={rowDelta}
            notationBaseSize={notationBaseSize}
            // 2026-09-02: chromeless=true hides the inner controlBar (A+/A−,
            // Staff/Solfège/Lyrics toggle, tune title, tempo, Enter-FS icon)
            // so the overlay shows ONLY notation + lyrics. The wrapper above
            // (`h-full min-h-0 flex flex-col`) gives the chromeless viewArea's
            // `flex-1 min-h-0` a definite parent height, so the SVG renders
            // at full overlay size instead of collapsing to 0×0.
            chromeless={true}
            onStanzaChange={handleStanzaChange}
            stanzaPage={stanzaPage}
            onStanzaPageChange={setStanzaPage}
            youtubeUrl={youtubeUrl}
            soundcloudUrl={soundcloudUrl}
            staffPages={activeStaffPages}
            solfegePages={activeSolfegePages}
            staffInlineApproved={staffInlineApproved}
          />
        </div>
      </FullscreenOverlay>
    </div>
    </PlaybackHighlightProvider>
    {/* Issue #325 — the question a reader is asked the first time they
        open a psalm they have their own tune for. */}
    <ReaderOpenWithTuneDialog
      open={openWithModalOpen}
      onOpenChange={setOpenWithModalOpen}
      tuneName={readerLibrary.state?.ownTuneName ?? null}
      onAnswer={async (preferOwnTune) => {
        await readerLibrary.setSettings({ preferOwnTune, seenOpenModal: true })
      }}
      onDismiss={async () => {
        // The question was asked and the reader closed it. That counts as
        // asked: the question does not come back at the next psalm.
        //
        // A failure here is not worth an error the reader has to read —
        // the question is closed either way, and the flag is written
        // again the next time it is shown.
        await readerLibrary.setSettings({ seenOpenModal: true }).catch(() => {})
      }}
    />
    </ReaderLibraryScope>
  )
}
