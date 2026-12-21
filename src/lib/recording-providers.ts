/**
 * recording-providers — which recording a tune offers, and which provider
 * plays it.
 *
 * A tune holds its recordings in two columns: `soundcloud_url` and
 * `youtube_url`. The site used to play only the first, because the SoundCloud
 * widget was the only recording player it had — so a tune whose SoundCloud
 * recording had been deleted had **no recording at all**, even though the
 * same tune's second recording sat in the database, unplayed.
 *
 * Every recording the site plays belongs to somebody else's account. The
 * congregation has no SoundCloud account of its own, so it cannot put a
 * deleted recording back: the provider's hosting, not the tune, decides what
 * the congregation can hear. Resolving a tune's recording from **every**
 * recording it holds makes the recording survive the loss of one provider.
 *
 * The order is fixed — SoundCloud first, YouTube second — because the
 * SoundCloud recording is the one the congregation's own curation has
 * reviewed. The provider is not offered to the visitor as a choice: a
 * recording is one audio source, however it is hosted.
 */

import {
  canonicalRecordingUrl,
  isRecordedUnusableAddress,
  resolveRecordingUrl,
} from './recording-health'
import { YOUTUBE_URL_PATTERN, toEmbedUrl, youtubeVideoId } from './youtube'

/** The providers a recording can be hosted on. */
export type RecordingProvider = 'soundcloud' | 'youtube'

export interface RecordingSource {
  /** The provider the recording is hosted on. */
  provider: RecordingProvider
  /**
   * The address the site holds for this recording.
   *
   * For SoundCloud, the live recording's address after the repository's
   * record has been applied. For YouTube, the address the site holds — the
   * one the health check is asked about.
   */
  url: string
  /**
   * The address the player embeds.
   *
   * Null for SoundCloud, whose widget builds its own address from the
   * recording's URL.
   */
  embedUrl: string | null
}

export interface RecordingSourcesInput {
  /** The tune's SoundCloud recording. */
  soundcloudUrl?: string | null
  /** The tune's YouTube recording. */
  youtubeUrl?: string | null
}

/**
 * Which provider is this address on?
 *
 * Null for an address that is on neither — which is not the same as an
 * address that is on neither *and* is not a recording at all.
 */
export function providerForUrl(url: string | null | undefined): RecordingProvider | null {
  if (!url || !url.trim()) return null
  const trimmed = url.trim()
  if (YOUTUBE_URL_PATTERN.test(trimmed) && youtubeVideoId(trimmed)) return 'youtube'
  if (/^https:\/\/(?:[a-z0-9-]+\.)*soundcloud\.com\//i.test(trimmed)) return 'soundcloud'
  return null
}

/**
 * The key a recording is recorded under.
 *
 * SoundCloud addresses are canonicalised the way they always have been —
 * lowercased, without the share token — because two links to the same track
 * differ only by that token.
 *
 * YouTube addresses are keyed by the video id, because the id is
 * case-sensitive and the address around it is not: `youtu.be/48H1SaT4Q8s`,
 * `watch?v=48H1SaT4Q8s` and `/embed/48H1SaT4Q8s` are the same video, and
 * none of them may be lowercased.
 */
export function canonicalRecordingKey(
  provider: RecordingProvider,
  url: string,
): string {
  if (provider === 'youtube') {
    const id = youtubeVideoId(url)
    return id ? `youtube:${id}` : canonicalRecordingUrl(url)
  }
  return canonicalRecordingUrl(url)
}

/**
 * The YouTube recording a tune holds, if it holds one that can be played.
 *
 * Two things rule an address out:
 *
 *   - the repository records it as not a recording of its tune (the
 *     `youtube_url` column holds thirteen addresses that are not YouTube
 *     links);
 *   - it is not a YouTube video at all.
 */
export function resolveYoutubeSource(
  url: string | null | undefined,
): RecordingSource | null {
  if (!url || !url.trim()) return null
  const trimmed = url.trim()
  if (isRecordedUnusableAddress(trimmed)) return null
  if (!YOUTUBE_URL_PATTERN.test(trimmed)) return null
  const embedUrl = toEmbedUrl(trimmed)
  if (!embedUrl) return null
  return { provider: 'youtube', url: trimmed, embedUrl }
}

/**
 * The recordings a tune offers, in the order they are offered.
 *
 * The SoundCloud recording comes first, and the YouTube recording second.
 * The YouTube recording is the fallback: it is what is played when the
 * SoundCloud recording cannot play.
 */
export function resolveRecordingSources(input: RecordingSourcesInput): RecordingSource[] {
  const sources: RecordingSource[] = []

  const soundcloud = resolveRecordingUrl(input.soundcloudUrl)
  if (soundcloud.url) {
    sources.push({ provider: 'soundcloud', url: soundcloud.url, embedUrl: null })
  }

  const youtube = resolveYoutubeSource(input.youtubeUrl)
  if (youtube) sources.push(youtube)

  return sources
}

/** The recording on a given provider, if the tune holds one there. */
export function recordingSourceFor(
  sources: RecordingSource[],
  provider: RecordingProvider,
): RecordingSource | null {
  return sources.find((s) => s.provider === provider) ?? null
}

/**
 * The smallest size at which the second provider's player is a player at all.
 *
 * Measured on the preview (2026-12-21), by loading the embed at a range of
 * sizes and reading the provider's own player classes: below 248×140 the
 * embed is **not a player**. It renders a poster with a "watch on YouTube"
 * cue card, and its video element is positioned off-screen
 * (`top: -<height>`), so the embed looks exactly like a recording and does
 * nothing at all when it is tapped. At 248×140 and above it renders a
 * player that plays.
 *
 * 140 is 16:9 of 248, so the aspect ratio and the threshold agree: a 16:9
 * embed of 144 pixels tall (256 wide) is the smallest that plays.
 *
 * This is why a fallback cannot simply take the height of the slot it
 * replaces: the sing view's mini bar is 56 pixels tall, and a 56-pixel
 * embed is a poster, not a recording.
 */
export const MIN_PLAYABLE_VIDEO_HEIGHT = 144
export const MIN_PLAYABLE_VIDEO_WIDTH = 256

/**
 * The size a video fallback is played at in a slot of the given height.
 *
 * The slot's own height when the slot is roomier than the smallest playable
 * player, and the smallest playable player otherwise. A slot that is too
 * small for a player therefore grows to hold one.
 */
export function fallbackVideoSize(slotHeight: number): { width: number; height: number } {
  const height = Math.max(slotHeight, MIN_PLAYABLE_VIDEO_HEIGHT)
  return { height, width: Math.round((height * 16) / 9) }
}
