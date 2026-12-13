import { describe, it, expect } from 'vitest'
import {
  buildOrderedSlugsFromRows,
  getNeighborsFromOrdered,
} from './psalm-navigation-order'

/**
 * The ordering rule, tested as the pure function it is.
 *
 * The rows are shaped like `psalms LEFT JOIN psalm_versions`: one row per
 * versification, in psalm-id then version-id order.
 */
const row = (psalmId: number, versionId: number, psalterNumber: string | null) => ({
  psalmId,
  versionId,
  psalterNumber,
})

const PSALM_45 = [
  row(45, 29, '45 (First Version)'),
  row(45, 160, '45 (Second Version, Recommended)'),
]

const PSALM_6 = [
  row(6, 144, '6 (First Version, Recommended)'),
  row(6, 157, '6 (Second Version)'),
]

const PSALM_23 = [row(23, 100, '23')]

const PSALM_119 = [
  row(119, 1, '119:1-8 (1)'),
  row(119, 2, '119:9-16 (2)'),
  row(119, 3, '119:17-24 (3)'),
]

describe('buildOrderedSlugsFromRows', () => {
  it('emits one stop per psalm, on the canonical versification', () => {
    const { ordered } = buildOrderedSlugsFromRows([...PSALM_23, ...PSALM_45, ...PSALM_6])
    expect(ordered).toEqual(['23', '45b', '6a'])
  })

  it('does not emit the non-canonical versification as a stop', () => {
    const { ordered } = buildOrderedSlugsFromRows(PSALM_45)
    expect(ordered).toContain('45b')
    expect(ordered).not.toContain('45a')
  })

  it('keeps every verse-range section of Psalm 119 as a stop', () => {
    const { ordered } = buildOrderedSlugsFromRows(PSALM_119)
    expect(ordered).toEqual(['119-1-8', '119-9-16', '119-17-24'])
  })

  it('maps the bare numeric slug to the canonical versification', () => {
    const { numericToCanonical } = buildOrderedSlugsFromRows([...PSALM_45, ...PSALM_6])
    expect(numericToCanonical.get(45)).toBe('45b')
    expect(numericToCanonical.get(6)).toBe('6a')
  })

  it('maps the bare numeric slug of Psalm 119 to its first section', () => {
    const { numericToCanonical } = buildOrderedSlugsFromRows(PSALM_119)
    expect(numericToCanonical.get(119)).toBe('119-1-8')
  })

  it('does not map a single-version psalm, whose slug is the number itself', () => {
    const { numericToCanonical } = buildOrderedSlugsFromRows(PSALM_23)
    expect(numericToCanonical.has(23)).toBe(false)
  })

  it('falls back to the lowest version id when no versification is marked', () => {
    const { ordered } = buildOrderedSlugsFromRows([
      row(45, 160, '45 (Second Version)'),
      row(45, 29, '45 (First Version)'),
    ])
    expect(ordered).toEqual(['45a'])
  })

  it('keeps the position of a psalm stable when the canonical versification is the second one', () => {
    // Psalm 45 sits between 44 and 46. Its canonical versification is the
    // second one, and the stop must still sit between them.
    const { ordered } = buildOrderedSlugsFromRows([
      row(44, 50, '44'),
      ...PSALM_45,
      row(46, 60, '46'),
    ])
    expect(ordered).toEqual(['44', '45b', '46'])
  })

  it('ignores rows with no psalm', () => {
    const { ordered } = buildOrderedSlugsFromRows([
      { psalmId: null, versionId: 1, psalterNumber: null },
      ...PSALM_23,
    ])
    expect(ordered).toEqual(['23'])
  })

  it('produces one stop per psalm plus Psalm 119\'s sections for the whole book', () => {
    // A book of 150 psalms, 13 of them with two versifications, and Psalm 119
    // with 22 sections: 150 stops, of which Psalm 119's are 22 rather than 1.
    const rows = []
    let versionId = 1
    for (let psalmId = 1; psalmId <= 150; psalmId++) {
      if (psalmId === 119) {
        for (let section = 1; section <= 22; section++) {
          rows.push(row(119, versionId++, `119:${section * 8 - 7}-${section * 8} (${section})`))
        }
        continue
      }
      if (psalmId <= 13) {
        rows.push(row(psalmId, versionId++, `${psalmId} (First Version)`))
        rows.push(row(psalmId, versionId++, `${psalmId} (Second Version, Recommended)`))
        continue
      }
      rows.push(row(psalmId, versionId++, String(psalmId)))
    }
    const { ordered } = buildOrderedSlugsFromRows(rows)
    expect(ordered).toHaveLength(150 + 21)
    expect(new Set(ordered).size).toBe(ordered.length)
  })
})

describe('getNeighborsFromOrdered', () => {
  const rows = [
    row(44, 50, '44'),
    ...PSALM_45,
    row(46, 60, '46'),
  ]

  it('steps from one psalm to the next', () => {
    const { ordered, numericToCanonical } = buildOrderedSlugsFromRows(rows)
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '44').next).toBe('45b')
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '45b').next).toBe('46')
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '45b').prev).toBe('44')
  })

  it('the bare numeric slug of a multi-version psalm resolves to its canonical stop', () => {
    const { ordered, numericToCanonical } = buildOrderedSlugsFromRows(rows)
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '45')).toEqual({
      prev: '44',
      next: '46',
    })
  })

  it('the non-canonical versification steps to the neighbouring psalms, not to the other text', () => {
    // A visitor reading the First Version of Psalm 45 is reading Psalm 45;
    // "next psalm" means Psalm 46. The other text is not a stop.
    const { ordered, numericToCanonical } = buildOrderedSlugsFromRows(rows)
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '45a')).toEqual({
      prev: '44',
      next: '46',
    })
  })

  it('has no neighbour at the ends of the book', () => {
    const { ordered, numericToCanonical } = buildOrderedSlugsFromRows([
      row(1, 10, '1'),
      ...PSALM_45,
      row(150, 200, '150'),
    ])
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '1').prev).toBeNull()
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '150').next).toBeNull()
  })

  it('has no neighbours for a slug that is not a psalm', () => {
    const { ordered, numericToCanonical } = buildOrderedSlugsFromRows(rows)
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, 'not-a-psalm')).toEqual({
      prev: null,
      next: null,
    })
  })

  it("Psalm 119's sections are all steps", () => {
    const rows119 = [
      row(118, 10, '118'),
      ...PSALM_119,
      row(120, 30, '120'),
    ]
    const { ordered, numericToCanonical } = buildOrderedSlugsFromRows(rows119)
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '119-1-8').prev).toBe('118')
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '119-1-8').next).toBe('119-9-16')
    expect(getNeighborsFromOrdered(ordered, numericToCanonical, '119-17-24').next).toBe('120')
  })
})
