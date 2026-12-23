import { syllabifyForAbc } from './syllables/legacy'

/**
 * The splitter that decides how a word is sung.
 *
 * It lives in `src/lib/syllables/legacy.ts` — the splitter the site used
 * before the ported metrical syllabifier — and is re-exported here so that
 * the rest of the site keeps one name for it. The strategy switch in
 * `src/lib/syllables/switch.ts` decides which splitter's boundaries are used.
 */
export { syllabifyForAbc }

/**
 * Extracts the first stanza from a multi-stanza psalm lyrics string.
 *
 * Verses in psalmVersions.lyricsImportedRaw are separated by double-newlines and each
 * verse begins with a run of digits immediately followed by the first word
 * (e.g. "1Praise ye the Lord"). This function strips that leading digit run
 * and returns the first stanza as a single space-separated string.
 *
 * @example
 *   extractVerse1("1Praise ye the Lord:\na new song\n\n2Let Isr'el joy")
 *   // => "Praise ye the Lord: a new song"
 *
 * @returns '' for null, undefined, or empty input
 */
export function extractVerse1(lyrics: string | null | undefined): string {
  if (!lyrics) return ''
  const paragraphs = lyrics.split(/\n\s*\n/)
  const first = paragraphs[0] ?? ''
  // Strip leading digit run (verse number prefix e.g. "1", "10", "123")
  const stripped = first.replace(/^\d+/, '')
  // Collapse all internal whitespace (newlines, multiple spaces) to single space
  return stripped.replace(/\s+/g, ' ').trim()
}

/**
 * Injects syllabified `w:` lines into a single-phrase ABC fragment.
 *
 * Per D-16, the second argument is per-phrase portions (one entry per stanza
 * being shown under THIS phrase), NOT full stanzas. Each portion becomes one
 * `w:` line; multiple portions render as stacked verse rows below the staff.
 *
 * Cleaning rules (defensive):
 *   - Any pre-existing `w:` lines in the input ABC are stripped before new
 *     ones are appended (avoids duplicates if the source already had lyrics).
 *   - Consecutive blank lines are collapsed to single newlines (abcjs Pitfall
 *     1: a blank line ends the tune).
 *   - Trailing whitespace on the cleaned body is trimmed before w: lines are
 *     appended.
 *   - Newlines inside a portion are flattened to spaces before syllabifying
 *     (a w: line is single-line).
 *   - Empty-string portions are skipped (no w: line emitted for that stanza
 *     on this phrase — used by mapCycleToPhraseSyllableLines under-fill).
 *   - NOTE: the retired meter-string phrase-portion-splitting heuristic
 *     was removed in Phase 04.9.6 plan 04 — alignment now reads
 *     stanza.lines directly from the structured-lyrics tree.
 *
 * @example
 *   buildAbcWithSyllables("X:1\nK:G\n| G2 G G |", [
 *     "1The Lord's my Shepherd\nI'll not want",
 *     "2He makes me down to lie",
 *   ])
 *   // X:1
 *   // K:G
 *   // | G2 G G |
 *   // w: 1The Lord's my Shep- herd I'll not want
 *   // w: 2He makes me down to lie
 */
export function buildAbcWithSyllables(
  phraseAbc: string,
  stanzaPortionsForThisPhrase: string[],
): string {
  const cleaned = phraseAbc
    .replace(/^w:.*$/gm, '')
    .replace(/\n\n+/g, '\n')
    .trim()
  if (stanzaPortionsForThisPhrase.length === 0) return cleaned
  const wLines = stanzaPortionsForThisPhrase
    .filter((p) => !!p && p.trim().length > 0)
    .map((p) => `w: ${syllabifyForAbc(p.replace(/\n/g, ' '))}`)
    .join('\n')
  if (!wLines) return cleaned
  return `${cleaned}\n${wLines}`
}
