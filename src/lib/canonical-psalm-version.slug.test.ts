import { describe, it, expect } from 'vitest'
import { resolveVersionForSlug } from './canonical-psalm-version'

interface Version {
  id: number
  psalterNumber: string | null
}

const v = (id: number, psalterNumber: string | null): Version => ({ id, psalterNumber })

const PSALM_45 = [
  v(29, '45 (First Version)'),
  v(160, '45 (Second Version, Recommended)'),
]

const PSALM_6 = [
  v(144, '6 (First Version, Recommended)'),
  v(157, '6 (Second Version)'),
]

const PSALM_23 = [v(100, '23')]

const PSALM_119 = [
  v(1, '119:1-8 (1)'),
  v(2, '119:9-16 (2)'),
  v(3, '119:17-24 (3)'),
]

describe('resolveVersionForSlug', () => {
  it('a bare numeric slug resolves to the canonical versification', () => {
    expect(resolveVersionForSlug(PSALM_45, { psalmId: 45 })?.id).toBe(160)
    expect(resolveVersionForSlug(PSALM_6, { psalmId: 6 })?.id).toBe(144)
  })

  it('an explicit "a" resolves to the First Version, whatever is recommended', () => {
    expect(resolveVersionForSlug(PSALM_45, { psalmId: 45, versionLetter: 'a' })?.id).toBe(29)
    expect(resolveVersionForSlug(PSALM_6, { psalmId: 6, versionLetter: 'a' })?.id).toBe(144)
  })

  it('an explicit "b" resolves to the Second Version', () => {
    expect(resolveVersionForSlug(PSALM_45, { psalmId: 45, versionLetter: 'b' })?.id).toBe(160)
    expect(resolveVersionForSlug(PSALM_6, { psalmId: 6, versionLetter: 'b' })?.id).toBe(157)
  })

  it('a psalm with one versification is unaffected', () => {
    expect(resolveVersionForSlug(PSALM_23, { psalmId: 23 })?.id).toBe(100)
    expect(resolveVersionForSlug(PSALM_23, { psalmId: 23, versionLetter: 'a' })?.id).toBe(100)
  })

  it('a Psalm 119 range slug resolves to that section', () => {
    expect(
      resolveVersionForSlug(PSALM_119, { psalmId: 119, verseRange: '9-16' })?.id,
    ).toBe(2)
  })

  it('a bare Psalm 119 slug resolves to the first section', () => {
    expect(resolveVersionForSlug(PSALM_119, { psalmId: 119 })?.id).toBe(1)
  })

  it('does not depend on the order the rows arrive in', () => {
    const shuffled = [...PSALM_45].reverse()
    expect(resolveVersionForSlug(shuffled, { psalmId: 45 })?.id).toBe(160)
    expect(resolveVersionForSlug(shuffled, { psalmId: 45, versionLetter: 'a' })?.id).toBe(29)
  })

  it('returns null for a psalm with no versions', () => {
    expect(resolveVersionForSlug([], { psalmId: 1 })).toBeNull()
  })
})
