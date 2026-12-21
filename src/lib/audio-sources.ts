/**
 * audio-sources — which audio sources a tune offers, and which of them may be
 * switched between.
 *
 * The rule the site already applies to *notation* is applied here to *audio*:
 * a visitor is offered the audio of a notation the site does not show them.
 *
 * The site's editorial rule is explicit approval only (`resolveStaffInlineApproved`
 * in `inline-staff-gating.ts`): a tune's digital (abcjs) notation is shown as
 * live staff only when its melisma decision is `approved`. A tune whose
 * decision is `not_approved` — or which has no decision row at all — renders
 * its **scanned score sheet** instead. Its MIDI playback, however, was the
 * digital notation regardless, so the visitor read the approved scan and heard
 * the unapproved digital version (issues #123, #139).
 *
 * So the digital audio source exists only when the digital notation is
 * approved. The recording source exists only when there is a recording — on
 * any provider the site holds a recording on.
 *
 * Pure functions, no React and no database: the caller supplies what it knows
 * about the tune.
 */

import { resolveStaffInlineApproved } from './inline-staff-gating'

/** The two audio sources the sing view can offer. */
export type AudioSource = 'digital' | 'recording'

export interface AudioSourceOptions {
  /** The tune has digital (abcjs) notation at all. */
  hasAbc: boolean
  /**
   * The tune's latest explicit melisma decision. `null` means no decision row
   * exists. Only the exact string `approved` counts as approval — the same
   * explicit-approval rule the inline staff uses.
   */
  melismaStatus: string | null | undefined
  /**
   * The tune has a recording, on whichever provider holds it.
   *
   * A recording is one audio source however it is hosted: a tune whose only
   * recording is on YouTube offers the recording source exactly as a tune
   * whose recording is on SoundCloud does.
   */
  hasRecording: boolean
}

export interface AudioSourceResolution {
  /** The sources on offer, in the order they are presented. */
  sources: AudioSource[]
  /** Whether the visitor can switch between them (more than one source). */
  canSwitch: boolean
  /** The source to play when the visitor has no preference: null when there is none. */
  defaultSource: AudioSource | null
}

/**
 * Explicit approval only: `approved` and nothing else.
 *
 * Delegates to `resolveStaffInlineApproved()` — the same helper that decides
 * whether the live staff notation is rendered at all — so the audio rule and
 * the notation rule cannot drift apart (tasks 1.2 of the change).
 */
export function isApprovedMelisma(status: string | null | undefined): boolean {
  return resolveStaffInlineApproved(status)
}

/**
 * The rule: the digital source needs digital notation **and** an approved
 * melisma decision; the recording source needs a recording URL; a switch is
 * offered only when there is more than one source.
 */
export function resolveAudioSources(opts: AudioSourceOptions): AudioSourceResolution {
  const digital = opts.hasAbc && isApprovedMelisma(opts.melismaStatus)
  const recording = opts.hasRecording
  const sources: AudioSource[] = []
  if (digital) sources.push('digital')
  if (recording) sources.push('recording')
  return {
    sources,
    canSwitch: sources.length > 1,
    defaultSource: sources.length > 0 ? sources[0] : null,
  }
}

/**
 * The source the visitor's remembered choice resolves to: their choice when it
 * is among the available sources, otherwise the only available one, otherwise
 * null. A visitor whose last choice was the digital playback of a tune that is
 * no longer approved falls back to the recording rather than to nothing.
 */
export function resolveChosenSource(
  remembered: AudioSource | null | undefined,
  resolution: AudioSourceResolution,
): AudioSource | null {
  if (remembered && resolution.sources.includes(remembered)) return remembered
  return resolution.defaultSource
}

/** The surfaces the one-time audio-source hint can be shown on. */
export type TourSurface = 'sing' | 'tune'

/**
 * The legacy GLOBAL hint key. Before 2026-12-15 the hint was one-time
 * globally, so a visitor who saw it on one surface never saw it on the other.
 */
export const LEGACY_TOUR_KEY = 'psalter-player-toured'

/** The per-surface hint key (issue #165). */
export function tourKeyFor(surface: TourSurface): string {
  return `${LEGACY_TOUR_KEY}:${surface}`
}

/** The slice of `Storage` this module needs. */
export interface TourStorage {
  getItem(key: string): string | null
}

/**
 * Whether the one-time hint should be shown on this surface.
 *
 * The hint is one-time **per surface**: meeting it on the tune page must not
 * consume it on the psalm sing view (issue #165). The legacy global key is
 * still honoured on the TUNE surface, where it was historically shown, so a
 * returning visitor is not re-taught what they already know; the sing surface
 * starts fresh, because the whole point of the fix is that a visitor who met
 * the hint on the tune page still meets it in the sing view.
 *
 * A hint is never offered for a tune that has only one source — there is no
 * switch to teach.
 */
export function shouldShowTour(
  storage: TourStorage,
  surface: TourSurface,
  canSwitch: boolean,
): boolean {
  if (!canSwitch) return false
  try {
    if (storage.getItem(tourKeyFor(surface)) !== null) return false
    if (surface === 'tune' && storage.getItem(LEGACY_TOUR_KEY) !== null) return false
    return true
  } catch {
    // A storage that throws (private mode, disabled cookies) must not break
    // the player: show the hint rather than fail.
    return canSwitch
  }
}
