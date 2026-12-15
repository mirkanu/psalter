import { describe, it, expect } from 'vitest'
import { mergePsalmSearchResults, type PsalmSearchHit } from './search-utils'

interface Row {
  id: number
  versionId: number | null
  slug: string
  snippet: string | null
}

function row(id: number, versionId: number | null, slug: string): Row {
  return { id, versionId, slug, snippet: null }
}

function rows(...list: Row[]): { list: Row[]; byVersion: Map<number | null, Row> } {
  const byVersion = new Map<number | null, Row>()
  for (const r of list) byVersion.set(r.versionId, { ...r, snippet: null })
  return { list, byVersion }
}

describe('mergePsalmSearchResults', () => {
  it('keeps the local matches first, in their own order', () => {
    const local = [row(1, 10, '1'), row(2, 20, '2')]
    const { byVersion } = rows(row(1, 10, '1'), row(2, 20, '2'), row(3, 30, '3'))
    const hits: PsalmSearchHit[] = [{ id: 3, versionId: 30, snippet: '…deep in the text…' }]

    const merged = mergePsalmSearchResults(local, hits, byVersion)
    expect(merged.map((r) => r.slug)).toEqual(['1', '2', '3'])
    expect(merged[2].snippet).toBe('…deep in the text…')
  })

  it('keeps the local snippet for a row that matched locally', () => {
    const local: Row[] = [{ id: 1, versionId: 10, slug: '1', snippet: 'first line' }]
    const { byVersion } = rows(row(1, 10, '1'))
    const hits: PsalmSearchHit[] = [{ id: 1, versionId: 10, snippet: 'somewhere else' }]

    const merged = mergePsalmSearchResults(local, hits, byVersion)
    expect(merged).toHaveLength(1)
    expect(merged[0].snippet).toBe('first line')
  })

  it('matches by versification, not by psalm', () => {
    // Psalm 6 has two versifications; only the second one matched the text.
    const local: Row[] = []
    const { byVersion } = rows(row(6, 61, '6a'), row(6, 62, '6b'))
    const hits: PsalmSearchHit[] = [{ id: 6, versionId: 62, snippet: 'deep' }]

    const merged = mergePsalmSearchResults(local, hits, byVersion)
    expect(merged.map((r) => r.slug)).toEqual(['6b'])
  })

  it('ignores a hit whose versification is not in the listing', () => {
    const local: Row[] = []
    const { byVersion } = rows(row(1, 10, '1'))
    const hits: PsalmSearchHit[] = [{ id: 9, versionId: 99, snippet: 'deep' }]

    expect(mergePsalmSearchResults(local, hits, byVersion)).toHaveLength(0)
  })

  it('ignores a hit with no versification id', () => {
    const local: Row[] = []
    const { byVersion } = rows(row(1, 10, '1'))
    const hits: PsalmSearchHit[] = [{ id: 1, versionId: null, snippet: 'deep' }]

    expect(mergePsalmSearchResults(local, hits, byVersion)).toHaveLength(0)
  })

  it('returns the local rows untouched when there are no hits', () => {
    const local = [row(1, 10, '1')]
    const { byVersion } = rows(row(1, 10, '1'))
    expect(mergePsalmSearchResults(local, [], byVersion)).toBe(local)
  })
})
