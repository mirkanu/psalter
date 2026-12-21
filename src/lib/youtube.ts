/**
 * YouTube URL shapes.
 *
 * The site holds a YouTube recording for 108 of its 172 tunes, in two
 * shapes: a `youtu.be` short link and a `youtube.com/watch?v=` link. Both
 * carry a share token (`?si=…`) or a channel tag (`&ab_channel=…`), which
 * says nothing about the video itself.
 *
 * The video id is the only part that identifies the recording, and it is
 * **case-sensitive** — `48H1SaT4Q8s` and `48h1sa4q8s` are different videos.
 * So nothing here lowercases an id, and the recording's identity is carried
 * by the id rather than by the whole address.
 */

/** The address shapes a YouTube recording can have. */
export const YOUTUBE_URL_PATTERN =
  /^https:\/\/(?:[\w-]+\.)*(?:youtube\.com|youtu\.be)\//i

/**
 * The video id in a YouTube address, or null when the address is not a
 * YouTube video.
 *
 * Handles the shapes the site holds (`youtu.be/ID`, `watch?v=ID`) and the
 * other shapes YouTube hands out (`/embed/ID`, `/shorts/ID`, `/live/ID`).
 */
export function youtubeVideoId(url: string | null | undefined): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null

  const short = trimmed.match(/youtu\.be\/([\w-]+)/i)
  if (short) return short[1]

  const query = trimmed.match(/[?&]v=([\w-]+)/)
  if (query) return query[1]

  const path = trimmed.match(/\/(?:embed|shorts|live|v)\/([\w-]+)/i)
  if (path) return path[1]

  return null
}

/**
 * Converts a YouTube watch URL (long or short form) to an embeddable URL.
 * Returns null for null input or non-YouTube URLs (caller should render plain link).
 */
export function toEmbedUrl(url: string | null | undefined): string | null {
  const id = youtubeVideoId(url)
  if (!id) return null
  return `https://www.youtube.com/embed/${id}`
}
