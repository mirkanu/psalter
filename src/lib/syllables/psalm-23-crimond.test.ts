import { describe, it, expect } from 'vitest'
import { countPreservingPieces, countPreservingSplit, countPreservingWords } from './switch'
import { syllabifyLineForAbc } from '../lyrics'

/**
 * The worked reference in `docs/research/lyric-to-note-alignment.md` §8 —
 * Psalm 23, stanza 1, line 1, under Crimond.
 *
 * The doc gives the lyric, the syllable count (8 — the count a common-metre
 * phrase 1 expects), the ten notes with their two melismas, and the `w:`
 * line the notation should carry:
 *
 *     w: The Lord's my _ shep herd, _ I'll not want;
 *
 * This test is the check that the ported splitter still agrees with it.
 */
const LYRIC = "The Lord's my shepherd, I'll not want."

describe('Psalm 23 + Crimond — the worked reference (doc §8)', () => {
  it('sings the eight syllables the metre asks for', () => {
    expect(countPreservingPieces(LYRIC)).toHaveLength(8)
  })

  it('sings the syllables the doc names', () => {
    expect(countPreservingPieces(LYRIC)).toEqual([
      'The',
      "Lord's",
      'my',
      'shep',
      'herd,',
      "I'll",
      'not',
      'want.',
    ])
  })

  it('sings "shep herd", not the dictionary\'s "she pherd"', () => {
    const pieces = countPreservingPieces(LYRIC)
    expect(pieces[3]).toBe('shep')
    expect(pieces[4]).toBe('herd,')
  })

  it('carries the w: line the doc gives', () => {
    expect(countPreservingSplit(LYRIC)).toBe("The Lord's my shep- herd, I'll not want.")
  })

  it('is the same line the site prints under the notes', () => {
    expect(syllabifyLineForAbc(LYRIC)).toBe(countPreservingSplit(LYRIC))
  })

  it('keeps the elided and the apostrophised forms whole', () => {
    expect(countPreservingWords("Ev'n thou from everlasting art")).toEqual([
      "Ev'n",
      'thou',
      'from',
      'ever- last- ing',
      'art',
    ])
  })
})
