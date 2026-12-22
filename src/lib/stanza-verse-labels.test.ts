import { describe, it, expect } from 'vitest'
import { deriveStanzaLabels, formatStanzaLabel } from './stanza-verse-labels'
import type { StructuredLyrics } from './lyrics-structured'

/** Build a stanza from a list of [verseRef|null, text] pairs. */
function stanza(index: number, lines: Array<[number | null, string]>): StructuredLyrics[number] {
  return {
    index,
    lines: lines.map(([verse, text]) => (verse === null ? { text } : { text, bibleVerseRef: verse })),
  }
}

/**
 * Psalm 1, the live row (psalm_versions.id 149, CM). The verse refs sit on
 * lines 1, 3, 1, 2, 1, 2 of the six stanzas.
 */
const psalmOneLyrics = (): StructuredLyrics => [
  stanza(0, [[1, 'That man hath perfect blessedness,'], [null, 'who walketh not astray'], [null, 'In counsel of ungodly men,'], [null, "nor stands in sinners' way,"]]),
  stanza(1, [[null, "Nor sitteth in the scorner's chair:"], [null, 'But placeth his delight'], [2, 'Upon God\u2019s law, and meditates'], [null, 'on his law day and night.']]),
  stanza(2, [[3, 'He shall be like a tree that grows'], [null, 'near planted by a river,'], [null, 'Which in his season yields his fruit,'], [null, 'and his leaf fadeth never:']]),
  stanza(3, [[null, 'And all he doth shall prosper well'], [null, 'The wicked are not so;'], [4, 'But like they are unto the chaff,'], [null, 'which wind drives to and fro.']]),
  stanza(4, [[5, 'In judgment therefore shall not stand'], [null, 'such as ungodly are;'], [null, "Nor in th' assembly of the just"], [null, 'shall wicked men appear.']]),
  stanza(5, [[6, 'For why? the way of godly men'], [null, 'unto the Lord is known:'], [null, 'Whereas the way of wicked men'], [null, 'shall quite be overthrown.']]),
]

describe('deriveStanzaLabels', () => {
  it('labels Psalm 1: six stanzas, verses split into lettered parts', () => {
    const lyrics = psalmOneLyrics()

    const labels = deriveStanzaLabels(lyrics)
    expect(labels.map((l) => l.label)).toEqual([
      'v. 1a',
      'vv. 1b-2',
      'v. 3a',
      'vv. 3b-4',
      'v. 5',
      'v. 6',
    ])
    expect(labels.map((l) => l.index)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('also carries the bare verse range, without the prefix', () => {
    // The selector's boxes show this: the heading above the grid already
    // says "Verses", so the prefix would be noise there.
    const labels = deriveStanzaLabels(psalmOneLyrics())
    expect(labels.map((l) => l.verseRange)).toEqual([
      '1a',
      '1b-2',
      '3a',
      '3b-4',
      '5',
      '6',
    ])
  })

  it('labels a stanza that carries two whole verses', () => {
    const lyrics: StructuredLyrics = [
      stanza(0, [[1, 'That man hath perfect blessedness,'], [null, 'who walketh not astray'], [2, 'In counsel of ungodly men,'], [null, 'nor stands in sinners\u2019 way,']]),
    ]
    expect(deriveStanzaLabels(lyrics)[0]!.label).toBe('vv. 1-2')
  })

  it('labels a stanza that carries one whole verse', () => {
    const lyrics: StructuredLyrics = [
      stanza(0, [[3, 'He shall be like a tree'], [null, 'near planted by a river,'] ]),
    ]
    expect(deriveStanzaLabels(lyrics)[0]!.label).toBe('v. 3')
  })

  it('splits a verse that runs across three stanzas into a, b and c', () => {
    const lyrics: StructuredLyrics = [
      stanza(0, [[7, 'Verse seven begins here'], [null, 'and continues']]),
      stanza(1, [[null, 'still verse seven'], [null, 'and more']]),
      stanza(2, [[null, 'verse seven ends here'], [8, 'and verse eight begins']]),
    ]
    expect(deriveStanzaLabels(lyrics).map((l) => l.label)).toEqual([
      'v. 7a',
      'v. 7b',
      'vv. 7c-8',
    ])
  })

  it('gives every stanza a label even when the lyrics carry no verse numbers', () => {
    const lyrics: StructuredLyrics = [
      stanza(0, [[null, 'a line'], [null, 'another line']]),
      stanza(1, [[null, 'a line'], [null, 'another line']]),
    ]
    const labels = deriveStanzaLabels(lyrics)
    expect(labels).toHaveLength(2)
    expect(labels[0]!.label).toBe('—')
    expect(labels[1]!.label).toBe('—')
  })

  it('returns nothing for no lyrics', () => {
    expect(deriveStanzaLabels(null)).toEqual([])
    expect(deriveStanzaLabels([])).toEqual([])
  })

  it('records the first and last verse a stanza carries', () => {
    const lyrics: StructuredLyrics = [
      stanza(0, [[1, 'one'], [null, 'still one'], [2, 'two']]),
    ]
    const label = deriveStanzaLabels(lyrics)[0]!
    expect(label.firstVerse).toBe(1)
    expect(label.lastVerse).toBe(2)
  })
})

describe('formatStanzaLabel', () => {
  it('renders a single span with v.', () => {
    expect(formatStanzaLabel([{ verse: 3, part: null }])).toBe('v. 3')
    expect(formatStanzaLabel([{ verse: 3, part: 'a' }])).toBe('v. 3a')
  })

  it('renders several spans with vv. and a range', () => {
    expect(formatStanzaLabel([
      { verse: 1, part: 'b' },
      { verse: 2, part: null },
    ])).toBe('vv. 1b-2')
  })

  it('renders nothing for no spans', () => {
    expect(formatStanzaLabel([])).toBe('—')
  })
})
