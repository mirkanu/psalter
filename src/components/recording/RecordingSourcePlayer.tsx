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
 * The fallback is played **inline, in the very slot the SoundCloud recording
 * occupies** — the same position in the page, the same height, the same
 * surrounding chrome. There is no panel and no modal: an overlay that covers
 * the lyrics is a recording that is not really offered, and the sing view
 * exists so that the visitor can read the words and sing. The fallback's
 * width follows the video's own 16:9 aspect, so the slot never grows and the
 * video is never distorted.
 */

import type { ReactNode } from 'react'
import {
  recordingSourceFor,
  type RecordingSource,
} from '@/lib/recording-providers'
import { currentPagePath, useRecordingHealth } from '@/hooks/useRecordingHealth'
import { RecordingEmbed } from './RecordingEmbed'
import { YouTubeRecordingEmbed } from './YouTubeRecordingEmbed'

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

/**
 * The width of a 16:9 video at a given height.
 *
 * The fallback takes the slot's height, so this is what keeps the video in
 * the same box the SoundCloud recording occupied.
 */
export function videoWidthForHeight(height: number): number {
  return Math.round((height * 16) / 9)
}

/**
 * The data attributes for the fallback's iframe.
 *
 * A surface marks the SoundCloud recording's iframe with its provider's name
 * (`data-legacy-soundcloud`); the fallback is the other provider, so the
 * attribute follows the recording that is actually played.
 */
function fallbackDataAttributes(
  dataAttributes: Record<string, string> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(dataAttributes ?? {})) {
    out[key.replace(/soundcloud/gi, 'youtube')] = value
  }
  return out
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
  const soundcloud = recordingSourceFor(sources, 'soundcloud')
  const youtube = recordingSourceFor(sources, 'youtube')

  // The SoundCloud recording's health. The answer is cached per address, so
  // asking here and asking inside `RecordingEmbed` is one request.
  const health = useRecordingHealth(soundcloud?.url ?? null, currentPagePath())
  const soundcloudDead = soundcloud !== null && health.state === 'dead'

  if (!soundcloud && !youtube) return null

  // The SoundCloud recording plays in place, unless it cannot play and the
  // tune holds a recording on the other provider. When it cannot play and
  // there is no fallback, it is still rendered — the plain notice that
  // replaces a dead recording is the right answer there.
  if (soundcloud && !(soundcloudDead && youtube)) {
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

  // The fallback: the tune's recording on the other provider, played in the
  // very slot the SoundCloud recording would have occupied.
  if (!youtube) return null

  return (
    <YouTubeRecordingEmbed
      url={youtube.url}
      embedUrl={youtube.embedUrl ?? ''}
      tuneName={tuneName ?? null}
      title={`YouTube: ${tuneName ?? 'recording'}`}
      height={height}
      width={videoWidthForHeight(height)}
      className={className}
      footer={disclaimer}
      dataAttributes={fallbackDataAttributes(dataAttributes)}
    />
  )
}
