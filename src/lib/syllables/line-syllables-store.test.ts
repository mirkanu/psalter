import { describe, it, expect } from 'vitest'
import { applyStoredDivisions, lineKey } from './line-syllables-store'
import type { StructuredLyrics } from '../lyrics-structured'

/**
 * The read path: the stored division of a line is put on the line, and a line
 * with no stored division is left alone.
 */
describe('the stored divisions on the lines', () => {
  const structured: StructuredLyrics = [
    {
      index: 0,
      lines: [
        { text: 'That man hath perfect blessedness,' },
        { text: 'who walketh not astray' },
      ],
    },
    {
      index: 1,
      lines: [{ text: 'In counsel of ungodly men,' }],
    },
  ]

  it('puts a division on the line it belongs to', () => {
    const divisions = new Map([
      [lineKey(0, 0), [['That'], ['man'], ['hath'], ['per', 'fect'], ['bless', 'ed', 'ness,']]],
    ])
    const applied = applyStoredDivisions(structured, divisions)
    expect(applied?.[0]?.lines[0]?.wordSyllables?.[3]).toEqual(['per', 'fect'])
  })

  it('leaves a line with no division alone', () => {
    const divisions = new Map([[lineKey(0, 0), [['That']]]])
    const applied = applyStoredDivisions(structured, divisions)
    expect(applied?.[0]?.lines[1]?.wordSyllables).toBeUndefined()
    expect(applied?.[1]?.lines[0]?.wordSyllables).toBeUndefined()
  })

  it('keeps the hand-override of a line that has one', () => {
    const withOverride: StructuredLyrics = [
      { index: 0, lines: [{ text: 'a line', syllables: ['a', 'line'] }] },
    ]
    const divisions = new Map([[lineKey(0, 0), [['a'], ['line']]]])
    const applied = applyStoredDivisions(withOverride, divisions)
    expect(applied?.[0]?.lines[0]?.syllables).toEqual(['a', 'line'])
    expect(applied?.[0]?.lines[0]?.wordSyllables).toEqual([['a'], ['line']])
  })

  it('changes nothing when there are no divisions', () => {
    expect(applyStoredDivisions(structured, new Map())).toBe(structured)
    expect(applyStoredDivisions(structured, null)).toBe(structured)
    expect(applyStoredDivisions(null, new Map())).toBeNull()
  })
})
