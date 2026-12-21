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
 * occupies** — the same position in the page, the same surrounding chrome,
 * and the lyrics still on the page. There is no panel and no modal: an
 * overlay that covers the lyrics is a recording that is not really offered.
 *
 * The fallback's size is the provider's own minimum: a video embed smaller
 * than 248×140 is not a player at all (see `fallbackVideoSize`), so a slot
 * that is too small for one grows to hold it. The sing view's mini bar, for
 * instance, is 56 pixels tall in recording mode, and a 56-pixel embed is a
 * poster that does nothing when it is tapped.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  fallbackVideoSize,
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
  /**
   * Whether the recording that would play here is known to be dead.
   *
   * A surface that has to resize its slot when the fallback takes over
   * (the sing view's mini bar) asks the health question itself, so that it
   * can resize and mount the fallback in the same breath. This prop carries
   * that answer down; without it the player asks the question itself.
   */
  recordingDead?: boolean
}

/**
 * How long the fallback waits before it is mounted.
 *
 * A slot that grows to hold the fallback grows with a transition, and the
 * fallback is taller than the slot it replaces. Mounting it before the
 * growth has settled would have it hanging out of a bar that has not yet
 * reached its full height.
 */
const FALLBACK_MOUNT_DELAY_MS = 260

/**
 * The margin the mount timer waits beyond the delay itself.
 *
 * A timer may fire a millisecond or two early, and the readiness is
 * measured against the clock rather than against the timer.
 */
const FALLBACK_MOUNT_MARGIN_MS = 25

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
  recordingDead,
}: RecordingSourcePlayerProps) {
  const soundcloud = recordingSourceFor(sources, 'soundcloud')
  const youtube = recordingSourceFor(sources, 'youtube')

  // The SoundCloud recording's health. The answer is cached per address, so
  // asking here and asking inside `RecordingEmbed` is one request.
  const health = useRecordingHealth(soundcloud?.url ?? null, currentPagePath())
  const soundcloudDead =
    recordingDead ?? (soundcloud !== null && health.state === 'dead')

  // The fallback is mounted only once the slot has finished growing to
  // hold it. The moment the fallback takes over is remembered, rather than
  // a boolean, so that the frame in which it takes over does not mount the
  // player and then take it away again.
  const fallbackActive = soundcloudDead && youtube !== null
  const fallbackSinceRef = useRef<number | null>(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!fallbackActive) {
      fallbackSinceRef.current = null
      return
    }
    const since = Date.now()
    fallbackSinceRef.current = since
    setNow(since)
    const timer = setTimeout(
      () => setNow(Date.now()),
      FALLBACK_MOUNT_DELAY_MS + FALLBACK_MOUNT_MARGIN_MS,
    )
    return () => clearTimeout(timer)
  }, [fallbackActive])
  const fallbackReady =
    !fallbackActive ||
    (fallbackSinceRef.current !== null &&
      now - fallbackSinceRef.current >= FALLBACK_MOUNT_DELAY_MS)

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

  // Until the slot has grown, the slot keeps its own size and says so.
  if (!fallbackReady) {
    return (
      <span
        data-recording-fallback-waiting
        style={{ height: `${height}px` }}
        className="flex items-center text-xs italic text-muted-foreground"
      >
        Loading recording...
      </span>
    )
  }

  const size = fallbackVideoSize(height)

  return (
    <YouTubeRecordingEmbed
      url={youtube.url}
      embedUrl={youtube.embedUrl ?? ''}
      tuneName={tuneName ?? null}
      title={`YouTube: ${tuneName ?? 'recording'}`}
      height={size.height}
      width={size.width}
      className={className}
      footer={disclaimer}
      dataAttributes={fallbackDataAttributes(dataAttributes)}
    />
  )
}
