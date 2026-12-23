import { syllabifyForAbc } from './syllables/legacy'
import {
  countPreservingSplit,
  displayWordsForLine,
  legacyDisplayWordsForLine,
} from './syllables/switch'

/**
 * The splitter that decides how a word is sung.
 *
 * It lives in `src/lib/syllables/legacy.ts` — the splitter the site used
 * before the ported metrical syllabifier — and is re-exported here so that
 * the rest of the site keeps one name for it. The strategy switch below
 * decides which splitter's boundaries are used.
 */
export { syllabifyForAbc }

/**
 * Which splitter's boundaries the site uses.
 *
 * - `legacy` — the splitter the site used before 2026-12-23: a dictionary
 *   segmenter plus this site's own word list.
 * - `ported` — the metrical splitter ported from open-1650, asked for the
 *   syllable count the line already has (where the syllables go under notes)
 *   or fitted to the metre's count (where they are only printed).
 *
 * The switch is the rollback: setting it back to `legacy` restores the
 * previous behaviour exactly, and the permanent record of the previous
 * syllabification is in `data/syllabification/legacy-word-splits.json`.
 */
export type SyllabifierStrategy = 'legacy' | 'ported'
export const SYLLABIFIER_STRATEGY: SyllabifierStrategy = 'ported'

/**
 * The syllables of a line, in the form abcjs takes for a `w:` line.
 *
 * The count of the line is the count it had before the port: the syllable
 * count under the notes is pinned by the notes, so a syllable must never
 * move onto a different note.
 */
export function syllabifyLineForAbc(line: string): string {
  return SYLLABIFIER_STRATEGY === 'ported' ? countPreservingSplit(line) : syllabifyForAbc(line)
}

/**
 * The final text of a `w:` line, for text that has already been syllabified.
 *
 * The renderer used to syllabify the line a second time: the cycle model
 * syllabified it, and the renderer syllabified that again. The second pass is
 * part of what the site renders today — it re-splits the fragments the first
 * pass produced — so the legacy strategy keeps it, and the legacy rendering
 * is byte for byte what it was before the port.
 *
 * The ported splitter does not get a second pass. Its output is already the
 * final split, and running the legacy splitter over it would re-split the
 * fragments and change the number of syllables in the line — which is the one
 * thing the syllables under the notes may never do.
 */
export function finalizeWLineText(text: string): string {
  return SYLLABIFIER_STRATEGY === 'ported' ? text : syllabifyForAbc(text)
}

/**
 * The syllables of a line, in the form a reader reads them — with a hyphen
 * and no space.
 *
 * These are the syllables the site sings: the count is the count the line
 * already has, so the printed split and the split under the notes are the
 * same. The ported splitter can also *fit* a line to its metre's count (see
 * `src/lib/syllables/metrical-syllables.ts`), but the site does not use that
 * here: in this corpus the words of a line often do not add up to the metre's
 * count, and fitting them means dividing a word that is not divided in the
 * singing ("thanks" → "tha-nks").
 */
export function syllabifyLineForDisplay(line: string): string {
  const words =
    SYLLABIFIER_STRATEGY === 'ported'
      ? displayWordsForLine(line)
      : legacyDisplayWordsForLine(line)
  return words.join(' ')
}

/**
 * The syllables of a line whose syllables were set by hand.
 *
 * A few lines in the corpus carry their own syllable list — the precentors'
 * own hand-setting, which the dictionary sometimes gets wrong. The
 * hand-setting is the record of how those lines are sung, so the ported
 * strategy uses it as it is written: the hyphens in it are the boundaries
 * between the syllables, and they become abcjs's token separator.
 *
 * The legacy strategy leaves it as it is, because the renderer used to
 * syllabify it a second time — and that second pass is part of what the
 * site draws today.
 */
export function syllabifyPresetSyllablesForAbc(syllables: string[]): string {
  const joined = syllables.join(' ')
  if (SYLLABIFIER_STRATEGY !== 'ported') return joined
  // abcjs's separator: a hyphen and then a space.
  return joined.replace(/-/g, '- ')
}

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
