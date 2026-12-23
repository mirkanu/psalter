// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { StanzaList } from './StanzaList'
import type { Stanza } from '@/lib/lyrics-structured'

const stanzas: Stanza[] = [
  {
    index: 0,
    lines: [
      { text: "The Lord's my shepherd, I'll not want.", bibleVerseRef: 1 },
      { text: 'He makes me down to lie', bibleVerseRef: 2 },
      { text: 'In pastures green: he leadeth me' },
      { text: 'the quiet waters by.' },
    ],
  },
]

/** The words of a printed line, with the syllable separators taken out. */
function wordsOf(text: string): string {
  return text.replace(/[-–]/g, '').replace(/\s+/g, ' ').trim()
}

describe('StanzaList — the syllable split in the lyrics', () => {
  it('prints the words whole when the split is off', () => {
    const { container } = render(<StanzaList stanzas={stanzas} stanzaMeter="CM" />)
    const lines = Array.from(container.querySelectorAll('.verse-text')).map((el) => el.textContent)
    expect(lines[0]).toBe("The Lord's my shepherd, I'll not want.")
    expect(lines[1]).toBe('He makes me down to lie')
  })

  it('prints the split when the split is on', () => {
    const { container } = render(
      <StanzaList stanzas={stanzas} stanzaMeter="CM" showSyllables />,
    )
    const lines = Array.from(container.querySelectorAll('.verse-text')).map((el) => el.textContent)
    expect(lines[0]).toContain('shep-herd')
    expect(lines[1]).toBe('He makes me down to lie')
  })

  it('changes nothing but the boundaries inside a word', () => {
    const plain = render(<StanzaList stanzas={stanzas} stanzaMeter="CM" />)
    const split = render(<StanzaList stanzas={stanzas} stanzaMeter="CM" showSyllables />)
    const plainLines = Array.from(plain.container.querySelectorAll('.verse-text')).map((el) => el.textContent ?? '')
    const splitLines = Array.from(split.container.querySelectorAll('.verse-text')).map((el) => el.textContent ?? '')
    expect(splitLines).toHaveLength(plainLines.length)
    splitLines.forEach((line, index) => {
      expect(wordsOf(line)).toBe(wordsOf(plainLines[index]))
    })
  })

  it('keeps the verse numbers', () => {
    const plain = render(<StanzaList stanzas={stanzas} stanzaMeter="CM" />)
    const split = render(<StanzaList stanzas={stanzas} stanzaMeter="CM" showSyllables />)
    const numbers = (c: HTMLElement) =>
      Array.from(c.querySelectorAll('.verse-number')).map((el) => el.textContent)
    expect(numbers(split.container)).toEqual(numbers(plain.container))
  })

  it('keeps the common metre indentation', () => {
    const plain = render(<StanzaList stanzas={stanzas} stanzaMeter="CM" />)
    const split = render(<StanzaList stanzas={stanzas} stanzaMeter="CM" showSyllables />)
    const classes = (c: HTMLElement) =>
      Array.from(c.querySelectorAll('.verse-line')).map((el) => el.className)
    expect(classes(split.container)).toEqual(classes(plain.container))
  })
})
