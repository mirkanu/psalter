import { PSALM_SYLLABLE_OVERRIDES } from './project-words'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const syllabize = require('nlp-syllables/src/syllables') as (word: string) => string[]

/**
 * The site's own word list — the words whose sung syllables were corrected by
 * hand. It lives in `project-words.ts` because the ported metrical splitter
 * uses it too.
 */
export { PSALM_SYLLABLE_OVERRIDES }

/**
 * The splitter the site used before the ported metrical syllabifier.
 *
 * It asks a dictionary how many syllables a word has and splits it on the
 * dictionary's own boundaries. The override table below is the record of
 * every word the dictionary got wrong — the praise-words, the `-eth` verb
 * forms, the archaic vocabulary of the Psalter — and each entry is a defect
 * that had to be found by eye.
 *
 * It is kept because two things depend on it: the permanent record of the
 * syllabification in use before the port
 * (`data/syllabification/legacy-word-splits.json`), and the count of
 * syllables a line already has — the inline staff's syllable count is pinned
 * by the notes, and this is where that count comes from.
 */

/**
 * Converts a plain-text lyric string into an abcjs w:-field-ready string.
 *
 * Each word is syllabified using nlp-syllables. Multi-syllable words have
 * their syllables joined with "- " (hyphen-space as abcjs expects). Single-
 * syllable words are returned as-is. Original letter casing is restored onto
 * the syllabified output (syllabizing only inserts separators, never changes
 * letters), so capitalized verse-initial words stay capitalized. Trailing
 * punctuation (.,;:!?) is stripped before syllabifying and re-attached to the
 * last syllable so lyric punctuation is preserved. Words are separated by
 * spaces in the output.
 *
 * @example
 *   syllabifyForAbc("Beautiful assembly")
 *   // => "Beau- ti- ful as- sem- bly"
 *
 * @returns '' for empty input
 */
export function syllabifyForAbc(text: string): string {
  if (!text) return ''

  const words = text.split(/\s+/)
  const result = words.map((word) => {
    // Capture trailing punctuation to re-attach after syllabification
    const trailingMatch = word.match(/([.,;:!?]+)$/)
    const trailing = trailingMatch ? trailingMatch[1] : ''
    const stripped = trailing ? word.slice(0, word.length - trailing.length) : word

    if (!stripped) return word

    // Check manual override dictionary before invoking NLP library
    const lowerStripped = stripped.toLowerCase()
    const syllables: string[] =
      PSALM_SYLLABLE_OVERRIDES[lowerStripped] ?? syllabize(lowerStripped)

    if (syllables.length === 0) {
      // Zero syllables — elided word (e.g. "th'"), produces no token
      return ''
    }
    if (syllables.length === 1) {
      // Single syllable — preserve original capitalisation of stripped word
      return stripped + trailing
    }

    // Multi-syllable: join with "- " and re-attach trailing punctuation to last
    const joined = syllables
      .map((syl, i) => (i < syllables.length - 1 ? syl + '-' : syl))
      .join(' ')

    // Restore original casing: the syllabizer/overrides only insert separators
    // ("-", " ") between the same ordered letter sequence as `stripped`, so we
    // walk both strings in parallel over alphabetic characters and copy each
    // source letter's case onto the corresponding output letter. This handles
    // digit-glued verse prefixes ("1Before") correctly since digits are
    // skipped (not letters) on both sides.
    let srcIdx = 0
    const cased = joined
      .split('')
      .map((ch) => {
        if (!/[a-z]/i.test(ch)) return ch
        while (srcIdx < stripped.length && !/[a-z]/i.test(stripped[srcIdx])) {
          srcIdx++
        }
        if (srcIdx >= stripped.length) return ch
        const srcChar = stripped[srcIdx]
        srcIdx++
        return srcChar === srcChar.toUpperCase() ? ch.toUpperCase() : ch.toLowerCase()
      })
      .join('')

    return cased + trailing
  })

  return result.filter(Boolean).join(' ')
}

/**
 * The syllables of one word, as the legacy splitter gives them.
 *
 * The legacy output is "shep- herd," — the hyphen is abcjs's token separator,
 * not part of the word — so the pieces are the output's tokens with the
 * separator removed. An elided word gives no pieces at all.
 */
export function legacyPiecesOfWord(word: string): string[] {
  const output = syllabifyForAbc(word)
  if (!output) return []
  const tokens = output.split(/\s+/).filter(Boolean)
  return tokens.map((token, index) =>
    index < tokens.length - 1 ? token.replace(/-$/, '') : token,
  )
}

/**
 * The syllables of a line, as the legacy splitter gives them: the pieces of
 * each word, in order, with the elided words dropped.
 */
export function legacyPiecesOfLine(line: string): string[] {
  const pieces: string[] = []
  for (const word of line.split(/\s+/).filter(Boolean)) {
    pieces.push(...legacyPiecesOfWord(word))
  }
  return pieces
}
