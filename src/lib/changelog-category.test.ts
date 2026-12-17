import { describe, it, expect } from 'vitest'
import {
  CHANGELOG_CATEGORIES,
  DEFAULT_CHANGELOG_CATEGORY,
  parseChangelogCategory,
} from './changelog-category'

describe('parseChangelogCategory', () => {
  it('reads the two marks', () => {
    expect(parseChangelogCategory('major')).toBe('major')
    expect(parseChangelogCategory('minor')).toBe('minor')
  })

  it('is case-insensitive', () => {
    expect(parseChangelogCategory('Major')).toBe('major')
    expect(parseChangelogCategory(' MINOR ')).toBe('minor')
  })

  it('reads no mark from an empty value', () => {
    expect(parseChangelogCategory('')).toBeNull()
    expect(parseChangelogCategory('   ')).toBeNull()
    expect(parseChangelogCategory(undefined)).toBeNull()
    expect(parseChangelogCategory(null)).toBeNull()
    expect(parseChangelogCategory(3)).toBeNull()
  })

  it('refuses a mark that is neither Major nor Minor', () => {
    expect(parseChangelogCategory('urgent')).toBeNull()
  })
})

describe('the marks', () => {
  it('are major and minor', () => {
    expect([...CHANGELOG_CATEGORIES]).toEqual(['major', 'minor'])
  })

  it('default to major — the description is shown in full', () => {
    expect(DEFAULT_CHANGELOG_CATEGORY).toBe('major')
  })
})
