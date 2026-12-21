'use client'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { AbcAudioControls } from '@/components/singing/AbcAudioControls'
import { buildEmbedSrc } from '@/components/recording/RecordingEmbed'
import { RecordingSourcePlayer } from '@/components/recording/RecordingSourcePlayer'
import type { TuneRow } from '@/components/TuneTable'
import { resolveRecordingUrl } from '@/lib/recording-health'
import {
  resolveRecordingSources,
  type RecordingSource,
} from '@/lib/recording-providers'
import { resolveAudioSources, type AudioSourceResolution } from '@/lib/audio-sources'

/**
 * TLIST-04 / D-08: the inline player that expands beneath a /tunes row.
 *
 * The user must be able to SWITCH between the SoundCloud recording and the ABC player (synthesised
 * audio playback of the tune's ABC notation) in place. Both tabs are always reachable; each shows its
 * own empty state when it has nothing to display. This mirrors the existing Recording/ABC toggle in
 * PlayMiniBar (src/components/singing/PlayMiniBar.tsx) — audio only, no sheet-music rendering.
 *
 * 2026-12-17 (catalog/tune-list-audio): the sources offered here are the
 * sources the site offers for that tune — `resolveAudioSources`, the same
 * helper the sing view and the tune page use. The digital (ABC) source
 * exists only where the tune's notation is approved, so a tune the site has
 * not approved was audible here while being refused everywhere else.
 */
export type PlayerTab = 'recording' | 'abc'

/**
 * The fields the rule needs. Every one of them is optional, so that the
 * helpers can be called with a partial tune (a recording on its own, a
 * decision on its own) — a full `TuneRow` satisfies this shape.
 */
type MediaTune = {
  abcNotation?: string | null
  abcSatb?: string | null
  staffPages?: string[]
  solfegePages?: string[]
  soundcloudUrl?: string | null
  /** The tune's YouTube recording, if it holds one — the fallback recording. */
  youtubeUrl?: string | null
  /**
   * The tune's latest explicit melisma decision; null or undefined when it
   * has no decision row. Only `approved` counts — the site's rule is
   * explicit approval only.
   */
  melismaStatus?: string | null
}

export function hasTuneAbc(tune: Pick<MediaTune, 'abcNotation' | 'abcSatb'>): boolean {
  return !!(tune.abcNotation?.trim() || tune.abcSatb?.trim())
}

export function hasTuneImages(tune: Pick<MediaTune, 'staffPages' | 'solfegePages'>): boolean {
  return (tune.staffPages?.length ?? 0) > 0 || (tune.solfegePages?.length ?? 0) > 0
}

/**
 * The recording URL this row may play.
 *
 * 2026-12-15 (catalog/recording-health): the stored URL is resolved before
 * it is offered — a deleted track is replaced by the congregation's live
 * recording of the same tune where one exists, and offered as nothing where
 * none does. The raw URL is kept for the CSV export (D-11); this is what
 * the player uses.
 */
export function tuneRecordingUrl(tune: Pick<MediaTune, 'soundcloudUrl'>): string | null {
  return resolveRecordingUrl(tune.soundcloudUrl).url
}

/**
 * The recordings this row may play.
 *
 * 2026-12-21 (catalog/recording-providers): the recording is resolved from
 * every provider the tune holds one on, so a row whose SoundCloud recording
 * has gone can still play the tune's other recording.
 */
export function tuneRecordingSources(
  tune: Pick<MediaTune, 'soundcloudUrl' | 'youtubeUrl'>,
): RecordingSource[] {
  return resolveRecordingSources({
    soundcloudUrl: tune.soundcloudUrl,
    youtubeUrl: tune.youtubeUrl,
  })
}

/**
 * The audio sources this row may offer — the site's rule, not the row's own.
 *
 * `resolveAudioSources` is the one place that rule lives: the digital
 * source needs digital notation AND an approved melisma decision; the
 * recording source needs a recording; a switch is offered only where there
 * is more than one source.
 */
export function tuneAudioSources(tune: MediaTune): AudioSourceResolution {
  return resolveAudioSources({
    hasAbc: hasTuneAbc(tune),
    melismaStatus: tune.melismaStatus,
    hasRecording: tuneRecordingSources(tune).length > 0,
  })
}

/** Drives whether the Recording-column toggle icon renders at all — "nothing to show, nothing rendered". */
export function hasAnyTuneMedia(tune: MediaTune): boolean {
  return tuneAudioSources(tune).sources.length > 0
}

export function initialPlayerTab(tune: MediaTune): PlayerTab {
  return tuneAudioSources(tune).sources.includes('recording') ? 'recording' : 'abc'
}

/** Derived at render time only. Never written back to tune.soundcloudUrl — CSV export must keep the raw URL (D-11). */
export function buildSoundcloudEmbedSrc(soundcloudUrl: string): string {
  return buildEmbedSrc(soundcloudUrl, true, false)
}

export function TuneRowInlinePlayer({ tune }: { tune: TuneRow }) {
  const tuneName = tune.name ?? `Tune ${tune.id}`
  const resolution = useMemo(() => tuneAudioSources(tune), [tune])
  const [tab, setTab] = useState<PlayerTab>(() => initialPlayerTab(tune))
  const abc = tune.abcSatb?.trim() || tune.abcNotation?.trim() || ''
  const recordingSources = useMemo(() => tuneRecordingSources(tune), [tune])

  const showRecording = resolution.sources.includes('recording')
  const showAbc = resolution.sources.includes('digital')
  // The switch is offered only where there are two sources (as everywhere
  // else on the site). With one source, that source is simply offered.
  const showSwitch = resolution.canSwitch
  // The ABC tab is the 'digital' source; the recording tab is 'recording'.
  const sourceOf = (t: PlayerTab) => (t === 'abc' ? 'digital' : t)
  const activeTab: PlayerTab = resolution.sources.includes(sourceOf(tab))
    ? tab
    : resolution.sources[0] === 'recording'
      ? 'recording'
      : 'abc'

  return (
    <div className="space-y-3">
      {/* Segmented Recording / ABC player toggle — Button pair per UI-SPEC Patterns 1, not shadcn tabs. */}
      {showSwitch && (
        <div className="flex gap-1">
          <Button variant={activeTab === 'recording' ? 'default' : 'outline'} size="xs"
            onClick={() => setTab('recording')} aria-pressed={activeTab === 'recording'}>Recording</Button>
          <Button variant={activeTab === 'abc' ? 'default' : 'outline'} size="xs"
            onClick={() => setTab('abc')} aria-pressed={activeTab === 'abc'}>ABC Player</Button>
        </div>
      )}

      {activeTab === 'recording' && (
        recordingSources.length > 0 ? (
          // 2026-12-16 (catalog/recording-failsafe): a recording that cannot
          // play is replaced by a plain notice instead of SoundCloud's error
          // frame. The player starts by itself here, so it is not mounted
          // until the answer is in.
          // 2026-12-21 (catalog/recording-providers): the recording is
          // resolved from every provider, so a row whose SoundCloud recording
          // has gone plays the tune's other recording instead of nothing.
          <RecordingSourcePlayer
            sources={recordingSources}
            tuneName={tuneName}
            height={96}
            className="rounded-md border border-border"
            autoPlay
          />
        ) : (
          <p className="text-sm text-muted-foreground">No recording available yet.</p>
        )
      )}

      {activeTab === 'abc' && (
        showAbc ? (
          <AbcAudioControls abc={abc} label={`${tuneName} audio controls`} />
        ) : (
          <p className="text-sm text-muted-foreground">No ABC audio available for this tune yet.</p>
        )
      )}
    </div>
  )
}
