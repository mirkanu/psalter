/**
 * The one way the site asks the ported splitter for a split.
 *
 * **Count-preserving.** The splitter is asked for the number of syllables
 * the line already has — the number the site draws under the notes today —
 * so the boundaries inside a word improve but the count cannot move. This
 * is the path both surfaces use: the inline staff, where the syllable count
 * is pinned by the notes (a syllable must never move onto a different
 * note), and the printed lyrics, which show the same syllables.
 *
 * The ported splitter can also *fit* a line to its metre's count
 * (`fitMetricalLine` in `metrical-syllables.ts`), and that part of the
 * upstream is kept — but the site does not use it: in this corpus the words
 * of a line often do not add up to the metre's count, and fitting them means
 * dividing a word that is not divided in the singing.
 */
import { legacyRenderedPiecesOfWord } from './legacy'
import { splitMetricalWord } from './metrical-syllables'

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
 * and the count the site draws today.
 *
 * The count is the site's own: the number of syllables the legacy splitter
 * puts under the notes for this word, after the renderer's second pass. The
 * number of syllables under the notes may not move, so the ported splitter
 * is asked for that many pieces. Where it cannot produce that many, the
 * site's own split is kept: the count matters more than the boundaries.
 */
export function portedPiecesForWord(word: string): string[] {
  const rendered = legacyRenderedPiecesOfWord(word)
  if (rendered.length === 0) return []
  try {
    const pieces = splitMetricalWord(word, rendered.length)
    if (pieces.length === rendered.length) return pieces
  } catch {
    /* the site keeps its own split */
  }
  return rendered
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
 *
 * The pieces are the ones the site draws under the notes — the legacy
 * splitter applied twice — so that the printed split and the notes agree in
 * the rollback as well.
 */
export function legacyDisplayWordsForLine(line: string): string[] {
  const words: string[] = []
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const pieces = legacyRenderedPiecesOfWord(word)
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
