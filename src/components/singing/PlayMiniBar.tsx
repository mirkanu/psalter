'use client'

import { useEffect, useMemo, useRef, useState, type TransitionEvent } from 'react'
import { ChevronDown, Piano, Film } from 'lucide-react'
import { toast } from 'sonner'
import { AbcAudioControls } from './AbcAudioControls'
import { cn } from '@/lib/utils'
import {
  resolveAudioSources,
  resolveChosenSource,
  shouldShowTour,
  tourKeyFor,
} from '@/lib/audio-sources'
import { recordingSourceFor, resolveRecordingSources, fallbackVideoSize } from '@/lib/recording-providers'
import { RecordingSourcePlayer } from '@/components/recording/RecordingSourcePlayer'
import { currentPagePath, useRecordingHealth } from '@/hooks/useRecordingHealth'

/**
 * The height of the bar's recording slot, in pixels.
 *
 * The SoundCloud widget is this tall; the YouTube fallback is taller,
 * because a video embed smaller than 248x140 is not a player at all.
 */
const RECORDING_SLOT_HEIGHT = 56

/**
 * The height of the line the lyrics disclaimer takes under the recording,
 * in pixels (`text-xs` is a 16 pixel line).
 */
const DISCLAIMER_ROW_HEIGHT = 16

/**
 * The session-scoped key that keeps the "that source isn't available here"
 * notice to once per browser session, rather than once per tune.
 */
const NOTICE_SESSION_KEY = 'psalter.audioSourceNoticeShown'

interface Props {
  abc: string
  mounted: boolean
  visible: boolean
  onCollapse: () => void
  isPlaying: boolean
  onPlayingChange: (playing: boolean) => void
  soundcloudUrl?: string | null
  /** The tune's YouTube recording, if it holds one. */
  youtubeUrl?: string | null
  tuneName?: string
  /** 'fixed' = floating viewport bar; 'inline' = fixed above GlassBottomBar (psalm page, still fixed);
   *  'flow' = true document-flow placement — sits between page content blocks, scrolls with the page. */
  variant?: 'fixed' | 'inline' | 'flow'
  /** Plan 04.9.14-03 (Task 4): reports the bar's rendered height (0 when
   *  effectively hidden) so callers can reserve matching bottom padding in
   *  the scrollable content area — avoids a hardcoded height guess that
   *  would be wrong in SoundCloud mode (h-[80px] vs h-[44px]). */
  onHeightChange?: (heightPx: number) => void
  /** Phase 21 fqz polish: hide the Piano↔SoundCloud source-switch button.
   *  Only the inline-embedded player in Legacy view sets this — the popup
   *  PlayMiniBar (Music Notes / Lyrics Only) keeps the button so users can
   *  still toggle between MIDI piano and SoundCloud recording there. */
  hideSourceToggle?: boolean
  /** Phase 21 fqz polish: when true, the flow-variant bar drops its full-width
   *  class so the surrounding container can shrink-wrap it to its controls
   *  and center it horizontally. Has no effect in 'fixed' / 'inline' variants. */
  embedded?: boolean
  /** Quick fix (post-fqz): pin the audio source for the lifetime of this
   *  PlayMiniBar instance. Used by Legacy view's embedded MIDI player so
   *  it doesn't pick up the popup player's last selection from
   *  `psalter.audioLastSelected` (the user may have switched the popup to
   *  SoundCloud in Music/Lyrics before opening Legacy). With this set:
   *    - hydrate effect uses `forceSource` directly, skipping the read
   *    - persist effect skips the write (don't pollute shared state)
   *    - the "no-abc + has-sc → soundcloud" re-force (line ~103) is suppressed
   *  Mirrors `hideSourceToggle`'s scope — only Legacy view sets it. */
  forceSource?: 'midi' | 'soundcloud'
  /**
   * The active tune's latest explicit melisma decision (`approved`,
   * `not_approved`, or null when there is no decision row).
   *
   * The digital audio source exists only when the digital notation is
   * **approved**: the site shows a non-approved tune's scanned score sheet
   * rather than its live notation, and offering the playback of that notation
   * would have the visitor reading one thing and hearing another (issues
   * #123, #139). Pass `null` for a tune with no decision — that is "not
   * approved", not "unknown".
   */
  melismaStatus?: string | null
  /**
   * Which surface this bar belongs to. The one-time hint is remembered **per
   * surface**, so meeting it on the tune page does not consume it on the
   * psalm sing view (issue #165).
   */
  surface?: 'sing' | 'tune'
}

export function PlayMiniBar({
  abc,
  mounted,
  visible,
  onCollapse,
  isPlaying,
  onPlayingChange,
  soundcloudUrl,
  youtubeUrl,
  tuneName,
  variant = 'fixed',
  onHeightChange,
  hideSourceToggle = false,
  embedded = false,
  forceSource,
  melismaStatus = null,
  surface = 'sing',
}: Props) {
  const [hidden, setHidden] = useState(!visible)
  const rootRef = useRef<HTMLDivElement | null>(null)

  // 2026-12-15 (catalog/recording-health): the recording URL is resolved
  // before it is played — a deleted track is replaced by the congregation's
  // live recording of the same tune where one exists, and offered as nothing
  // where none does. Resolving here as well as in the sing view means the
  // bar is safe wherever it is mounted from (the tune page, the legacy view).
  //
  // 2026-12-21 (catalog/recording-providers): the recording is resolved
  // from EVERY recording the tune holds — the SoundCloud one and the YouTube
  // one — so a recording survives the loss of one provider. The YouTube
  // recording is the fallback: it plays when the SoundCloud recording
  // cannot, and it plays in this bar's own slot, at the slot's height.
  const recordingSources = resolveRecordingSources({ soundcloudUrl, youtubeUrl })
  const soundcloudSource = recordingSourceFor(recordingSources, 'soundcloud')
  // Bug 3 (260717-mwv): audio-only tunes (no ABC at all) must never attempt
  // to render the (broken, because `abc` is empty) ABC audio controls.
  const hasAbc = !!abc && abc.trim().length > 0

  // ── The rule (singing/audio-sources) ─────────────────────────────────────
  // The digital source (the abcjs piano playback) exists only when the tune's
  // digital notation is APPROVED — the same explicit-approval rule that
  // decides whether the live staff is rendered at all
  // (`resolveStaffInlineApproved`). A tune whose notation the site refuses to
  // show must not be heard either: the visitor would read the approved scan
  // and hear the unapproved digital version (issues #123, #139).
  //
  // `resolveAudioSources` owns the rule; this component only supplies what
  // it knows and renders the result.
  const resolution = useMemo(
    () => resolveAudioSources({ hasAbc, melismaStatus, hasRecording: recordingSources.length > 0 }),
    [hasAbc, melismaStatus, recordingSources.length],
  )
  const digitalAvailable = resolution.sources.includes('digital')
  const recordingAvailable = resolution.sources.includes('recording')

  // Phase 20-02 (D-11, Pitfall 1): audioSource value space changed from
  // 'abc' | 'soundcloud' to 'midi' | 'soundcloud'. The 'abc' literal here
  // was confusing (sounded like "ABC notation") and mis-mapped the MIDI
  // playback. The new 'midi' value aligns with the D-10 mirror notice copy
  // ("Piano player not available...") and the localStorage key name
  // `psalter.audioLastSelected`. Existing localStorage entries under the
  // legacy 'psalter-audio-source' key with value 'abc' migrate to 'midi'
  // on hydrate (see below).
  //
  // This state is the visitor's PREFERENCE (what they last chose), not what
  // is playing: the effective source below resolves the preference against
  // what the tune actually offers, so a remembered 'midi' falls back to the
  // recording when the digital notation is not approved.
  const [preferredSource, setPreferredSource] = useState<'midi' | 'soundcloud' | null>(null)
  const [audioSourceRestored, setAudioSourceRestored] = useState(false)
  const [showTour, setShowTour] = useState(false)

  /** The remembered choice, honoured only when it is still on offer. */
  const chosenSource = resolveChosenSource(
    preferredSource === 'midi' ? 'digital' : preferredSource === 'soundcloud' ? 'recording' : null,
    resolution,
  )
  const audioSource =
    chosenSource === 'digital' ? 'midi' : chosenSource === 'recording' ? 'soundcloud' : null

  useEffect(() => {
    if (visible) setHidden(false)
  }, [visible])

  // Phase 20-02 (D-11, Pitfall 1): migration-aware hydrate. Reads the new
  // `psalter.audioLastSelected` key first; falls back to the legacy
  // `psalter-audio-source` key for users who picked a source before this
  // change shipped. Old value 'abc' maps to new value 'midi'; 'soundcloud'
  // is unchanged. Writes the new key + removes the old key in the same
  // effect so the migration is one-shot and idempotent.
  // Quick fix: when `forceSource` is set (Legacy view's embedded MIDI
  // player), skip the localStorage read entirely — the popup player's last
  // selection is irrelevant to this instance, and reading it surfaced
  // SoundCloud in Legacy when the user had switched the popup earlier.
  useEffect(() => {
    if (forceSource) {
      setPreferredSource(forceSource)
      setAudioSourceRestored(true)
      return
    }
    try {
      const newRaw = window.localStorage.getItem('psalter.audioLastSelected')
      const oldRaw = window.localStorage.getItem('psalter-audio-source')
      if (newRaw === 'midi' || newRaw === 'soundcloud') {
        setPreferredSource(newRaw)
      } else if (oldRaw === 'abc' || oldRaw === 'soundcloud') {
        const resolved = oldRaw === 'abc' ? 'midi' : 'soundcloud'
        window.localStorage.setItem('psalter.audioLastSelected', resolved)
        window.localStorage.removeItem('psalter-audio-source')
        setPreferredSource(resolved)
      }
    } catch { /* ignore */ }
    setAudioSourceRestored(true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Phase 20-02 (D-11): write-only persistence to the NEW key. The old
  // `psalter-audio-source` key is no longer written — migration in the
  // hydrate effect above handles the existing entries. Suppressed when
  // `forceSource` is set so this instance can't pollute the popup's
  // shared localStorage key.
  //
  // 2026-12-15 (singing/audio-sources): what is written is the visitor's
  // PREFERENCE, never the effective source. The two used to be the same
  // thing; now they can differ — a visitor who prefers the piano keeps that
  // preference even on a tune whose digital notation is not approved and
  // where the recording is played instead. Writing the effective source
  // would turn that fallback into their standing preference for every other
  // tune, and the piano would never come back.
  //
  // A visitor who has never chosen anything has no stored preference at
  // all: each tune then plays its own default (the digital source when the
  // notation is approved, the recording otherwise).
  useEffect(() => {
    if (forceSource) return
    if (!audioSourceRestored) return
    if (!preferredSource) return
    try {
      window.localStorage.setItem('psalter.audioLastSelected', preferredSource)
    } catch { /* ignore */ }
  }, [preferredSource, audioSourceRestored, forceSource])

  useEffect(() => {
    if (audioSource === 'soundcloud' && isPlaying) onPlayingChange(false)
  }, [audioSource]) // eslint-disable-line react-hooks/exhaustive-deps

  // Phase 20-02 (D-10): mirror empty-URL notices verbatim. When the user has
  // picked SoundCloud but the active tune has no SoundCloud URL (or vice
  // versa for MIDI), surface a sonner toast explaining the gap and pointing
  // at the audio-mode toggle. Uses the existing toast-once ref pattern so a
  // repeated open/close of the bar doesn't fire the toast again.
  //
  // 2026-12-15 (singing/audio-sources): the rule now withholds a source
  // rather than offering it and then reporting it missing, so the "piano
  // player not available" notice can no longer fire for a missing recording.
  // What remains is the case where the visitor's REMEMBERED choice is not on
  // offer for this tune, and the bar silently plays the other source. That
  // deserves a word, because the control they expected is simply not there.
  const mirrorToastShownRef = useRef(false)
  useEffect(() => {
    if (!audioSourceRestored) return
    if (!preferredSource) return
    const rememberedIsDigital = preferredSource === 'midi'
    const rememberedAvailable = rememberedIsDigital ? digitalAvailable : recordingAvailable
    if (rememberedAvailable) {
      mirrorToastShownRef.current = false
      return
    }
    if (mirrorToastShownRef.current) return
    mirrorToastShownRef.current = true
    // Once per browser session, not once per tune. A visitor who prefers
    // the piano meets a fallback on every tune whose notation is not
    // approved; one notice per session explains it, and the rest are
    // silent. The key is per session (sessionStorage), so a new visit
    // starts fresh.
    try {
      if (window.sessionStorage.getItem(NOTICE_SESSION_KEY)) return
      window.sessionStorage.setItem(NOTICE_SESSION_KEY, '1')
    } catch { /* ignore */ }
    if (rememberedIsDigital && recordingAvailable) {
      toast('Piano player not available for this tune — playing the sung recording instead.')
    } else if (!rememberedIsDigital && digitalAvailable) {
      toast('Sung recording not available for this tune — playing the piano instead.')
    }
  }, [preferredSource, audioSourceRestored, digitalAvailable, recordingAvailable])

  // One-time tour: show on first player mount.
  //
  // 2026-12-15 (singing/audio-sources): the key is PER SURFACE. The tour is
  // one-time, but it used to be one-time *globally* — `psalter-player-toured`
  // — so the tune page (which mounts the bar immediately) consumed the hint
  // and the psalm sing view (which mounts it only when the visitor presses
  // play) never taught the toggle (issue #165).
  //
  // The legacy global key is still honoured on read for the TUNE surface,
  // where it was historically shown; the sing surface starts fresh, because
  // the whole point of the fix is that a visitor who met the hint on the tune
  // page still meets it in the sing view.
  useEffect(() => {
    // Only teach a switch that exists.
    if (!resolution.canSwitch) return
    try {
      // Reading the `localStorage` PROPERTY can itself throw (a sandboxed
      // frame, a split view), so the guard has to wrap the access, not only
      // the read inside `shouldShowTour`.
      if (shouldShowTour(window.localStorage, surface, resolution.canSwitch)) {
        setShowTour(true)
      }
    } catch { /* ignore */ }
  }, [resolution.canSwitch, surface])

  const dismissTour = () => {
    setShowTour(false)
    try { window.localStorage.setItem(tourKeyFor(surface), '1') } catch { /* ignore */ }
  }

  // 2026-12-15 (singing/audio-sources): the source switch is offered only
  // when the tune actually has more than one source. A tune whose digital
  // notation is not approved has only the recording, so there is nothing to
  // switch to and no switch is shown (and no hint is taught).
  const showScToggle = resolution.canSwitch && !hideSourceToggle
  const showDisclaimer = recordingAvailable && audioSource === 'soundcloud'
  const isScMode = audioSource === 'soundcloud'

  // 2026-12-21 (catalog/recording-providers): the bar's recording slot is
  // 56 pixels tall, and a video embed that small is NOT a player — the
  // provider renders a poster with the video element positioned off-screen,
  // so the embed looks like a recording and does nothing when it is tapped
  // (measured 2026-12-21: the smallest playable embed is 248x140). So when
  // the SoundCloud recording cannot play and the tune holds a recording on
  // the other provider, the bar grows to hold that recording at a size it
  // can actually play.
  //
  // The health question is asked HERE as well as in the recording player, so
  // that the bar can resize and the fallback can mount in the same breath.
  // The answer is cached per address, so it is one request.
  const recordingHealth = useRecordingHealth(
    soundcloudSource?.url ?? null,
    currentPagePath(),
  )
  const soundcloudDead = !!soundcloudSource && recordingHealth.state === 'dead'
  const youtubeSource = recordingSourceFor(recordingSources, 'youtube')
  const videoFallback = isScMode && soundcloudDead && youtubeSource !== null
  const fallbackSize = fallbackVideoSize(RECORDING_SLOT_HEIGHT)
  const barHeight = isScMode ? 'h-[80px]' : 'h-[44px]'
  /**
   * The bar's height while the fallback is playing.
   *
   * The fallback is a video, and the provider's smallest working player is
   * 144 pixels tall, so the bar is taller than its recording profile: the
   * video, and the line the lyrics disclaimer takes under it.
   *
   * It is an inline style rather than a class, because a class built from a
   * number is not a class the stylesheet can contain.
   */
  const fallbackBarHeight = fallbackSize.height + DISCLAIMER_ROW_HEIGHT
  /**
   * A forced source (Legacy view's embedded player) is only honoured when the
   * rule still offers it. When it does not — an unapproved tune — the bar
   * renders nothing at all, rather than silently playing the other source
   * (which in Legacy would duplicate the always-on SoundCloud iframe the
   * legacy view renders itself).
   */
  const forcedSourceUnavailable =
    forceSource !== undefined &&
    (forceSource === 'midi' ? !digitalAvailable : !recordingAvailable)
  /**
   * A tune with no sources at all offers no audio: the bar renders nothing
   * (the sing view hides its play button, and the tune page's bar is empty).
   */
  const noSources = resolution.sources.length === 0

  // Quick task 260713-a5b: on a FRESH mount into SoundCloud mode, the
  // <iframe> element is newly created concurrently with the AbcAudioControls
  // subtree unmounting AND the bar's 44px->80px `duration-200` layout
  // transition. Diagnostic evidence (260713-a5b diagnostic.js, run against
  // the real app via the Playwright daemon) directly caught the fresh
  // iframe being inserted while the bar's own rectHeight was still
  // mid-transition (e.g. 64.78px, climbing toward 80px), which is the exact
  // race that can abort the widget's api-widget.soundcloud.com/me bootstrap
  // fetch and leave the static Download/privacy-policy fallback rendered
  // instead of the interactive player. On a later tune switch (isScMode
  // already true) the SAME iframe element persists and only its `src`
  // changes — that path is unaffected and already worked before this fix.
  // Deferring the iframe's FIRST mount until after the bar's transition has
  // had time to settle removes this race: `scIframeReady` gates only the
  // very first insertion of the iframe into SC mode, not any later src swap.
  const [scIframeReady, setScIframeReady] = useState(false)

  useEffect(() => {
    if (!isScMode) {
      // Reset so a future re-entry into SC mode defers again.
      setScIframeReady(false)
      return
    }
    let rafId: number | null = null
    let timeoutId: ReturnType<typeof setTimeout> | null = null
    // Double rAF lets the browser commit + paint the 44px->80px layout
    // transition's starting frame; the trailing timeout (220ms, just past
    // the 200ms `duration-200` transition) ensures the bar has visually
    // settled at its final 80px size before the iframe is ever inserted.
    rafId = requestAnimationFrame(() => {
      rafId = requestAnimationFrame(() => {
        timeoutId = setTimeout(() => setScIframeReady(true), 220)
      })
    })
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      if (timeoutId !== null) clearTimeout(timeoutId)
    }
  }, [isScMode])

  // Plan 04.9.14-03 (Task 4): report actual rendered height to the caller so
  // the scrollable content area can reserve exactly enough bottom padding
  // (handles both the compact h-[44px] and SoundCloud h-[80px] profiles).
  // Reports 0 when the bar is not mounted/visible so callers don't reserve
  // space for a collapsed/auto-hidden bar.
  useEffect(() => {
    if (!onHeightChange) return
    if (!mounted || hidden) {
      onHeightChange(0)
      return
    }
    const el = rootRef.current
    // The bar renders nothing when the tune offers no audio at all
    // (`noSources`) or when a forced source is unavailable
    // (`forcedSourceUnavailable`) — in that case the caller must reserve
    // no bottom space, so report 0.
    if (!el) {
      onHeightChange(0)
      return
    }
    const report = () => onHeightChange(visible ? el.offsetHeight : 0)
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, hidden, visible, isScMode, noSources, forcedSourceUnavailable])

  const handleEnd = (e: TransitionEvent) => {
    if (e.propertyName !== 'transform' && e.propertyName !== 'opacity') return
    if (!visible) setHidden(true)
  }

  if (!mounted) return null

  // 2026-12-15 (singing/audio-sources): a tune that offers NO audio source
  // gets no bar at all — there is nothing for the visitor to play, and an
  // empty bar with a "Loading recording..." placeholder would be a lie.
  // Same for a forced source that the rule withholds: the Legacy view's
  // embedded player must not silently become the other source.
  if (noSources || forcedSourceUnavailable) return null

  const isFixed = variant === 'fixed'
  const isInline = variant === 'inline'
  const isFlow = variant === 'flow'

  return (
    <div
      ref={rootRef}
      data-play-mini-bar
      aria-hidden={!visible}
      onTransitionEnd={handleEnd}
      className={cn(
        'z-40 flex items-center gap-1',
        barHeight,
        isFixed && 'fixed',
        isFixed && 'inset-x-0 bottom-[44px] px-1.5 border-t border-border/40 psalter-frost [--psalter-frost-blur:4px] [--psalter-frost-tint:90%]',
        isFixed && 'md:ml-auto md:max-w-md md:w-auto md:bottom-[56px] md:right-4 md:rounded-lg md:border md:border-border/40 md:shadow-lg md:px-2',
        // Plan 04.9.14-03 (Task 2): "inline" variant is used inside SingingView,
        // where it must sit fixed directly ABOVE GlassBottomBar (h-11/h-13 +
        // safe-area padding) rather than flow inline in the document (the old
        // behavior placed it at the true bottom of the page, requiring scroll).
        isInline && 'fixed inset-x-0 px-1.5 border-t border-border/40 psalter-frost [--psalter-frost-blur:12px] [--psalter-frost-tint:90%]',
        isInline && 'bottom-[calc(2.75rem+max(env(safe-area-inset-bottom)-12px,0px))]',
        isInline && 'md:bottom-[calc(3.25rem+max(env(safe-area-inset-bottom)-12px,0px))]',
        // md:right calc aligns the card's right edge with GlassBottomBar's centered
        // max-w-4xl (56rem) column + its px-2 (0.5rem) — i.e. directly above the Gear
        // button — instead of pinning to the far viewport edge (quick task 260712-lp9,
        // bug b). Scoped to md: ONLY; mobile keeps the unprefixed `inset-x-0` full-width
        // layout above, which must not regress.
        isInline && 'md:inset-x-auto md:right-[calc(max(0px,(100vw_-_56rem)/2)_+_0.5rem)] md:max-w-md md:w-auto md:rounded-lg md:border md:border-border/40 md:shadow-lg md:px-2',
        // 2026-08-16 (Phase 16 R3): 'flow' variant renders in document flow
        // (position:static), used on /tunes/[slug] between the tune name and
        // the tabs. No fixed/inset-x/bottom — the bar scrolls with the page
        // like normal content. A border + rounded card frames it as an audio
        // element rather than chrome. translate-y/opacity transitions are
        // skipped in flow mode (the bar is always visible if visible=true).
        // Phase 21 fqz polish: `embedded` (Legacy view) drops `w-full` so the
        // surrounding flex container can shrink-wrap + center the bar to its
        // controls instead of stretching to the full column width.
        isFlow && !embedded && 'w-full',
        isFlow && 'relative rounded-lg border border-border/40 psalter-frost [--psalter-frost-blur:4px] [--psalter-frost-tint:90%] px-2 shadow-sm',
        isFlow && 'translate-y-0 opacity-100',
        'transition-all duration-200 ease-out',
        'motion-reduce:translate-y-0 motion-reduce:!transition-opacity motion-reduce:duration-100',
        visible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0',
      )}
      style={{
        ...(hidden ? { display: 'none' } : {}),
        // The fallback is a video, and the bar grows to hold it. The height
        // is an inline style because it is a number, not a class.
        ...(videoFallback ? { height: `${fallbackBarHeight}px` } : {}),
      }}
    >
      {/* B(d): Collapse button is left-most. 2026-08-16: omitted entirely in
          'flow' mode — the bar lives in document flow, so there's no
          floating-chrome state to collapse back to (a prior CSS-selector
          approach to hide it left `visible:true` / `display:flex` in
          production; not rendering it at all is the reliable fix). */}
      {!isFlow && (
        <button
          type="button"
          aria-label="Collapse player"
          onClick={onCollapse}
          className="h-9 w-8 inline-flex items-center justify-center shrink-0"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
      )}

      {/* B(e): abc/SoundCloud toggle. 2026-08-16 (icon review round): user
          picked Piano (was Music note) for "on recording, tap to switch to
          digital" — reviewed via a side-by-side mockup sent over Telegram.
          Film for "on digital, tap to switch to recording" is unchanged.
          Phase 21 fqz polish: hidden in the Legacy-view embedded player via
          `hideSourceToggle` — Legacy has its own MIDI-only audio surface, so
          the popup-style source switch would be unreachable / confusing. */}
      {showScToggle && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              // Switch to the OTHER source (both are on offer — the switch is
              // only shown when there is more than one).
              const next = audioSource === 'midi' ? 'soundcloud' : 'midi'
              setPreferredSource(next)
              dismissTour()
            }}
            aria-label={audioSource === 'midi' ? 'Switch to recording' : 'Switch to digital audio'}
            aria-describedby={showTour ? 'audio-source-tour' : undefined}
            data-audio-source-toggle
            data-mode={audioSource}
            className={cn(
              // 260918-#13: permanent 1.5px ring around the toggle makes it
              // discoverable in both modes (was invisible until the user
              // happened to notice the icon swap). The ring uses the brand
              // primary in SC mode and the muted ring in ABC mode.
              "relative h-9 w-9 inline-flex items-center justify-center rounded-md active:scale-[0.90] transition-[transform,color,background-color,box-shadow] duration-75 shrink-0 border-2",
              isScMode
                ? "bg-foreground text-background border-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground border-muted-foreground/40 hover:border-foreground/70",
            )}
          >
            {isScMode ? <Piano className="h-4 w-4" /> : <Film className="h-4 w-4" />}
            {/* 260918-#13: arrow indicator directly under the toggle. Visible
                whenever the toggle renders so users know it's interactive and
                points to where the popup will appear. */}
            <span
              aria-hidden
              className={cn(
                "absolute -bottom-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[5px]",
                isScMode ? "border-t-foreground" : "border-t-muted-foreground/60",
              )}
            />
          </button>
          {/* B(f): One-time tour.
              2026-12-15 (singing/audio-sources): the popover is anchored to
              the TOGGLE, but LEFT-ALIGNED with it rather than CENTRED on it,
              and its copy WRAPS instead of being `whitespace-nowrap`. A
              popover centred on the toggle started about 90 px off the left
              edge of a 390 px phone — it was clipped (issues #126, #114).
              Left-aligned with the toggle, and bounded by the viewport
              (`w-[min(18rem,calc(100vw-1.5rem))]`), the whole of it stays
              inside the screen at every width.

              role=dialog + aria-modal gives screen readers a clear
              announcement; id is referenced by aria-describedby on the
              toggle so the description is announced when the popup is up.
              The popup is auto-dismissed on click of the toggle too. */}
          {showScToggle && showTour && (
            <div
              id="audio-source-tour"
              role="dialog"
              aria-modal="false"
              aria-label="Tap to change audio format"
              data-audio-source-tour
              className="absolute bottom-full left-0 z-50 mb-3 w-[min(18rem,calc(100vw-1.5rem))] sm:w-64"
            >
              <div className="bg-popover text-popover-foreground rounded-lg px-3 py-2 text-xs shadow-lg border">
                <p className="font-medium">Tap here to change audio format</p>
                <button
                  onClick={dismissTour}
                  className="mt-1 text-muted-foreground hover:text-foreground underline"
                >
                  Got it
                </button>
                <div className="absolute top-full left-[1.125rem] -mt-px">
                  <div className="w-2 h-2 bg-popover border-r border-b rotate-45 -translate-y-1" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* The recording slot. A column, so that the recording and the
          lyrics disclaimer stack at a height the bar can be sized to:
          a video fallback is taller than the SoundCloud widget, and the
          bar's height has to know by how much. */}
      <div className="flex-1 min-w-0 overflow-x-auto flex flex-col items-start">
        {audioSource === 'midi' && digitalAvailable ? (
          <AbcAudioControls
            abc={abc}
            isPlaying={isPlaying}
            onPlayingChange={onPlayingChange}
            label="Tune audio controls"
          />
        ) : scIframeReady || !soundcloudSource ? (
          <>
            {/* B(c): the embed fits in the 80px bar.
                2026-12-16 (catalog/recording-failsafe): the player is mounted
                through RecordingEmbed, which asks the site whether the
                recording can still play and replaces it with a plain notice
                when it cannot — so the visitor is never met with
                SoundCloud's "You have not provided a valid SoundCloud URL".
                The widget's localStorage access still needs
                allow-same-origin (see the comment on RecordingEmbed).

                2026-12-21 (catalog/recording-providers): the source player
                resolves the recording from every provider the tune holds a
                recording on. The SoundCloud one plays in place; the YouTube
                one is the fallback, and it plays in this same slot, at this
                slot's height — nothing is opened over the page. */}
            <RecordingSourcePlayer
              sources={recordingSources}
              tuneName={tuneName ?? null}
              height={RECORDING_SLOT_HEIGHT}
              recordingDead={soundcloudDead}
              className="rounded-md border border-border shrink-0"
              disclaimer={
                showDisclaimer ? (
                  <span data-audio-disclaimer aria-live="polite" className="ml-2 text-xs italic text-muted-foreground truncate max-w-[200px] shrink-0">
                    Lyrics in recording may not match current psalm
                  </span>
                ) : null
              }
            />
          </>
        ) : (
          // Quick task 260713-a5b: placeholder occupies the same flex-1 slot
          // while the bar's SC-mode 80px layout settles, so the iframe never
          // mounts into a still-animating container (see scIframeReady effect
          // above). Keeps ResizeObserver-reported height correct immediately.
          <span
            data-sc-iframe-loading
            className="text-xs italic text-muted-foreground truncate"
          >
            Loading recording...
          </span>
        )}
      </div>
    </div>
  )
}
