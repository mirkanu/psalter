import { describe, it, expect } from 'vitest'
import {
  classifyVersionLabel,
  isFirstVersionLabel,
  isSecondVersionLabel,
  RECOMMENDED_LABEL_PATTERN,
  RECOMMENDED_MARKER,
  SECTION_LABEL_REGEX,
  isRecommendedVersionLabel,
  isVerseRangeSection,
  isVersificationLabel,
  resolveCanonicalVersion,
} from './canonical-psalm-version'
import { deriveVersionSlug, stripStar } from './psalm-slugs'

interface Version {
  id: number
  psalterNumber: string | null
}

const v = (id: number, psalterNumber: string | null): Version => ({ id, psalterNumber })

describe('isRecommendedVersionLabel', () => {
  it('recognises the marker', () => {
    expect(isRecommendedVersionLabel('45 (Second Version, Recommended)')).toBe(true)
    expect(isRecommendedVersionLabel('6 (First Version, Recommended)')).toBe(true)
  })

  it('does not mistake an unmarked versification for a recommended one', () => {
    expect(isRecommendedVersionLabel('45 (First Version)')).toBe(false)
    expect(isRecommendedVersionLabel('100 (Second Version)')).toBe(false)
    expect(isRecommendedVersionLabel('23')).toBe(false)
    expect(isRecommendedVersionLabel('119:1-8 (1)')).toBe(false)
    expect(isRecommendedVersionLabel(null)).toBe(false)
    expect(isRecommendedVersionLabel(undefined)).toBe(false)
  })
})

describe('isVerseRangeSection', () => {
  it('recognises Psalm 119 sections', () => {
    expect(isVerseRangeSection('119:1-8 (1)')).toBe(true)
    expect(isVerseRangeSection('119:169-176 (22)')).toBe(true)
  })

  it('does not mistake a versification or a plain number for a section', () => {
    expect(isVerseRangeSection('45 (First Version)')).toBe(false)
    expect(isVerseRangeSection('23')).toBe(false)
    expect(isVerseRangeSection(null)).toBe(false)
  })
})

describe('isVersificationLabel', () => {
  it('recognises both versification shapes', () => {
    expect(isVersificationLabel('45 (First Version)')).toBe(true)
    expect(isVersificationLabel('45 (Second Version, Recommended)')).toBe(true)
  })

  it('does not mistake a plain number or a section for a versification', () => {
    expect(isVersificationLabel('23')).toBe(false)
    expect(isVersificationLabel('119:1-8 (1)')).toBe(false)
    expect(isVersificationLabel(null)).toBe(false)
  })
})

describe('resolveCanonicalVersion', () => {
  it('picks the recommended versification', () => {
    const versions = [
      v(29, '45 (First Version)'),
      v(160, '45 (Second Version, Recommended)'),
    ]
    expect(resolveCanonicalVersion(versions)?.id).toBe(160)
  })

  it('picks the recommended versification whichever order the rows arrive in', () => {
    const versions = [
      v(160, '45 (Second Version, Recommended)'),
      v(29, '45 (First Version)'),
    ]
    expect(resolveCanonicalVersion(versions)?.id).toBe(160)
  })

  it('falls back to the lowest version id when nothing is marked', () => {
    const versions = [v(160, '45 (Second Version)'), v(29, '45 (First Version)')]
    expect(resolveCanonicalVersion(versions)?.id).toBe(29)
  })

  it('is stable across calls with the same input', () => {
    const versions = [v(29, '45 (First Version)'), v(160, '45 (Second Version)')]
    const first = resolveCanonicalVersion(versions)?.id
    const second = resolveCanonicalVersion(versions)?.id
    expect(first).toBe(second)
  })

  it('returns null for a psalm with no versifications', () => {
    expect(resolveCanonicalVersion([v(1, '23')])).toBeNull()
  })

  it("returns null for Psalm 119's verse-range sections", () => {
    const sections = [
      v(1, '119:1-8 (1)'),
      v(2, '119:9-16 (2)'),
      v(3, '119:17-24 (3)'),
    ]
    expect(resolveCanonicalVersion(sections)).toBeNull()
  })

  it('ignores verse-range sections when a psalm also has versifications', () => {
    const versions = [
      v(1, '119:1-8 (1)'),
      v(2, '45 (First Version)'),
      v(3, '45 (Second Version, Recommended)'),
    ]
    expect(resolveCanonicalVersion(versions)?.id).toBe(3)
  })

  it('returns null for an empty list', () => {
    expect(resolveCanonicalVersion([])).toBeNull()
  })
})

describe('the rule and the rendered slug agree', () => {
  // `deriveVersionSlug` marks the recommended versification with a `*` when
  // it renders the label. If the two ever disagreed, the site would show a
  // star on one versification and resolve to the other.
  const multiVersion = [
    v(29, '45 (First Version)'),
    v(160, '45 (Second Version, Recommended)'),
  ]

  it('stars the same version the rule calls canonical', () => {
    const starred = multiVersion
      .map((version) => ({
        version,
        label: deriveVersionSlug(45, version.psalterNumber, true),
      }))
      .filter((entry) => entry.label.includes('*'))

    expect(starred).toHaveLength(1)
    expect(starred[0].version.id).toBe(resolveCanonicalVersion(multiVersion)?.id)
  })

  it('agrees for a psalm whose recommended versification is the first', () => {
    const versions = [
      v(144, '6 (First Version, Recommended)'),
      v(157, '6 (Second Version)'),
    ]
    const starred = versions
      .map((version) => ({
        version,
        label: deriveVersionSlug(6, version.psalterNumber, true),
      }))
      .filter((entry) => entry.label.includes('*'))

    expect(starred).toHaveLength(1)
    expect(starred[0].version.id).toBe(resolveCanonicalVersion(versions)?.id)
  })

  it('gives the canonical versification a slug without the star', () => {
    const canonical = resolveCanonicalVersion(multiVersion)
    const label = deriveVersionSlug(45, canonical?.psalterNumber ?? null, true)
    expect(stripStar(label)).toBe('45b')
  })
})

describe('the SQL pattern matches the marker the rule uses', () => {
  it('is the marker in a LIKE pattern', () => {
    expect(RECOMMENDED_LABEL_PATTERN).toBe(`%${RECOMMENDED_MARKER}%`)
  })

  it('matches the labels the rule treats as recommended', () => {
    // A LIKE pattern, with `%` as the wildcard — so the pattern is turned
    // into a regex the way SQL's LIKE behaves, not the way it reads.
    const likeAsRegex = new RegExp(
      `^${RECOMMENDED_LABEL_PATTERN.replace(/%/g, '.*')}$`,
    )
    expect(likeAsRegex.test('45 (Second Version, Recommended)')).toBe(true)
    expect(likeAsRegex.test('6 (First Version, Recommended)')).toBe(true)
    expect(likeAsRegex.test('45 (First Version)')).toBe(false)
    expect(likeAsRegex.test('23')).toBe(false)
  })
})

describe('classifyVersionLabel', () => {
  it('recognises the three label shapes in the data', () => {
    expect(classifyVersionLabel('23')).toBe('plain')
    expect(classifyVersionLabel('45 (First Version)')).toBe('versification')
    expect(classifyVersionLabel('45 (Second Version, Recommended)')).toBe('versification')
    expect(classifyVersionLabel('119:1-8 (1)')).toBe('section')
  })

  it('treats a missing label as plain', () => {
    expect(classifyVersionLabel(null)).toBe('plain')
    expect(classifyVersionLabel(undefined)).toBe('plain')
    expect(classifyVersionLabel('')).toBe('plain')
  })

  it('agrees with the specialised classifiers', () => {
    for (const label of ['23', '45 (First Version)', '119:1-8 (1)', null]) {
      const kind = classifyVersionLabel(label)
      expect(isVersificationLabel(label)).toBe(kind === 'versification')
      expect(isVerseRangeSection(label)).toBe(kind === 'section')
    }
  })

  it('treats a section-shaped label as a section even when it says "Version"', () => {
    // The shape wins over the word: a verse-range section is a part of one
    // text, never an alternative to another. The SQL expression of the rule
    // excludes section-shaped labels for the same reason — see
    // `SECTION_LABEL_REGEX` and the equivalence test in explore.test.ts.
    expect(classifyVersionLabel('119:1-8 (Version 1)')).toBe('section')
    expect(isVersificationLabel('119:1-8 (Version 1)')).toBe(false)
  })
})

describe('the section shape is one shape in three spellings', () => {
  it('uses the same pattern for the classifier and for SQL', () => {
    // JavaScript RegExp and Postgres `~` both read `\d` as a digit class and
    // `^` as the start anchor, so one pattern serves both.
    expect(new RegExp(SECTION_LABEL_REGEX).test('119:1-8 (1)')).toBe(true)
    expect(new RegExp(SECTION_LABEL_REGEX).test('119:1-8 (Version 1)')).toBe(true)
    expect(new RegExp(SECTION_LABEL_REGEX).test('45 (First Version)')).toBe(false)
    expect(new RegExp(SECTION_LABEL_REGEX).test('23')).toBe(false)
  })
})

describe('isFirstVersionLabel / isSecondVersionLabel', () => {
  it('recognise the two versifications', () => {
    expect(isFirstVersionLabel('45 (First Version)')).toBe(true)
    expect(isFirstVersionLabel('45 (First Version, Recommended)')).toBe(true)
    expect(isFirstVersionLabel('45 (Second Version)')).toBe(false)
    expect(isSecondVersionLabel('45 (Second Version)')).toBe(true)
    expect(isSecondVersionLabel('45 (First Version)')).toBe(false)
    expect(isFirstVersionLabel('23')).toBe(false)
    expect(isSecondVersionLabel(null)).toBe(false)
  })
})
