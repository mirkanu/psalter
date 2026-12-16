'use client'

/**
 * RecordingEmbed — the SoundCloud player, with a failsafe.
 *
 * Every recording the site plays belongs to somebody else's SoundCloud
 * account, so a track can be deleted or made private at any time. When that
 * happens the widget opens and says, inside its own cross-origin frame:
 *
 *   "You have not provided a valid SoundCloud URL."
 *
 * The page cannot read that frame, so the check is made against the site's
 * own server (`/api/recordings/health`), which answers from its record of
 * what it has already checked.
 *
 * The rules:
 *
 *   - A recording that is known to be dead is NOT shown. A plain notice
 *     takes its place, and the rest of the page is unchanged.
 *   - A recording whose health cannot be established IS shown. A check that
 *     fails, times out or is never answered must not stop a visitor hearing
 *     the tune — the player is shown once the wait is over.
 *   - While the answer is awaited the player is mounted but not visible, so
 *     the third party's error message never flashes on its way out. A player
 *     that starts by itself is not mounted until the answer is in, because
 *     an invisible player making noise is worse than no player.
 */

import type { CSSProperties, ReactNode } from 'react'
import { currentPagePath, useRecordingHealth } from '@/hooks/useRecordingHealth'

export interface RecordingEmbedProps {
  /** The recording's address, already resolved by `resolveRecordingUrl`. */
  url: string
  /** The tune's name, for the embed's accessible title. */
  tuneName?: string | null
  /** The iframe's height in pixels. */
  height?: number
  /** The iframe's classes. */
  className?: string
  /** The iframe's title. */
  title?: string
  /** Whether the player starts by itself. */
  autoPlay?: boolean
  /** Whether the player shows the uploader's name. */
  showUser?: boolean
  /** Extra attributes for the iframe (e.g. `data-legacy-soundcloud`). */
  dataAttributes?: Record<string, string>
  /** Rendered beside the player, and not shown when the recording is dead. */
  footer?: ReactNode
  /** Rendered while the answer is awaited. */
  loading?: ReactNode
}

/** The text shown in place of a recording that cannot play. */
export const RECORDING_UNAVAILABLE_TEXT = 'This recording is no longer available.'

/** Builds the SoundCloud widget URL. */
export function buildEmbedSrc(url: string, autoPlay: boolean, showUser: boolean): string {
  return (
    `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}` +
    `&auto_play=${autoPlay ? 'true' : 'false'}` +
    `&hide_related=true&show_comments=false` +
    `&show_user=${showUser ? 'true' : 'false'}` +
    `&show_reposts=false`
  )
}

export function RecordingEmbed({
  url,
  tuneName,
  height = 166,
  className = '',
  title,
  autoPlay = false,
  showUser = false,
  dataAttributes,
  footer,
  loading,
}: RecordingEmbedProps) {
  const health = useRecordingHealth(url, currentPagePath())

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

  // A player that starts by itself is not mounted until the answer is in:
  // an invisible player making noise is worse than no player at all.
  if (health.state === 'unknown' && autoPlay) {
    return (
      <div data-recording-checking style={{ height: `${height}px` }} className={className}>
        {loading}
      </div>
    )
  }

  // The player is mounted but not visible while the answer is awaited, so a
  // broken recording's error message never appears.
  const style: CSSProperties | undefined =
    health.state === 'unknown' ? { visibility: 'hidden' } : undefined

  return (
    <>
      <iframe
        {...(dataAttributes ?? {})}
        data-recording-embed
        title={title ?? `SoundCloud recording: ${tuneName || 'tune'}`}
        src={buildEmbedSrc(url, autoPlay, showUser)}
        width="100%"
        height={height}
        scrolling="no"
        allow="autoplay"
        // SoundCloud's embed widget accesses localStorage during init —
        // allow-same-origin is required for the widget bootstrap fetch.
        sandbox="allow-scripts allow-same-origin"
        className={className}
        style={style}
      />
      {footer}
    </>
  )
}
