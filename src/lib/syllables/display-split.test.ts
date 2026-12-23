import { describe, it, expect } from 'vitest'
import { syllabifyLineForDisplay } from '../lyrics'
import { displayWordsForLine, legacyDisplayWordsForLine } from './switch'

/**
 * The printed split — what a visitor reads in the lyrics when the syllable
 * split is turned on.
 *
 * The words of a line never change: no word is dropped, added or respelled,
 * and only the boundaries inside a word move.
 */
describe('the printed split', () => {
  it('splits a word into its syllables', () => {
    expect(syllabifyLineForDisplay("The Lord's my shepherd, I'll not want.")).toBe(
      "The Lord's my shep-herd, I'll not want.",
    )
  })

  it('keeps every word of the line', () => {
    const line = "O th' Eternal, sing his praises,"
    const printed = syllabifyLineForDisplay(line)
    const wordsOf = (text: string) => text.replace(/[-–]/g, '').split(/\s+/).filter(Boolean)
    expect(wordsOf(printed)).toEqual(wordsOf(line))
  })

  it('prints an elided word as it is written', () => {
    // "th'" has no syllable of its own in the singing, but it is a word of
    // the line and it is printed.
    const printed = syllabifyLineForDisplay("O th' Eternal, sing his praises,")
    expect(printed).toContain("th'")
    expect(printed).not.toContain('E-ter-nal')
  })

  it('does not join two words into one run of hyphens', () => {
    const words = displayWordsForLine('He makes me down to lie')
    expect(words).toEqual(['He', 'makes', 'me', 'down', 'to', 'lie'])
  })

  it('does the same with the legacy splitter — the rollback', () => {
    const words = legacyDisplayWordsForLine('He makes me down to lie')
    expect(words).toEqual(['He', 'makes', 'me', 'down', 'to', 'lie'])
  })

  it('prints the legacy rollback with its own boundaries', () => {
    expect(legacyDisplayWordsForLine("The Lord's my shepherd")).toEqual([
      "The",
      "Lord's",
      'my',
      'she-pherd',
    ])
  })
})
