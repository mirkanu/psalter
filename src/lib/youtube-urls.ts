/**
 * youtube-urls — can a tune's YouTube recording still play?
 *
 * The mirror of `soundcloud-urls.ts`. A YouTube embed is a cross-origin
 * iframe like the SoundCloud widget, so a deleted or private video shows the
 * provider's own error inside the frame and the page cannot read it. The
 * check is made here, on the server, against YouTube's public oEmbed
 * endpoint — the same endpoint the audit script uses.
 *
 * YouTube's oEmbed answers 200 with the video's TITLE for a video that can
 * be played, and 4xx for one that cannot. The title is what catches a
 * *misfiled* recording: a link that resolves, but to a different piece.
 *
 * The title rule is the one the SoundCloud check uses — it was written there
 * because SoundCloud was the first — and it is provider-agnostic in fact: it
 * compares a title with a tune name, and knows nothing about either service.
 */

import { youtubeVideoId } from './youtube'

/** How long to wait for YouTube before giving up on a video. */
export const YOUTUBE_TIMEOUT_MS = 15_000

export interface YoutubeUrlCheck {
  /** Whether the video resolves. */
  ok: boolean
  /** The HTTP status (0 = timeout or network failure). */
  status: number
  /** The video's title, when it resolves. */
  title: string | null
  /** A resolved video whose title does not look like the tune's name. */
  mismatched: boolean
}

/**
 * The address oEmbed is asked about.
 *
 * The watch URL, rebuilt from the video id: the site holds short links and
 * channel-tagged links alike, and oEmbed understands the one shape.
 */
export function youtubeWatchUrl(url: string): string | null {
  const id = youtubeVideoId(url)
  if (!id) return null
  return `https://www.youtube.com/watch?v=${id}`
}

/** Check one YouTube address. Never throws — a failure is a failed check. */
export async function checkYoutubeUrl(
  tuneName: string,
  url: string,
  titleMatches: (tuneName: string, title: string) => boolean,
): Promise<YoutubeUrlCheck> {
  const watchUrl = youtubeWatchUrl(url)
  if (!watchUrl) return { ok: false, status: 0, title: null, mismatched: false }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), YOUTUBE_TIMEOUT_MS)
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { signal: controller.signal, headers: { accept: 'application/json' } },
    )
    if (!res.ok) {
      return { ok: false, status: res.status, title: null, mismatched: false }
    }
    const data = (await res.json()) as { title?: string }
    const title = data.title ?? null
    return {
      ok: true,
      status: res.status,
      title,
      mismatched: !!title && !titleMatches(tuneName, title),
    }
  } catch {
    return { ok: false, status: 0, title: null, mismatched: false }
  } finally {
    clearTimeout(timer)
  }
}
