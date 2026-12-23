import { describe, it, expect } from 'vitest'
import {
  bareWord,
  fitMetricalLine,
  groupMetricalTokens,
  metricalSyllableCount,
  splitMetricalWord,
} from './metrical-syllables'

describe('the ported metrical syllabifier', () => {
  describe('metricalSyllableCount', () => {
    it('gives an elided form no syllables', () => {
      expect(metricalSyllableCount('th’')).toBe(0)
      expect(metricalSyllableCount('’s')).toBe(0)
      expect(metricalSyllableCount('’t')).toBe(0)
    })

    it("uses this site's own word list before any dictionary", () => {
      // The word list was written by eye, in the score: "cometh" is sung
      // "come-eth", and the dictionary says one syllable.
      expect(metricalSyllableCount('cometh')).toBe(2)
      expect(metricalSyllableCount('prayer,')).toBe(2)
      expect(metricalSyllableCount('praise')).toBe(1)
    })

    it('uses the marked fragments for the early-modern forms', () => {
      expect(metricalSyllableCount('everlasting')).toBe(4)
      expect(metricalSyllableCount('loving-kindness')).toBe(4)
    })

    it('uses the forced counts where the received text settles the count', () => {
      expect(metricalSyllableCount('therefore')).toBe(2)
      expect(metricalSyllableCount('israel')).toBe(3)
    })

    it('falls back to the dictionary', () => {
      expect(metricalSyllableCount('beautiful')).toBe(3)
      expect(metricalSyllableCount('assembly')).toBe(3)
      expect(metricalSyllableCount('shepherd')).toBe(2)
    })
  })

  describe('splitMetricalWord', () => {
    it('divides a word into the number of syllables asked for', () => {
      expect(splitMetricalWord('shepherd', 2)).toEqual(['shep', 'herd'])
      expect(splitMetricalWord('beautiful', 3)).toEqual(['beau', 'ti', 'ful'])
      expect(splitMetricalWord('Beautiful', 3)).toEqual(['Beau', 'ti', 'ful'])
    })

    it('merges the nearest syllables when the metre asks for fewer', () => {
      // "generations" is four syllables in the dictionary; asked for three,
      // the nearest two are merged rather than the word divided afresh.
      expect(splitMetricalWord('generations', 3)).toEqual(['gene', 'ra', 'tions'])
    })

    it('keeps the word whole when one syllable is asked for', () => {
      expect(splitMetricalWord('praise', 1)).toEqual(['praise'])
    })

    it('keeps the letters, the order and the case of the word', () => {
      for (const word of ['shepherd,', 'Beautiful', 'LORD’s', 'assembly']) {
        const count = metricalSyllableCount(word)
        const pieces = splitMetricalWord(word, count)
        expect(pieces.join('')).toBe(word)
        expect(pieces).toHaveLength(count)
      }
    })

    it('keeps the punctuation on the last syllable', () => {
      expect(splitMetricalWord('shepherd,', 2)).toEqual(['shep', 'herd,'])
    })

    it("uses this site's own word list for the boundaries too", () => {
      expect(splitMetricalWord('cometh', 2)).toEqual(['come', 'eth'])
      expect(splitMetricalWord('Cometh', 2)).toEqual(['Come', 'eth'])
    })

    it("uses this site's own marked fragments for the boundaries", () => {
      // The worked reference in doc §8: Psalm 23 is sung "shep herd".
      expect(splitMetricalWord('shepherd', 2)).toEqual(['shep', 'herd'])
      expect(splitMetricalWord('Shepherd', 2)).toEqual(['Shep', 'herd'])
    })

    it('refuses a split it cannot make', () => {
      expect(() => splitMetricalWord('a', 2)).toThrow()
      expect(() => splitMetricalWord('ps', 4)).toThrow()
    })
  })

  describe('fitMetricalLine', () => {
    it('fits a line to the count the metre asks for', () => {
      const words = 'The LORD’s my shepherd, I’ll not want.'.split(' ')
      const fitted = fitMetricalLine(words, 8, 'psalm-23.stanza-1')
      expect(fitted.counts.reduce((sum, count) => sum + count, 0)).toBe(8)
      expect(fitted.counts).toHaveLength(words.length)
    })

    it('says what it changed', () => {
      const words = 'Praise the Almighty'.split(' ')
      // The base counts come to five; asked for four, one word has to give
      // up a syllable, and the fitter says which.
      const fitted = fitMetricalLine(words, 4, 'psalm-150.stanza-1')
      expect(fitted.counts.reduce((sum, count) => sum + count, 0)).toBe(4)
      expect(fitted.adjustments.length).toBeGreaterThan(0)
      for (const adjustment of fitted.adjustments) {
        expect(adjustment.from).not.toBe(adjustment.to)
      }
    })

    it('refuses a line it cannot fit', () => {
      expect(() => fitMetricalLine(['a', 'b'], 40, 'psalm-1.stanza-1')).toThrow()
    })
  })

  describe('groupMetricalTokens', () => {
    it('carries an elided word forward onto the word that follows it', () => {
      const groups = groupMetricalTokens(['th’', 'Almighty'], [0, 3])
      expect(groups).toHaveLength(1)
      expect(groups[0].text).toBe('th’ Almighty')
      expect(groups[0].fragments[0]).toContain('th’')
    })
  })

  describe('bareWord', () => {
    it('strips the accents, the apostrophes and the case', () => {
      expect(bareWord('LORD’s')).toBe('lords')
      expect(bareWord('forgätness')).toBe('forgatness')
    })
  })
})
