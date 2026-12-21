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
 * name.
 */
function comparableKey(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

/** The parts of a tune's name that are not the name: a parenthetical aside
 * ("Kredron (EPC chant?)") and the CPRC editorial marker some tune rows
 * carry ("Desert DONT SING"). */
function withoutParenthetical(value: string): string {
  return value
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/\s*dont\s+sing\s*$/i, '')
    .trim()
}

/** The Levenshtein distance between two strings. */
function editDistance(a: string, b: string): number {
  const s = b
  if (a === s) return 0
  if (!a.length) return s.length
  if (!s.length) return a.length
  let previous = Array.from({ length: s.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= s.length; j++) {
      const cost = a[i - 1] === s[j - 1] ? 0 : 1
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[s.length]
}

/* ── Number words ──────────────────────────────────────────────────────────
 * The congregation titles a numbered tune both ways: "Old 100th" and "Old
 * Hundredth", "Old One Hundred and Twenty Fourth". Those are the same tune,
 * so the words are turned into digits before anything is compared.
 */

const CARDINALS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
}

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7,
  eighth: 8,
  ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13,
  fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17,
  eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30, fortieth: 40,
  fiftieth: 50, sixtieth: 60, seventieth: 70, eightieth: 80, ninetieth: 90,
  hundredth: 100, thousandth: 1000,
}

/**
 * Turn a run of number words into digits — "one hundred and twenty four" →
 * 124, "twentieth" → 20th.
 *
 * The run is the longest sequence of number-ish words in the text; anything
 * around it is left alone.
 */
function numberWordsToDigits(text: string): string {
  const tokens = text.split(/(\s+)/)
  const isNumberWord = (w: string) =>
    w in CARDINALS || w in ORDINALS || w === 'hundred' || w === 'thousand' || w === 'and'

  let out = ''
  let i = 0
  while (i < tokens.length) {
    if (!isNumberWord(tokens[i].toLowerCase())) {
      out += tokens[i]
      i++
      continue
    }
    // Collect the run of number words, with the whitespace between them.
    const run: string[] = []
    let j = i
    while (j < tokens.length) {
      const w = tokens[j].toLowerCase()
      if (isNumberWord(w)) {
        run.push(w)
        j++
        continue
      }
      if (
        /^\s+$/.test(tokens[j]) &&
        j + 1 < tokens.length &&
        isNumberWord(tokens[j + 1].toLowerCase())
      ) {
        j++
        continue
      }
      break
    }
    let total = 0
    let current = 0
    let seen = false
    let ordinal = false
    for (const w of run) {
      if (w === 'and') continue
      if (w === 'hundred') {
        current = (current || 1) * 100
        seen = true
        continue
      }
      if (w === 'thousand') {
        total += (current || 1) * 1000
        current = 0
        seen = true
        continue
      }
      if (w in ORDINALS) {
        current += ORDINALS[w]
        ordinal = true
        seen = true
        continue
      }
      if (w in CARDINALS) {
        current += CARDINALS[w]
        seen = true
        continue
      }
    }
    out += seen ? String(total + current) + (ordinal ? 'th' : '') : run.join(' ')
    i = j
  }
  return out
}

/**
 * The comparable form of a tune name: accents folded, number words turned
 * into digits, everything but letters and digits dropped, lowercased.
 */
function comparableName(value: string): string {
  const withDigits = numberWordsToDigits(value)
  return withDigits
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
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

/** The shortest a name may be before it is allowed to match inside another. */
const MIN_CONTAINED_LENGTH = 5

/**
 * Does the recording's title look like this tune?
 *
 * Loose on purpose: SoundCloud titles carry all sorts of decoration
 * ("Crimond (C.M.)", "Farrant — CPRC recording", "Psalm 23 (Tune: Crimond)"),
 * some use a spelling variant ("Ellacomb" for "Ellacombe", "Chesire" for
 * "Cheshire", "Kedron" for "Kredron"), and some spell the number out
 * ("Old Hundredth" for "Old 100th").
 *
 * A title that names the tune — exactly, within a letter or two, or as a
 * whole word inside a longer name — is fine. A title that names something
 * else is not: that is a recording of another piece, and offering it as this
 * tune's recording is the misfiled case the audit is looking for.
 *
 * The rules are deliberately asymmetric, because the two mistakes cost
 * different amounts:
 *
 *   - A false NEGATIVE (a misfiled recording passes as this tune's) sends a
 *     visitor to somebody else's recording, so the rules are strict: a short
 *     name is never allowed to match inside an unrelated one ("Eden" is not
 *     inside "Sweden").
 *   - A false POSITIVE (a good recording reported as misfiled) is caught by
 *     a human reading the report, so the rules are generous about spelling.
 */
export function soundcloudTitleMatches(tuneName: string, title: string): boolean {
  const tuneKey = comparableName(withoutParenthetical(tuneName))
  if (!tuneKey) return true

  const subjectRaw = subjectOf(title)
  const subjectKey = comparableName(subjectRaw)
  if (!subjectKey) return true

  if (subjectKey === tuneKey) return true

  // One name inside the other — but only when the shorter is long enough to
  // be a name in its own right ("Duke Street" inside "Duke Street and
  // Verse"; not "Eden" inside "Sweden").
  const shorter = tuneKey.length <= subjectKey.length ? tuneKey : subjectKey
  const longer = tuneKey.length <= subjectKey.length ? subjectKey : tuneKey
  if (shorter.length >= MIN_CONTAINED_LENGTH && longer.includes(shorter)) return true

  // A word of the title that is the tune's name within a letter or two —
  // "Chesire" for "Cheshire", "Kedron" for "Kredron". The word must be
  // about as long as the name, so "Eden" does not match a title's
  // "Sweden".
  if (tuneKey.length >= 4) {
    for (const word of subjectRaw.split(/[^A-Za-zÀ-ɏ\d]+/).filter(Boolean)) {
      const key = comparableKey(word)
      if (key.length < 4) continue
      if (Math.abs(key.length - tuneKey.length) > 1) continue
      if (editDistance(key, tuneKey) <= 2) return true
    }
  }

  return false
}

/**
 * The title rule, under a name that says what it is.
 *
 * The rule compares a recording's title with a tune's name and knows nothing
 * about either service — it was written here because SoundCloud was the
 * first provider the site held recordings on, and it is used unchanged for
 * the YouTube check.
 */
export const recordingTitleMatches = soundcloudTitleMatches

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
