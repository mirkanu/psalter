import { describe, it, expect, vi } from 'vitest'

// The module imports the database client; the joining under test does not
// touch it, so the client is replaced rather than connected to.
vi.mock('@/db', () => ({ db: {} }))

import { buildTuneUsage, findUnreferencedTunes, usageForTune } from './tune-usage'

describe('buildTuneUsage', () => {
  it('counts the services that sang a tune and the sets that chose it', () => {
    const usage = buildTuneUsage({
      serviceCounts: [{ tuneId: 1, count: 2 }],
      setCounts: [{ tuneId: 1, count: 1 }],
      linkCounts: [],
    })
    const tune = usage.get(1)!
    expect(tune.serviceCount).toBe(2)
    expect(tune.setCount).toBe(1)
    expect(tune.references).toContain('service')
    expect(tune.references).toContain('set')
    expect(tune.referenced).toBe(true)
  })

  it('marks a tune that is recommended for a psalm as referenced', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [{ tuneId: 2, links: 1, recommended: 1, backup: 0, historical: 0 }],
    })
    const tune = usage.get(2)!
    expect(tune.recommendedPsalmCount).toBe(1)
    expect(tune.references).toContain('recommended')
    expect(tune.referenced).toBe(true)
  })

  it('marks a tune with only a historical link as referenced', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [{ tuneId: 3, links: 0, recommended: 0, backup: 0, historical: 1 }],
    })
    const tune = usage.get(3)!
    expect(tune.historicalPsalmCount).toBe(1)
    expect(tune.references).toEqual(['historical'])
    expect(tune.referenced).toBe(true)
  })

  it('leaves a tune nothing references with no references at all', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [],
    })
    expect(usage.has(4)).toBe(false)
    expect(usageForTune(usage, 4).referenced).toBe(false)
    expect(usageForTune(usage, 4).serviceCount).toBe(0)
    expect(usageForTune(usage, 4).setCount).toBe(0)
    expect(usageForTune(usage, 4).references).toEqual([])
  })

  it('counts a backup link as a reference in its own right', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [{ tuneId: 5, links: 2, recommended: 0, backup: 2, historical: 0 }],
    })
    expect(usage.get(5)!.backupPsalmCount).toBe(2)
    expect(usage.get(5)!.references).toEqual(['psalm', 'backup'])
  })
})

describe('findUnreferencedTunes', () => {
  const allTunes = [
    { id: 1, name: 'Recommended' },
    { id: 2, name: 'Historical' },
    { id: 3, name: 'Nothing' },
    { id: 4, name: 'Backup' },
    { id: 5, name: 'Sung' },
  ]

  it('lists a tune nothing references', () => {
    const usage = buildTuneUsage({
      serviceCounts: [{ tuneId: 5, count: 1 }],
      setCounts: [],
      linkCounts: [
        { tuneId: 1, links: 1, recommended: 1, backup: 0, historical: 0 },
        { tuneId: 2, links: 1, recommended: 0, backup: 0, historical: 1 },
        { tuneId: 4, links: 1, recommended: 0, backup: 1, historical: 0 },
      ],
    })
    const unreferenced = findUnreferencedTunes(allTunes, usage)
    expect(unreferenced.map((t) => t.name)).toEqual(['Nothing'])
  })

  it('does not list a tune that is recommended for a psalm', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [{ tuneId: 1, links: 1, recommended: 1, backup: 0, historical: 0 }],
    })
    expect(findUnreferencedTunes(allTunes, usage).map((t) => t.id)).not.toContain(1)
  })

  it('does not list a tune that is only a backup link', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [{ tuneId: 4, links: 1, recommended: 0, backup: 1, historical: 0 }],
    })
    expect(findUnreferencedTunes(allTunes, usage).map((t) => t.id)).not.toContain(4)
  })

  it('does not list a tune with only a historical link', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [{ tuneId: 2, links: 1, recommended: 0, backup: 0, historical: 1 }],
    })
    expect(findUnreferencedTunes(allTunes, usage).map((t) => t.id)).not.toContain(2)
  })

  it('does not list a tune a service sang', () => {
    const usage = buildTuneUsage({
      serviceCounts: [{ tuneId: 5, count: 1 }],
      setCounts: [],
      linkCounts: [],
    })
    expect(findUnreferencedTunes(allTunes, usage).map((t) => t.id)).not.toContain(5)
  })

  it('carries the counts that say so', () => {
    const usage = buildTuneUsage({
      serviceCounts: [],
      setCounts: [],
      linkCounts: [],
    })
    const [tune] = findUnreferencedTunes(allTunes, usage)
    expect(tune.serviceCount).toBe(0)
    expect(tune.setCount).toBe(0)
    expect(tune.recommendedPsalmCount).toBe(0)
  })
})
