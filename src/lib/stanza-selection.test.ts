import { describe, it, expect } from 'vitest'
import {
  ALL_VERSES_LABEL,
  describeSelection,
  filterStanzasBySelection,
  formatStanzaParam,
  parseStanzaParam,
  parseVerseRange,
  parseVerseRanges,
  pruneStanzaIndices,
  resolveSelection,
  resolveVerseRangeToStanzas,
  versesInLabels,
} from './stanza-selection'
import { deriveStanzaLabels } from './stanza-verse-labels'
import type { StructuredLyrics } from './lyrics-structured'

/**
 * Psalm 1's six stanzas, exactly as the live row has them: the verse refs sit
 * on lines 1, 3, 1, 2, 1, 2 of the six stanzas, and the lines before a ref
 * continue the verse already running.
 */
const psalmOne: StructuredLyrics = [
  { index: 0, lines: [{ text: 'a', bibleVerseRef: 1 }, { text: 'b' }, { text: 'c' }, { text: 'd' }] },
  { index: 1, lines: [{ text: 'e' }, { text: 'f', bibleVerseRef: 2 }, { text: 'g' }, { text: 'h' }] },
  { index: 2, lines: [{ text: 'i', bibleVerseRef: 3 }, { text: 'j' }, { text: 'k' }, { text: 'l' }] },
  { index: 3, lines: [{ text: 'm' }, { text: 'n', bibleVerseRef: 4 }, { text: 'o' }, { text: 'p' }] },
  { index: 4, lines: [{ text: 'q', bibleVerseRef: 5 }, { text: 'r' }, { text: 's' }, { text: 't' }] },
  { index: 5, lines: [{ text: 'u', bibleVerseRef: 6 }, { text: 'v' }, { text: 'w' }, { text: 'x' }] },
]

const labels = deriveStanzaLabels(psalmOne)

describe('parseStanzaParam', () => {
  it('parses a comma-separated list of indices', () => {
    expect(parseStanzaParam('2,5')).toEqual([2, 5])
  })

  it('parses a single index', () => {
    expect(parseStanzaParam('3')).toEqual([3])
  })

  it('de-duplicates and sorts', () => {
    expect(parseStanzaParam('5,2,2')).toEqual([2, 5])
  })

  it('returns null for an empty or absent value', () => {
    expect(parseStanzaParam('')).toBeNull()
    expect(parseStanzaParam('   ')).toBeNull()
    expect(parseStanzaParam(null)).toBeNull()
    expect(parseStanzaParam(undefined)).toBeNull()
  })

  it('returns null for something that is not a list of numbers', () => {
    expect(parseStanzaParam('all')).toBeNull()
    expect(parseStanzaParam('2,x')).toBeNull()
    expect(parseStanzaParam('2,')).toBeNull()
    expect(parseStanzaParam('-1')).toBeNull()
  })
})

describe('formatStanzaParam', () => {
  it('round-trips a selection', () => {
    expect(parseStanzaParam(formatStanzaParam([5, 2]))).toEqual([2, 5])
  })

  it('formats an empty selection as the empty string', () => {
    expect(formatStanzaParam([])).toBe('')
    expect(formatStanzaParam(null)).toBe('')
  })
})

describe('parseVerseRange', () => {
  it('parses a range', () => {
    expect(parseVerseRange('1-6')).toEqual({ ok: true, start: 1, end: 6 })
  })

  it('accepts an en dash and surrounding space', () => {
    expect(parseVerseRange(' 2 – 4 ')).toEqual({ ok: true, start: 2, end: 4 })
  })

  it('accepts a single verse as a range of one', () => {
    expect(parseVerseRange('3')).toEqual({ ok: true, start: 3, end: 3 })
  })

  it('rejects a range written the wrong way round', () => {
    expect(parseVerseRange('6-1')).toEqual({ ok: false, reason: 'not-a-range' })
  })

  it('rejects text', () => {
    expect(parseVerseRange('abc')).toEqual({ ok: false, reason: 'not-a-range' })
    expect(parseVerseRange('')).toEqual({ ok: false, reason: 'not-a-range' })
  })
})

describe('parseVerseRanges', () => {
  it('parses a single range', () => {
    expect(parseVerseRanges('1-6')).toEqual({ ok: true, ranges: [{ start: 1, end: 6 }] })
  })

  it('parses a single verse', () => {
    expect(parseVerseRanges('3')).toEqual({ ok: true, ranges: [{ start: 3, end: 3 }] })
  })

  it('parses a list of ranges', () => {
    expect(parseVerseRanges('1-3, 5')).toEqual({
      ok: true,
      ranges: [
        { start: 1, end: 3 },
        { start: 5, end: 5 },
      ],
    })
  })

  it('rejects a list with an empty part', () => {
    expect(parseVerseRanges('1-3,')).toEqual({ ok: false, reason: 'not-a-range' })
    expect(parseVerseRanges(',1')).toEqual({ ok: false, reason: 'not-a-range' })
  })

  it('rejects a part that is not a range', () => {
    expect(parseVerseRanges('1-3, abc')).toEqual({ ok: false, reason: 'not-a-range' })
  })

  it('rejects nothing at all', () => {
    expect(parseVerseRanges('')).toEqual({ ok: false, reason: 'not-a-range' })
  })
})

describe('resolveVerseRangeToStanzas', () => {  it('resolves a range inside one stanza to that whole stanza', () => {
    // Verse 2 begins on line 3 of stanza 2, so verse 2 alone selects stanza 2.
    const result = resolveVerseRangeToStanzas('2', labels)
    expect(result).toEqual({ ok: true, stanzas: [2], verses: [2] })
  })

  it('resolves a range across stanzas to all of them', () => {
    // Verse 1 runs into stanza 2 and verse 3 runs into stanza 4, so a range
    // covering verses 1-3 carries four stanzas.
    const result = resolveVerseRangeToStanzas('1-3', labels)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.stanzas).toEqual([1, 2, 3, 4])
  })

  it('resolves a range that covers the whole psalm', () => {
    const result = resolveVerseRangeToStanzas('1-6', labels)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.stanzas).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('resolves a list of ranges to the union of what each range covers', () => {
    // Verse 1 is carried by stanzas 1 and 2; verse 5 by stanza 5.
    const result = resolveVerseRangeToStanzas('1, 5', labels)
    expect(result).toEqual({ ok: true, stanzas: [1, 2, 5], verses: [1, 5] })
  })

  it('reports a range that names no verse in the psalm', () => {
    const result = resolveVerseRangeToStanzas('40-50', labels)
    expect(result).toEqual({ ok: false, reason: 'no-such-verses' })
  })

  it('reports text that is not a range', () => {
    const result = resolveVerseRangeToStanzas('abc', labels)
    expect(result).toEqual({ ok: false, reason: 'not-a-range' })
  })

  it('does not silently select everything for a range that matches nothing', () => {
    const result = resolveVerseRangeToStanzas('99', labels)
    expect(result.ok).toBe(false)
  })
})

describe('versesInLabels', () => {
  it('lists every verse the psalm carries', () => {
    expect(versesInLabels(labels)).toEqual([1, 2, 3, 4, 5, 6])
  })
})

describe('pruneStanzaIndices', () => {
  it('drops indices beyond the last stanza', () => {
    expect(pruneStanzaIndices([1, 9], labels)).toEqual([1])
  })

  it('keeps every valid index', () => {
    expect(pruneStanzaIndices([1, 6], labels)).toEqual([1, 6])
  })
})

describe('describeSelection', () => {
  it('reads as all vv. with no selection', () => {
    expect(describeSelection(null, labels)).toBe(ALL_VERSES_LABEL)
    expect(describeSelection([], labels)).toBe(ALL_VERSES_LABEL)
  })

  it('reads as the stanza label for a single stanza', () => {
    expect(describeSelection([2], labels)).toBe('vv. 1b-2')
    expect(describeSelection([3], labels)).toBe('v. 3a')
  })

  it('reads as a range for several stanzas', () => {
    expect(describeSelection([1, 2], labels)).toBe('vv. 1-2')
    // Stanza 5 carries verse 5, and stanza 6 carries verse 6.
    expect(describeSelection([2, 5], labels)).toBe('vv. 1-5')
  })

  it('ignores indices that no longer exist', () => {
    expect(describeSelection([2, 99], labels)).toBe('vv. 1b-2')
  })
})

describe('resolveSelection', () => {
  it('reads the selection from the URL', () => {
    const selection = resolveSelection({ labels, paramValue: '2,5' })
    expect(selection.indices).toEqual([2, 5])
    expect(selection.source).toBe('url')
    expect(selection.hasSelection).toBe(true)
    expect(selection.description).toBe('vv. 1-5')
  })

  it('resolves a precenting set item\'s verse range when the URL carries none', () => {
    const selection = resolveSelection({ labels, paramValue: null, verseRange: '1-3' })
    expect(selection.source).toBe('verse-range')
    expect(selection.indices).toEqual([1, 2, 3, 4])
    expect(selection.hasSelection).toBe(true)
  })

  it('lets the URL win over a precenting verse range', () => {
    const selection = resolveSelection({ labels, paramValue: '6', verseRange: '1-3' })
    expect(selection.source).toBe('url')
    expect(selection.indices).toEqual([6])
  })

  it('has no selection when there is neither', () => {
    const selection = resolveSelection({ labels })
    expect(selection.source).toBe('none')
    expect(selection.hasSelection).toBe(false)
    expect(selection.description).toBe(ALL_VERSES_LABEL)
  })

  it('prunes indices that no longer exist', () => {
    const selection = resolveSelection({ labels, paramValue: '2,99' })
    expect(selection.indices).toEqual([2])
  })

  it('ignores a verse range that names no verse in the psalm', () => {
    const selection = resolveSelection({ labels, verseRange: '40-50' })
    expect(selection.source).toBe('none')
    expect(selection.hasSelection).toBe(false)
  })
})

describe('filterStanzasBySelection', () => {
  it('keeps only the selected stanzas', () => {
    const filtered = filterStanzasBySelection(psalmOne, [2, 5])
    expect(filtered).toHaveLength(2)
    expect(filtered.map((s) => s.index)).toEqual([1, 4])
  })

  it('keeps every stanza when there is no selection', () => {
    expect(filterStanzasBySelection(psalmOne, [])).toHaveLength(6)
    expect(filterStanzasBySelection(psalmOne, null)).toHaveLength(6)
  })
})
