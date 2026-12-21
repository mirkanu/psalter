/**
 * recording-check — can a tune's recording still play?
 *
 * The SoundCloud widget is a cross-origin iframe: when the track behind it
 * has been deleted, the frame says "You have not provided a valid SoundCloud
 * URL" and the page cannot read it. So the check is made here, on the
 * server, against SoundCloud's public oEmbed endpoint — the same endpoint
 * the audit script uses.
 *
 * A recording is "dead" when it does not resolve. A recording that resolves
 * to another piece still plays, so it is not treated as dead here: the
 * catalogue's record of what a tune should offer
 * (`src/lib/recording-health.ts`) is what handles misfiled links, and the
 * failsafe must never hide a recording that works.
 *
 * Server-only: it talks to the database and to SoundCloud.
 */

import { checkSoundcloudUrl, recordingTitleMatches } from './soundcloud-urls'
import { checkYoutubeUrl } from './youtube-urls'

/**
 * Only a SoundCloud address can be played by the site's recording player.
 * Anything else is refused rather than fetched.
 */
export const SOUNDCLOUD_URL_PATTERN = /^https:\/\/(?:[a-z0-9-]+\.)*soundcloud\.com\//i

export interface RecordingCheckResult {
  /** Whether the recording can be played. */
  ok: boolean
  /** The title it resolved to, when it resolved. */
  title: string | null
  /** Whether it resolved to a recording of a different piece. */
  mismatched: boolean
}

/**
 * Check one recording. Never throws — a failure is a failed check.
 *
 * The caller supplies the tune's name so that a recording of another piece
 * can be recognised and reported, even though it is still offered.
 */
export async function checkRecording(
  tuneName: string,
  url: string,
): Promise<RecordingCheckResult> {
  if (!SOUNDCLOUD_URL_PATTERN.test(url.trim())) {
    return { ok: false, title: null, mismatched: false }
  }
  const check = await checkSoundcloudUrl(tuneName, url)
  if (!check.ok) return { ok: false, title: null, mismatched: false }
  return { ok: true, title: check.title ?? null, mismatched: check.mismatched }
}

/**
 * Check one YouTube recording. Never throws — a failure is a failed check.
 *
 * The mirror of `checkRecording`, against YouTube's oEmbed endpoint. The
 * title rule is the same one the SoundCloud check uses: it compares a title
 * with a tune's name and knows nothing about either service.
 */
export async function checkYoutubeRecording(
  tuneName: string,
  url: string,
): Promise<RecordingCheckResult> {
  const check = await checkYoutubeUrl(tuneName, url, recordingTitleMatches)
  if (!check.ok) return { ok: false, title: null, mismatched: false }
  return { ok: true, title: check.title ?? null, mismatched: check.mismatched }
}
