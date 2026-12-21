'use client'

/**
 * RecordingSourcePlayer — the recording a tune offers, whichever provider
 * holds it.
 *
 * The site's recording is resolved from every recording the tune holds: the
 * SoundCloud recording first, the YouTube recording second. The SoundCloud
 * recording is played in place, exactly as it always has been. The YouTube
 * recording is the **fallback**: it is what is played when the SoundCloud
 * recording cannot play, so that a track deleted on somebody else's account
 * does not leave the tune with no recording at all.
 *
 * The provider is never offered to the visitor as a choice. A recording is
 * one audio source, however it is hosted.
 *
 * A YouTube recording is a 16:9 embed, which does not fit the sing view's
 * 80-pixel mini bar, so it is played in a `RecordingPanel` — a full-viewport
 * surface that changes nothing about the sing view.
 */

import { useState, type ReactNode } from 'react'
import { Play } from 'lucide-react'
import {
  recordingSourceFor,
  type RecordingSource,
} from '@/lib/recording-providers'
import { currentPagePath, useRecordingHealth } from '@/hooks/useRecordingHealth'
import { RecordingEmbed } from './RecordingEmbed'
import { YouTubeRecordingEmbed } from './YouTubeRecordingEmbed'
import { RecordingPanel } from './RecordingPanel'

export interface RecordingSourcePlayerProps {
  /** The recordings the tune holds, in the order they are offered. */
  sources: RecordingSource[]
  /** The tune's name, for the player's title. */
  tuneName?: string | null
  /** The height of the inline player, in pixels. */
  height?: number
  /** The inline player's classes. */
  className?: string
  /** Shown with the recording — the lyrics disclaimer. */
  disclaimer?: ReactNode
  /** Extra attributes for the iframe (e.g. `data-legacy-soundcloud`). */
  dataAttributes?: Record<string, string>
  /** Whether the inline player starts by itself. */
  autoPlay?: boolean
}

export function RecordingSourcePlayer({
  sources,
  tuneName,
  height = 56,
  className = '',
  disclaimer,
  dataAttributes,
  autoPlay = false,
}: RecordingSourcePlayerProps) {
  const [panelOpen, setPanelOpen] = useState(false)

  const soundcloud = recordingSourceFor(sources, 'soundcloud')
  const youtube = recordingSourceFor(sources, 'youtube')

  // The SoundCloud recording's health. The answer is cached per address, so
  // asking here and asking inside `RecordingEmbed` is one request.
  const health = useRecordingHealth(soundcloud?.url ?? null, currentPagePath())
  const soundcloudDead = soundcloud !== null && health.state === 'dead'

  if (!soundcloud && !youtube) return null

  // The SoundCloud recording plays in place, unless it cannot play.
  if (soundcloud && !soundcloudDead) {
    return (
      <RecordingEmbed
        url={soundcloud.url}
        tuneName={tuneName ?? null}
        title={`SoundCloud: ${tuneName ?? 'recording'}`}
        height={height}
        className={className}
        footer={disclaimer}
        dataAttributes={dataAttributes}
        autoPlay={autoPlay}
      />
    )
  }

  // The YouTube recording is what is left. It does not fit the bar, so it
  // is offered in a panel.
  if (!youtube) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setPanelOpen(true)}
        data-recording-panel-trigger
        className="flex items-center gap-2 rounded-md border border-border px-2 py-1 text-sm text-muted-foreground hover:text-foreground active:scale-[0.98] transition-all duration-75"
      >
        <Play className="h-4 w-4 fill-current" />
        <span>Play recording</span>
      </button>
      {disclaimer ? (
        <span
          data-audio-disclaimer
          aria-live="polite"
          className="ml-2 text-xs italic text-muted-foreground truncate max-w-[200px] shrink-0"
        >
          {disclaimer}
        </span>
      ) : null}
      <RecordingPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title={`Recording: ${tuneName ?? 'tune'}`}
        footer={disclaimer}
      >
        <YouTubeRecordingEmbed
          url={youtube.url}
          embedUrl={youtube.embedUrl ?? ''}
          tuneName={tuneName ?? null}
          title={`YouTube: ${tuneName ?? 'recording'}`}
          dataAttributes={dataAttributes}
        />
      </RecordingPanel>
    </>
  )
}
