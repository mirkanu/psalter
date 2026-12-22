// @vitest-environment jsdom
// The stanza-labels endpoint.
//
// The Stanza Selector is opened *before* a psalm, so at that moment the
// visitor has no psalm page and no lyrics in front of them. This endpoint
// supplies the one thing the selector needs: the psalm version's stanza
// labels, derived from the same `lyrics_structured` the psalm page uses.
//
// The contract:
//   1. It returns the labels of the requested psalm version.
//   2. An unknown psalm returns a not-found, not an empty list.
//   3. Without a version named, the recommended versification is used.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { selectMock, whereMock } = vi.hoisted(() => {
  // The drizzle chain is `db.select(...).from(...).where(...)`, and the
  // `where` result is awaited. A promise is enough.
  const whereMock = vi.fn<() => Promise<unknown[]>>(() => Promise.resolve([]))
  const selectMock = vi.fn(() => ({
    from: () => ({ where: () => whereMock() }),
  }))
  return { selectMock, whereMock }
})

vi.mock('@/db', () => ({
  db: { select: selectMock },
}))
vi.mock('drizzle-orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('drizzle-orm')>()
  return {
    ...actual,
    and: (...args: unknown[]) => ({ and: args }),
    eq: (...args: unknown[]) => ({ eq: args }),
  }
})

import { GET } from './route'

function request(psalmId: string, version?: string) {
  const url = version
    ? `http://test/api/psalms/${psalmId}/stanzas?version=${version}`
    : `http://test/api/psalms/${psalmId}/stanzas`
  return new Request(url)
}

// Verse 1 runs past the end of the first stanza, so it is lettered: the
// first stanza carries `v. 1a` and the second carries `v. 1b` together with
// verse 2.
const psalmOneLyrics = [
  { index: 0, lines: [{ text: 'a', bibleVerseRef: 1 }, { text: 'b' }] },
  { index: 1, lines: [{ text: 'c', bibleVerseRef: 1 }, { text: 'd', bibleVerseRef: 2 }] },
]

beforeEach(() => {
  vi.clearAllMocks()
  // The drizzle chain is rebuilt for each test: `select()` returns an object
  // with `from()`, which returns an object with `where()`, whose result is
  // awaited.
  selectMock.mockReturnValue({
    from: () => ({
      where: () => whereMock(),
    }),
  })
  whereMock.mockReturnValue(Promise.resolve([]))
})

describe('GET /api/psalms/[id]/stanzas', () => {
  it('returns the labels of the requested psalm', async () => {
    whereMock.mockReturnValue(
      Promise.resolve([
        { id: 149, psalterNumber: '1', lyrics: psalmOneLyrics },
      ]),
    )

    const res = await GET(request('1'), { params: Promise.resolve({ id: '1' }) })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.psalmId).toBe(1)
    expect(body.versionId).toBe(149)
    expect(body.stanzas.map((s: { label: string }) => s.label)).toEqual([
      'v. 1a',
      'vv. 1b-2',
    ])
  })

  it('returns a not-found for an unknown psalm', async () => {
    whereMock.mockReturnValue(Promise.resolve([]))
    const res = await GET(request('9999'), { params: Promise.resolve({ id: '9999' }) })
    expect(res.status).toBe(404)
  })

  it('returns a not-found for a malformed psalm id', async () => {
    const res = await GET(request('abc'), { params: Promise.resolve({ id: 'abc' }) })
    expect(res.status).toBe(404)
  })
})
