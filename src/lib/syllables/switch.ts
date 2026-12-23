/**
 * The two ways of asking the ported splitter for a split.
 *
 * - **Count-preserving.** The splitter is asked for the number of syllables
 *   the line already has, so the boundaries inside a word improve but the
 *   count cannot move. This is the path the inline staff uses, where the
 *   syllable count is pinned by the notes: a syllable must never move onto
 *   a different note.
 * - **Metre-fitted.** The line is fitted to the syllable count its metre
 *   asks for, and the words are split to suit. This is the path the printed
 *   lyrics use, where no note is involved and the count is the metre's to
 *   give.
 */
import { expectedSyllablesByLine } from '@/lib/meter-syllable-shape'
import { legacyPiecesOfWord } from './legacy'
import {
  fitMetricalLine,
  groupMetricalTokens,
  metricalSyllableCount,
  splitMetricalWord,
} from './metrical-syllables'

/**
 * Join the syllables of a word with the abcjs separator: a hyphen after the
 * syllable, then a space. That is what the `w:` line needs — the hyphen is
 * abcjs's token separator, not typography.
 */
export function formatPiecesForAbc(pieces: string[]): string {
  let out = ''
  for (let index = 0; index < pieces.length; index += 1) {
    const piece = pieces[index]
    if (index === 0) {
      out = piece
      continue
    }
    const left = out.endsWith('-') ? out : `${out}-`
    const right = piece.startsWith('-') ? piece.slice(1) : piece
    out = `${left} ${right}`
  }
  return out
}

/**
 * Join the syllables of a word the way a reader reads them: with a hyphen and
 * no space — "shep-herd".
 */
export function formatPiecesForDisplay(pieces: string[]): string {
  let out = ''
  for (let index = 0; index < pieces.length; index += 1) {
    const piece = pieces[index]
    if (index === 0) {
      out = piece
      continue
    }
    const left = out.endsWith('-') ? out : `${out}-`
    const right = piece.startsWith('-') ? piece.slice(1) : piece
    out = `${left}${right}`
  }
  return out
}

/**
 * The syllables of one word, with the boundaries the ported splitter chooses
 * and the count the legacy splitter gave it.
 *
 * Where the ported splitter cannot make that many pieces, the legacy split
 * is kept: the count matters more than the boundaries.
 */
export function portedPiecesForWord(word: string): string[] {
  const legacyPieces = legacyPiecesOfWord(word)
  if (legacyPieces.length === 0) return []
  try {
    return splitMetricalWord(word, legacyPieces.length)
  } catch {
    return legacyPieces
  }
}

/**
 * The syllables of a line, with the count the legacy splitter gave it.
 *
 * The count of every line is the count it had before, so nothing that is
 * placed under notes moves.
 */
export function countPreservingPieces(line: string): string[] {
  const pieces: string[] = []
  for (const word of line.split(/\s+/).filter(Boolean)) {
    pieces.push(...portedPiecesForWord(word))
  }
  return pieces
}

/**
 * The syllables of a line, one entry per word, in the form a reader reads
 * them: "shep-herd".
 *
 * Every word of the line is printed. An elided word — "th'" before a
 * vowel-initial word, "'s" after one — has no syllable of its own in the
 * singing, so it is printed as it is written: the words of a line never
 * change, and none of them is lost.
 */
export function displayWordsForLine(line: string): string[] {
  const words: string[] = []
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const pieces = portedPiecesForWord(word)
    words.push(formatPiecesForDisplay(pieces.length === 0 ? [word] : pieces))
  }
  return words
}

/**
 * The same, from the legacy splitter — the rollback for the printed split.
 *
 * The words are kept apart here too: the legacy splitter's pieces are
 * joined word by word, so that "shep-herd" does not become one run of
 * hyphens across the whole line.
 */
export function legacyDisplayWordsForLine(line: string): string[] {
  const words: string[] = []
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const pieces = legacyPiecesOfWord(word)
    words.push(formatPiecesForDisplay(pieces.length === 0 ? [word] : pieces))
  }
  return words
}

/**
 * The syllables of a line, one entry per word, in abcjs's `w:` form.
 *
 * The words are joined with a space, and the syllables of a word with the
 * abcjs separator — the hyphen is a token separator, not typography.
 */
export function countPreservingWords(line: string): string[] {
  return countPreservingPiecesByWord(line).map(formatPiecesForAbc)
}

/**
 * The syllables of a line, one entry per word: the pieces of each word, in
 * order, with the elided words dropped.
 */
export function countPreservingPiecesByWord(line: string): string[][] {
  const words: string[][] = []
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const pieces = portedPiecesForWord(word)
    if (pieces.length === 0) continue
    words.push(pieces)
  }
  return words
}

/**
 * The syllables of a line, in abcjs's `w:` form.
 */
export function countPreservingSplit(line: string): string {
  return countPreservingWords(line).join(' ')
}

/**
 * The syllables of a line, fitted to the metre's count for that line — one
 * entry per word, in the form a reader reads them.
 *
 * The line is fitted when the metre is known and the fit succeeds. When the
 * metre is unknown, or the line will not fit, the words are split by their
 * own counts instead — a psalm with an unusual metre still prints.
 */
export function fittedWordsForLine(
  line: string,
  meter: string | null | undefined,
  lineIndex: number,
  contextPrefix = 'psalm',
): string[] {
  const words = line.split(/\s+/).filter(Boolean)
  if (words.length === 0) return []

  const expected = expectedSyllablesByLine(meter ?? null)?.[lineIndex]
  const counts = (() => {
    if (expected === undefined) return null
    try {
      return fitMetricalLine(words, expected, `${contextPrefix}.line-${lineIndex}`).counts
    } catch {
      return null
    }
  })()

  if (counts) {
    try {
      return groupMetricalTokens(words, counts).map((group) =>
        formatPiecesForDisplay(group.fragments),
      )
    } catch {
      // fall through to the base counts
    }
  }

  // The base counts: what each word is on its own.
  const out: string[] = []
  for (const word of words) {
    const count = metricalSyllableCount(word)
    if (count === 0) continue
    try {
      out.push(formatPiecesForDisplay(splitMetricalWord(word, count)))
    } catch {
      out.push(formatPiecesForDisplay(legacyPiecesOfWord(word)))
    }
  }
  return out
}

/**
 * The syllables of a line, fitted to the metre, in the form a reader reads
 * them.
 */
export function fittedSplitForLine(
  line: string,
  meter: string | null | undefined,
  lineIndex: number,
  contextPrefix = 'psalm',
): string {
  return fittedWordsForLine(line, meter, lineIndex, contextPrefix).join(' ')
}
