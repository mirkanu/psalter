'use client'

/**
 * YouTubeRecordingEmbed — the YouTube player, with the failsafe.
 *
 * The mirror of `RecordingEmbed`, which plays a SoundCloud recording. A
 * YouTube embed is a cross-origin iframe like the SoundCloud widget, so a
 * deleted or private video shows YouTube's own error inside the frame and
 * the page cannot read it. The same rule applies, and the same answer comes
 * from the same place: the page asks the site's own server
 * (`/api/recordings/health`) whether the recording can still play, and the
 * recording is replaced by a plain notice when it cannot.
 *
 * The rules:
 *
 *   - A recording that is known to be dead is NOT shown. A plain notice
 *     takes its place, and the rest of the page is unchanged.
 *   - A recording whose health cannot be established IS shown. A check that
 *     fails, times out or is never answered must not stop a visitor hearing
 *     the tune.
 *   - While the answer is awaited the player is mounted but not visible, so
 *     the third party's error message never flashes on its way out.
 *
 * The player is played **in a slot**: it is given the height of the slot it
 * occupies and a width that follows the video's own 16:9 aspect, so the slot
 * never grows to accommodate it and the video is never distorted.
 */

import type { CSSProperties, ReactNode } from 'react'
import { currentPagePath, useRecordingHealth } from '@/hooks/useRecordingHealth'
import { RECORDING_UNAVAILABLE_TEXT } from './RecordingEmbed'

export interface YouTubeRecordingEmbedProps {
  /** The recording's address, as the site holds it. */
  url: string
  /** The address the player embeds. */
  embedUrl: string
  /** The tune's name, for the embed's accessible title. */
  tuneName?: string | null
  /** The iframe's title. */
  title?: string
  /** The iframe's classes. */
  className?: string
  /** The player's height in pixels — the height of the slot it occupies. */
  height?: number
  /** The player's width in pixels. */
  width?: number
  /** Rendered beside the player, and not shown when the recording is dead. */
  footer?: ReactNode
  /** Extra attributes for the iframe (e.g. `data-legacy-youtube`). */
  dataAttributes?: Record<string, string>
  /** Rendered while the answer is awaited. */
  loading?: ReactNode
}

export function YouTubeRecordingEmbed({
  url,
  embedUrl,
  tuneName,
  title,
  className = '',
  height,
  width,
  footer,
  dataAttributes,
  loading,
}: YouTubeRecordingEmbedProps) {
  const health = useRecordingHealth(url, currentPagePath())

  /**
   * The box the player occupies.
   *
   * The height is the slot's own height, and the width follows the video's
   * 16:9 aspect, so the slot never grows and the video is never distorted.
   */
  const box: CSSProperties = {
    width: width ? `${width}px` : '100%',
    height: height ? `${height}px` : '100%',
  }

  if (health.state === 'dead') {
    return (
      <p
        data-recording-unavailable
        role="status"
        className="text-sm italic text-muted-foreground"
      >
        {RECORDING_UNAVAILABLE_TEXT}
      </p>
    )
  }

  // The player is NOT mounted while the answer is awaited. A YouTube embed
  // that cannot play shows YouTube's own error inside the frame, and the
  // page cannot read it — so the frame is not in the page at all until the
  // site has said the recording can play. The wait is bounded by the hook's
  // grace period, so a site that cannot answer does not withhold the
  // recording.
  if (health.state === 'unknown') {
    return (
      <div
        data-recording-checking
        style={box}
        className={`flex items-center justify-center ${className}`.trim()}
      >
        {loading ?? (
          <span className="text-xs italic text-muted-foreground">Loading recording...</span>
        )}
      </div>
    )
  }

  return (
    <>
      <iframe
        {...(dataAttributes ?? {})}
        data-recording-embed
        data-provider="youtube"
        title={title ?? `YouTube recording: ${tuneName || 'tune'}`}
        src={embedUrl}
        style={box}
        className={className}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
      />
      {footer}
    </>
  )
}
