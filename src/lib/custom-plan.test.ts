import { describe, it, expect } from 'vitest'
import {
  buildPlanMaterial,
  cutByReading,
  cutByStanzaCount,
  dayProgress,
  groupStanzas,
  nextDay,
  parseStanzaKey,
  planGroupHref,
  resolveReadingStanzas,
  stanzaKey,
} from './custom-plan'
import { deriveStanzaLabels } from './stanza-verse-labels'
import type { PlanReading, PlanVersion } from './custom-plan'
import type { StructuredLyrics } from './lyrics-structured'

/**
 * A psalm version with `count` stanzas, each of which begins a new Bible
 * verse, so that the verses and the stanzas are one to one — the simplest
 * shape, and the one that makes the expected numbers obvious.
 */
function version(
  id: number,
  psalmId: number,
  count: number,
  psalterNumber: string | null = null,
): PlanVersion {
  const lyrics: StructuredLyrics = Array.from({ length: count }, (_, i) => ({
    index: i,
    lines: [{ text: 'x', bibleVerseRef: i + 1 }],
  }))
  return { id, psalmId, psalterNumber, labels: deriveStanzaLabels(lyrics), slug: String(psalmId) }
}

function reading(dayNumber: number, psalmId: number, start: number, end: number): PlanReading {
  return { dayNumber, psalmId, startingVerse: start, endingVerse: end }
}

describe('resolveReadingStanzas', () => {
  it('resolves a reading to the stanzas that carry its verses', () => {
    const v1 = version(10, 1, 6)
    const result = resolveReadingStanzas(reading(1, 1, 2, 4), [v1])
    expect(result).not.toBeNull()
    expect(result!.versionId).toBe(10)
    expect(result!.stanzaIndices).toEqual([2, 3, 4])
  })

  it('uses the recommended versification when a psalm has two', () => {
    const first = version(20, 45, 4, '45 (First Version)')
    const second = version(21, 45, 5, '45 (Second Version, Recommended)')
    const result = resolveReadingStanzas(reading(1, 45, 1, 2), [first, second])
    expect(result!.versionId).toBe(21)
  })

  it('uses the section whose label carries the reading range, for Psalm 119', () => {
    const one = version(30, 119, 2, '119:1-8 (1)')
    const two = version(31, 119, 2, '119:9-16 (2)')
    const result = resolveReadingStanzas(reading(1, 119, 9, 16), [one, two])
    expect(result!.versionId).toBe(31)
  })

  it('falls back to the whole of the version when the range places no stanza', () => {
    // A version whose text carries no verse numbers cannot place the range,
    // so the reading takes the whole psalm — once, not twice.
    const v = { id: 40, psalmId: 148, psalterNumber: '148', labels: [], slug: '148' }
    const result = resolveReadingStanzas(reading(1, 148, 1, 6), [v])
    expect(result).toBeNull()
  })

  it('falls back to the whole of a version whose verses do not cover the range', () => {
    const v = version(41, 148, 3) // verses 1-3 only
    const result = resolveReadingStanzas(reading(1, 148, 7, 14), [v])
    expect(result).not.toBeNull()
    expect(result!.versionId).toBe(41)
    expect(result!.stanzaIndices).toEqual([1, 2, 3])
  })

  it('returns null when the psalm has no version at all', () => {
    expect(resolveReadingStanzas(reading(1, 99, 1, 2), [])).toBeNull()
  })
})

describe('buildPlanMaterial', () => {
  it('counts a stanza claimed by two readings once, and gives it to the earlier', () => {
    const v = version(50, 1, 4)
    // Verse 2 runs through stanzas 2 and 3, so both readings claim stanza 2.
    const material = buildPlanMaterial(
      [reading(1, 1, 1, 2), reading(2, 1, 2, 3)],
      [v],
    )
    expect(material.units.length).toBe(3)
    expect(material.byReading.get(1)!.map((s) => s.stanzaIndex)).toEqual([1, 2])
    expect(material.byReading.get(2)!.map((s) => s.stanzaIndex)).toEqual([3])
  })

  it('keeps the material in the order the plan reads it', () => {
    const material = buildPlanMaterial(
      [reading(1, 1, 1, 2), reading(2, 2, 1, 1)],
      [version(60, 1, 3), version(61, 2, 2)],
    )
    expect(material.units.map((u) => `${u.psalmId}:${u.stanzaIndex}`)).toEqual([
      '1:1',
      '1:2',
      '2:1',
    ])
  })

  it('leaves a reading out when no version of its psalm can place it', () => {
    const material = buildPlanMaterial([reading(1, 99, 1, 2)], [version(70, 1, 3)])
    expect(material.units.length).toBe(0)
    expect(material.byReading.get(1)).toEqual([])
  })
})

describe('the two cuts', () => {
  const readings = [reading(1, 1, 1, 3), reading(2, 2, 1, 2)]
  const versions = [version(80, 1, 3), version(81, 2, 2)]
  const material = buildPlanMaterial(readings, versions)

  it('the year plan holds one day per reading', () => {
    const days = cutByReading(material, readings)
    expect(days.length).toBe(2)
    expect(days[0]!.readingDayNumber).toBe(1)
    expect(days[0]!.stanzaCount).toBe(3)
    expect(days[1]!.readingDayNumber).toBe(2)
  })

  it('the stanza plan holds the same material in the same order', () => {
    const days = cutByStanzaCount(material, 2)
    expect(days.flatMap((d) => d.groups.flatMap((g) => g.stanzaIndices))).toEqual([1, 2, 3, 1, 2])
    expect(days.flatMap((d) => d.groups.map((g) => g.psalmId))).toEqual([1, 1, 2, 2])
  })

  it('no day of the stanza plan holds more than x stanzas', () => {
    for (const x of [1, 2, 3, 4, 5]) {
      const days = cutByStanzaCount(material, x)
      expect(Math.max(...days.map((d) => d.stanzaCount))).toBeLessThanOrEqual(x)
    }
  })

  it('a count below one is not a plan', () => {
    expect(() => cutByStanzaCount(material, 0)).toThrow()
    expect(() => cutByStanzaCount(material, 1.5)).toThrow()
  })

  it('the two cuts hold the same stanzas', () => {
    const year = cutByReading(material, readings).flatMap((d) =>
      d.groups.flatMap((g) => g.stanzaIndices.map((i) => `${g.versionId}:${i}`)),
    )
    const stanzas = cutByStanzaCount(material, 2).flatMap((d) =>
      d.groups.flatMap((g) => g.stanzaIndices.map((i) => `${g.versionId}:${i}`)),
    )
    expect(stanzas).toEqual(year)
  })
})

describe('the limit to a single psalm a day', () => {
  const readings = [reading(1, 1, 1, 3), reading(2, 2, 1, 2)]
  const versions = [version(80, 1, 3), version(81, 2, 2)]
  const material = buildPlanMaterial(readings, versions)

  it('no day holds stanzas of two psalms', () => {
    for (const x of [1, 2, 3, 4, 5]) {
      const days = cutByStanzaCount(material, x, true)
      for (const day of days) {
        const psalms = new Set(day.groups.map((g) => g.psalmId))
        expect(psalms.size).toBe(1)
      }
    }
  })

  it('a day may then hold fewer stanzas than the count chosen', () => {
    // Psalm 1 has three stanzas and psalm 2 has two, so at a count of four
    // the second day holds only the two stanzas of psalm 2.
    const days = cutByStanzaCount(material, 4, true)
    expect(days.length).toBe(2)
    expect(days[0]!.stanzaCount).toBe(3)
    expect(days[1]!.stanzaCount).toBe(2)
  })

  it('the same stanzas are held, in the same order', () => {
    const plain = cutByStanzaCount(material, 4, false).flatMap((d) =>
      d.groups.flatMap((g) => g.stanzaIndices.map((i) => `${g.versionId}:${i}`)),
    )
    const single = cutByStanzaCount(material, 4, true).flatMap((d) =>
      d.groups.flatMap((g) => g.stanzaIndices.map((i) => `${g.versionId}:${i}`)),
    )
    expect(single).toEqual(plain)
  })

  it('the year plan is not affected by it', () => {
    expect(cutByReading(material, readings).length).toBe(2)
  })
})

describe('groupStanzas', () => {
  it('groups consecutive stanzas of one version, and splits at a change', () => {
    const groups = groupStanzas([
      { versionId: 1, psalmId: 1, stanzaIndex: 1 },
      { versionId: 1, psalmId: 1, stanzaIndex: 2 },
      { versionId: 2, psalmId: 2, stanzaIndex: 1 },
    ])
    expect(groups.length).toBe(2)
    expect(groups[0]!.stanzaIndices).toEqual([1, 2])
    expect(groups[1]!.stanzaIndices).toEqual([1])
  })
})

describe('planGroupHref', () => {
  it('names the version and the stanzas', () => {
    const versions = [version(90, 45, 5, '45 (Second Version, Recommended)')]
    versions[0]!.slug = '45b'
    const href = planGroupHref({ psalmId: 45, versionId: 90, stanzaIndices: [2, 3] }, versions)
    expect(href).toBe('/psalms/45b?stanzas=2,3')
  })
})

describe('the tick key', () => {
  it('round-trips', () => {
    expect(stanzaKey(12, 3)).toBe('12:3')
    expect(parseStanzaKey('12:3')).toEqual({ versionId: 12, stanzaIndex: 3 })
    expect(parseStanzaKey('nonsense')).toBeNull()
  })
})

describe('dayProgress', () => {
  const day = {
    index: 1,
    readingDayNumber: 1,
    stanzaCount: 3,
    groups: [{ psalmId: 1, versionId: 7, stanzaIndices: [1, 2, 3] }],
  }

  it('reports a partly done day as not done', () => {
    const progress = dayProgress(day, new Set([stanzaKey(7, 1)]))
    expect(progress.ticked).toBe(1)
    expect(progress.total).toBe(3)
    expect(progress.done).toBe(false)
  })

  it('reports a fully ticked day as done', () => {
    const ticked = new Set([stanzaKey(7, 1), stanzaKey(7, 2), stanzaKey(7, 3)])
    expect(dayProgress(day, ticked).done).toBe(true)
  })
})

describe('nextDay', () => {
  it('names the first day not done', () => {
    const days = [
      { index: 1, readingDayNumber: 1, stanzaCount: 1, groups: [{ psalmId: 1, versionId: 7, stanzaIndices: [1] }] },
      { index: 2, readingDayNumber: 2, stanzaCount: 1, groups: [{ psalmId: 2, versionId: 8, stanzaIndices: [1] }] },
    ]
    const ticked = new Set(['7:1'])
    expect(nextDay(days, ticked)!.index).toBe(2)
  })

  it('is null when the plan is finished', () => {
    const days = [
      { index: 1, readingDayNumber: 1, stanzaCount: 1, groups: [{ psalmId: 1, versionId: 7, stanzaIndices: [1] }] },
    ]
    expect(nextDay(days, new Set(['7:1']))).toBeNull()
  })
})
