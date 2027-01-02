import { describe, it, expect, vi, beforeEach } from 'vitest'

const {
  markFavouriteMock,
  unmarkFavouriteMock,
  isFavouriteMock,
  saveNoteMock,
  fetchNoteMock,
  savePsalmTuneMock,
  fetchPsalmTuneMock,
  clearPsalmTuneMock,
  fetchReaderSettingsMock,
  saveReaderSettingsMock,
} = vi.hoisted(() => ({
  markFavouriteMock: vi.fn(async () => undefined),
  unmarkFavouriteMock: vi.fn(async () => undefined),
  isFavouriteMock: vi.fn(async () => false),
  saveNoteMock: vi.fn(async () => undefined),
  fetchNoteMock: vi.fn(async () => null),
  savePsalmTuneMock: vi.fn(async () => undefined),
  fetchPsalmTuneMock: vi.fn(async () => null),
  clearPsalmTuneMock: vi.fn(async () => undefined),
  fetchReaderSettingsMock: vi.fn(async () => ({
    preferOwnTune: false,
    seenTuneChangeHint: false,
    seenOpenModal: false,
  })),
  saveReaderSettingsMock: vi.fn(async () => ({
    preferOwnTune: false,
    seenTuneChangeHint: false,
    seenOpenModal: false,
  })),
}))

vi.mock('@/db', () => ({ db: { execute: vi.fn(async () => undefined) } }))
vi.mock('@/lib/reader-library-schema', () => ({
  ensureReaderLibraryTables: vi.fn(async () => undefined),
}))
vi.mock('@/db/queries/reader-library', () => ({
  markFavourite: markFavouriteMock,
  unmarkFavourite: unmarkFavouriteMock,
  isFavourite: isFavouriteMock,
  saveNote: saveNoteMock,
  fetchNote: fetchNoteMock,
  savePsalmTune: savePsalmTuneMock,
  fetchPsalmTune: fetchPsalmTuneMock,
  clearPsalmTune: clearPsalmTuneMock,
  fetchReaderSettings: fetchReaderSettingsMock,
  saveReaderSettings: saveReaderSettingsMock,
}))
vi.mock('@/lib/precent-auth', () => ({
  getSessionOr401: vi.fn(async () => ({
    session: { user: { id: 'reader-1', role: 'user' } },
    res: null,
  })),
}))

import { POST as favouritesPOST } from '@/app/api/reader/favourites/route'
import { POST as notesPOST } from '@/app/api/reader/notes/route'
import { POST as psalmTunePOST } from '@/app/api/reader/psalm-tune/route'
import { POST as preferencesPOST, GET as preferencesGET } from '@/app/api/reader/preferences/route'
import { resetRateLimit } from '@/lib/rate-limit'

function req(path: string, body: unknown, ip = '198.51.100.1') {
  return new Request(`http://test${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('POST /api/reader/favourites', () => {
  beforeEach(() => {
    resetRateLimit()
    markFavouriteMock.mockClear()
    unmarkFavouriteMock.mockClear()
  })

  it('Test 1: marks the psalm for the reader in the session', async () => {
    const res = await favouritesPOST(
      req('/api/reader/favourites', { kind: 'psalm', targetId: 42, favourited: true }) as never,
    )
    expect(res.status).toBe(200)
    expect(markFavouriteMock).toHaveBeenCalledWith('reader-1', 'psalm', 42)
  })

  it('Test 2: unmarks when favourited is false', async () => {
    await favouritesPOST(
      req('/api/reader/favourites', { kind: 'psalm', targetId: 42, favourited: false }) as never,
    )
    expect(unmarkFavouriteMock).toHaveBeenCalledWith('reader-1', 'psalm', 42)
    expect(markFavouriteMock).not.toHaveBeenCalled()
  })

  it('Test 3: marks a tune', async () => {
    await favouritesPOST(
      req('/api/reader/favourites', { kind: 'tune', targetId: 7 }) as never,
    )
    expect(markFavouriteMock).toHaveBeenCalledWith('reader-1', 'tune', 7)
  })

  it('Test 4: refuses a kind that is neither psalm nor tune', async () => {
    const res = await favouritesPOST(
      req('/api/reader/favourites', { kind: 'psalter', targetId: 1 }) as never,
    )
    expect(res.status).toBe(400)
    expect(markFavouriteMock).not.toHaveBeenCalled()
  })

  it('Test 5: refuses a target id that is not a whole number', async () => {
    const res = await favouritesPOST(
      req('/api/reader/favourites', { kind: 'psalm', targetId: 0 }) as never,
    )
    expect(res.status).toBe(400)
  })

  it('Test 6: the response is never cached', async () => {
    const res = await favouritesPOST(
      req('/api/reader/favourites', { kind: 'psalm', targetId: 42 }) as never,
    )
    expect(res.headers.get('Cache-Control')).toContain('no-store')
  })
})

describe('POST /api/reader/notes', () => {
  beforeEach(() => {
    resetRateLimit()
    saveNoteMock.mockClear()
    fetchNoteMock.mockClear()
  })

  it('Test 7: saves a note against the reader in the session', async () => {
    const res = await notesPOST(
      req('/api/reader/notes', { kind: 'psalm', targetId: 42, body: 'My note' }) as never,
    )
    expect(res.status).toBe(200)
    expect(saveNoteMock).toHaveBeenCalledWith('reader-1', 'psalm', 42, 'My note')
  })

  it('Test 8: an empty note removes the note', async () => {
    await notesPOST(
      req('/api/reader/notes', { kind: 'tune', targetId: 7, body: '' }) as never,
    )
    expect(saveNoteMock).toHaveBeenCalledWith('reader-1', 'tune', 7, '')
  })

  it('Test 9: refuses a note longer than the limit', async () => {
    const res = await notesPOST(
      req('/api/reader/notes', { kind: 'psalm', targetId: 1, body: 'x'.repeat(5001) }) as never,
    )
    expect(res.status).toBe(400)
    expect(saveNoteMock).not.toHaveBeenCalled()
  })
})

describe('POST /api/reader/psalm-tune', () => {
  beforeEach(() => {
    resetRateLimit()
    savePsalmTuneMock.mockClear()
    clearPsalmTuneMock.mockClear()
    fetchPsalmTuneMock.mockClear()
  })

  it('Test 10: keeps a tune for the psalm versification', async () => {
    const res = await psalmTunePOST(
      req('/api/reader/psalm-tune', { psalmVersionId: 42, tuneId: 7 }) as never,
    )
    expect(res.status).toBe(200)
    expect(savePsalmTuneMock).toHaveBeenCalledWith('reader-1', 42, 7)
  })

  it('Test 11: a null tune stops keeping one', async () => {
    await psalmTunePOST(
      req('/api/reader/psalm-tune', { psalmVersionId: 42, tuneId: null }) as never,
    )
    expect(clearPsalmTuneMock).toHaveBeenCalledWith('reader-1', 42)
    expect(savePsalmTuneMock).not.toHaveBeenCalled()
  })

  it('Test 12: refuses a psalm version id that is not a whole number', async () => {
    const res = await psalmTunePOST(
      req('/api/reader/psalm-tune', { psalmVersionId: 0, tuneId: 7 }) as never,
    )
    expect(res.status).toBe(400)
  })
})

describe('/api/reader/preferences', () => {
  beforeEach(() => {
    resetRateLimit()
    saveReaderSettingsMock.mockClear()
    fetchReaderSettingsMock.mockClear()
  })

  it('Test 13: saves the preference the reader chose', async () => {
    const res = await preferencesPOST(
      req('/api/reader/preferences', { preferOwnTune: true }) as never,
    )
    expect(res.status).toBe(200)
    expect(saveReaderSettingsMock).toHaveBeenCalledWith('reader-1', { preferOwnTune: true })
  })

  it('Test 14: refuses a value that is not true or false', async () => {
    const res = await preferencesPOST(
      req('/api/reader/preferences', { preferOwnTune: 'yes' }) as never,
    )
    expect(res.status).toBe(400)
  })

  it('Test 15: reads the preferences back', async () => {
    const res = await preferencesGET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.settings).toHaveProperty('preferOwnTune')
  })
})
