/**
 * The division of a line's words into their sung syllables — the pure
 * helpers that turn a stored division into text the site can print or sing.
 *
 * A division is one entry per word of the line, and each entry is that word's
 * sung syllables. An entry is empty for an elided word ("th'"), which is
 * printed as it is written but takes no note of its own.
 *
 * The unit is the line, not the word, because the metre counts a line: the
 * same word is sung differently in two lines of the same psalm. "assembly" is
 * "as-sem-bly" in one line and "as-sembly" in another, because the second
 * line must have eight syllables and the first must have six.
 */

/** One entry per word of a line: the word's sung syllables. */
export type WordDivision = string[][]

/**
 * The number of syllables in a division.
 *
 * An elided word contributes nothing, because it is not sung.
 */
export function divisionSyllableCount(division: WordDivision): number {
  let count = 0
  for (const syllables of division) count += syllables.length
  return count
}

/**
 * The division as the `w:` line of an abc tune.
 *
 * The words are separated by a space, and the syllables of a word by abcjs's
 * separator — a hyphen after the syllable, then a space. An elided word is
 * left out: it is not sung, so it takes no note of its own.
 */
export function divisionToAbc(division: WordDivision): string {
  const words: string[] = []
  for (const syllables of division) {
    if (syllables.length === 0) continue
    words.push(
      syllables
        .map((syllable, index) => (index < syllables.length - 1 ? `${syllable}-` : syllable))
        .join(' '),
    )
  }
  return words.join(' ')
}

/**
 * The division as a reader reads it: the syllables of a word joined by a
 * hyphen, the words separated by a space.
 *
 * "That man hath per-fect bless-ed-ness"
 *
 * An elided word is printed as it is written, so that no word of the line is
 * lost — the words of a line never change.
 */
export function divisionToDisplay(division: WordDivision, words: string[]): string {
  const printed: string[] = []
  for (let index = 0; index < division.length; index += 1) {
    const syllables = division[index] ?? []
    if (syllables.length === 0) {
      printed.push(words[index] ?? '')
      continue
    }
    printed.push(syllables.join('-'))
  }
  return printed.join(' ')
}

/**
 * The letters of a division, joined — the syllables as they are sung, with
 * every mark and space taken out.
 *
 * This is what is compared against the letters of the line: a division that
 * adds, drops or respells a letter is refused.
 */
export function divisionLetters(division: WordDivision): string {
  let letters = ''
  for (const syllables of division) {
    for (const syllable of syllables) letters += syllable
  }
  return letters
}

/**
 * The letters of a word, with every mark taken out — the letters the word is
 * made of, whether it is sung whole, elided, or divided.
 */
export function wordLetters(word: string): string {
  return word.replace(/[^A-Za-z']/g, '').toLowerCase()
}
