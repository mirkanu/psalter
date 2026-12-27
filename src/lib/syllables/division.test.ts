import { describe, it, expect } from 'vitest'
import {
  divisionLetters,
  divisionSyllableCount,
  divisionToAbc,
  divisionToDisplay,
  wordLetters,
} from './division'

/**
 * The stored division of a line: one entry per word of the line, and each
 * entry the word's sung syllables.
 *
 * The words of a line never change — no word is dropped, added or respelled —
 * and an elided word ("th'") is printed as it is written while taking no note
 * of its own.
 */
describe('a stored division', () => {
  const division = [['That'], ['man'], ['hath'], ['per', 'fect'], ['bless', 'ed', 'ness,']]

  it('counts the syllables of the line', () => {
    expect(divisionSyllableCount(division)).toBe(8)
  })

  it('counts an elided word as no syllables', () => {
    expect(divisionSyllableCount([['Nor'], ['in'], [], ['as', 'sembly'], ['of']])).toBe(5)
  })

  it('prints the words the way a reader reads them', () => {
    const words = 'That man hath perfect blessedness,'.split(' ')
    expect(divisionToDisplay(division, words)).toBe('That man hath per-fect bless-ed-ness,')
  })

  it('prints an elided word as it is written', () => {
    const words = "Nor in th' assembly of the just".split(' ')
    const printed = divisionToDisplay([['Nor'], ['in'], [], ['as', 'sembly'], ['of'], ['the'], ['just']], words)
    expect(printed).toBe("Nor in th' as-sembly of the just")
  })

  it('sings the line in abcjs\'s form', () => {
    // The hyphen is abcjs's token separator, so the syllables of a word are
    // separated by a hyphen and a space.
    expect(divisionToAbc(division)).toBe('That man hath per- fect bless- ed- ness,')
  })

  it('leaves an elided word out of the sung line', () => {
    expect(divisionToAbc([['Nor'], ['in'], [], ['as', 'sembly']])).toBe('Nor in as- sembly')
  })

  it('keeps the letters of the words', () => {
    expect(divisionLetters(division)).toBe('Thatmanhathperfectblessedness,')
    expect(wordLetters('blessedness,')).toBe('blessedness')
  })
})
