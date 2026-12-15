/**
 * soundcloud-urls — is a tune's recording URL actually playable?
 *
 * The sing view offers a tune's SoundCloud recording as an audio source
 * (issues #32, #122). A URL that no longer resolves is not a missing
 * recording — it is a broken player: the embed loads, and says "You have not
 * provided a valid SoundCloud URL" where the visitor expected the tune.
 *
 * SoundCloud's public oEmbed endpoint answers 404 for a track that cannot be
 * resolved, and returns the track's TITLE for one that can. The title is
 * what catches a *misfiled* URL: a link that resolves, but to a different
 * tune's recording.
 *
 * The check lives here, in one place, so the audit script and the site can
 * never disagree about which URLs are broken.
 */

/** How long to wait for SoundCloud before giving up on a track. */
export const SOUNDCLOUD_TIMEOUT_MS = 15_000

export interface SoundcloudUrlCheck {
  /** Whether the track resolves. */
  ok: boolean
  /** The HTTP status (0 = timeout or network failure). */
  status: number
  /** The track's title, when it resolves. */
  title: string | null
  /** A resolved track whose title does not look like the tune's name. */
  mismatched: boolean
}

/**
 * The comparable form of a name: accents folded, everything but letters and
 * digits dropped, lowercased. "Gräfenberg" and "Grafenberg" are the same
 * name; "Ellacomb" and "Ellacombe" are one letter apart.
 */
function comparableKey(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

/**
 * The parts of a tune's name that are not the name: a parenthetical aside
 * ("Kredron (EPC chant?)") and the CPRC editorial marker some tune rows
 * carry ("Desert DONT SING").
 */
function withoutParenthetical(value: string): string {
  return value
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s*dont\s+sing\s*$/i, '')
    .trim()
}

/** The Levenshtein distance between two strings. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[b.length]
}

/**
 * The part of a recording title that names the tune.
 *
 * The congregation's recordings are titled "Psalm 48 (Tune: St Magnus)".
 * When there is no "Tune:" field, the whole title is used, minus a trailing
 * " by <artist>".
 */
function subjectOf(title: string): string {
  const tuneField = title.match(/tune:\s*([^)\]]+)/i)
  if (tuneField) return tuneField[1].trim()
  return title.replace(/\s+by\s+[^-]*$/i, '').trim()
}

/**
 * Does the recording's title look like this tune?
 *
 * Loose on purpose: SoundCloud titles carry all sorts of decoration
 * ("Crimond (C.M.)", "Farrant — CPRC recording", "Psalm 23 (Tune: Crimond)"),
 * some use a spelling variant ("Ellacomb" for "Ellacombe", "Chesire" for
 * "Cheshire", "Kedron" for "Kredron"), and some are named after the hymn the
 * tune is famous for ("Amazing Grace" for New Britain).
 *
 * A title that names the tune — exactly, or within a letter or two — is
 * fine. A title that names something else is not: that is a recording of
 * another piece, and offering it as this tune's recording is the misfiled
 * case the audit is looking for.
 */
export function soundcloudTitleMatches(tuneName: string, title: string): boolean {
  const tuneKey = comparableKey(withoutParenthetical(tuneName))
  if (!tuneKey) return true

  const subjectRaw = subjectOf(title)
  const subjectKey = comparableKey(subjectRaw)
  if (!subjectKey) return true

  if (subjectKey === tuneKey) return true
  if (subjectKey.includes(tuneKey) || tuneKey.includes(subjectKey)) return true

  // A word of the title that is the tune's name within a letter or two —
  // "Chesire" for "Cheshire", "Kedron" for "Kredron".
  if (tuneKey.length >= 5) {
    for (const word of subjectRaw.split(/[^A-Za-z\u00C0-\u024F\d]+/).filter(Boolean)) {
      const key = comparableKey(word)
      if (key.length < 4) continue
      if (editDistance(key, tuneKey) <= 2) return true
      if (key.length >= 5 && tuneKey.startsWith(key) && editDistance(key, tuneKey) <= 3) return true
    }
  }

  return false
}

/** Check one recording URL. Never throws — a failure is a failed check. */
export async function checkSoundcloudUrl(
  tuneName: string,
  url: string,
): Promise<SoundcloudUrlCheck> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SOUNDCLOUD_TIMEOUT_MS)
  try {
    const res = await fetch(
      `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`,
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
      mismatched: !!title && !soundcloudTitleMatches(tuneName, title),
    }
  } catch {
    return { ok: false, status: 0, title: null, mismatched: false }
  } finally {
    clearTimeout(timer)
  }
}
