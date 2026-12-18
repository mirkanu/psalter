import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextResponse } from 'next/server'

// The admin check has two outcomes: a session (and no response), or no
// session and the response to send back. Typing the mock as the union of
// the two lets each test give it the outcome it is exercising (issue #63).
type AdminAuthResult =
  | { session: { user: { id: string; role: string } }; res: null }
  | { session: null; res: NextResponse }

const { authMock, updateMock, revalidateMock } = vi.hoisted(() => {
  const authMock = vi.fn(async (): Promise<AdminAuthResult> => ({ session: { user: { id: 'u1', role: 'admin' } }, res: null }))
  // The update may find no matching row — that is the 404 path — so the
  // mock's return type says so (issue #63).
  const updateMock = vi.fn(async (_id: number, _v: unknown): Promise<{ id: number; title: string; body: string; createdAt: Date } | null> => ({ id: 1, title: 't', body: 'b', createdAt: new Date() }))
  // revalidatePath needs a request scope, which a unit test has no business
  // having; the calls are asserted instead of executed.
  const revalidateMock = vi.fn()
  return { authMock, updateMock, revalidateMock }
})
vi.mock('next/cache', () => ({ revalidatePath: revalidateMock }))
vi.mock('@/lib/admin-auth', () => ({ getAdminSessionOr401: authMock }))
vi.mock('@/db/queries/changelog', () => ({ updateChangelogPost: updateMock }))
// The category column is added on demand; the statement is asserted
// elsewhere, and a unit test has no business touching the database.
vi.mock('@/lib/changelog-schema', () => ({
  ensureChangelogCategoryColumn: async () => undefined,
}))
vi.mock('@/db', () => ({ db: { execute: async () => undefined } }))

import { PATCH } from './route'

function req(body: unknown) {
  return new Request('http://test/api/changelog/1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function params(id: string) {
  return { params: Promise.resolve({ id }) }
}

describe('PATCH /api/changelog/[id]', () => {
  beforeEach(() => {
    authMock.mockClear()
    updateMock.mockClear()
    revalidateMock.mockClear()
    authMock.mockImplementation(async () => ({ session: { user: { id: 'u1', role: 'admin' } }, res: null }))
    updateMock.mockImplementation(async () => ({ id: 1, title: 't', body: 'b', createdAt: new Date() }))
  })

  it('returns 401 and performs no update when unauthenticated', async () => {
    authMock.mockImplementationOnce(async () => ({
      session: null,
      res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    }))
    const res = await PATCH(req({ title: 't', body: 'b' }), params('1'))
    expect(res.status).toBe(401)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('returns 403 and performs no update for a non-admin session', async () => {
    authMock.mockImplementationOnce(async () => ({
      session: null,
      res: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    }))
    const res = await PATCH(req({ title: 't', body: 'b' }), params('1'))
    expect(res.status).toBe(403)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it("sets the post's date when one is given", async () => {
    const res = await PATCH(req({ title: 't', body: 'b', date: '2026-12-16' }), params('1'))
    expect(res.status).toBe(200)
    expect(updateMock).toHaveBeenCalledWith(1, {
      title: 't',
      body: 'b',
      date: new Date('2026-12-16T00:00:00.000Z'),
    })
  })

  it('leaves the date alone when none is given', async () => {
    const res = await PATCH(req({ title: 't', body: 'b' }), params('1'))
    expect(res.status).toBe(200)
    expect(updateMock).toHaveBeenCalledWith(1, { title: 't', body: 'b', date: undefined })
  })

  it('returns 400 with no update for a date that is not a day', async () => {
    const res = await PATCH(req({ title: 't', body: 'b', date: 'the 16th' }), params('1'))
    expect(res.status).toBe(400)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('revalidates the changelog and the homepage', async () => {
    await PATCH(req({ title: 't', body: 'b' }), params('1'))
    expect(revalidateMock).toHaveBeenCalledWith('/changelog')
    expect(revalidateMock).toHaveBeenCalledWith('/')
  })

  it("sets the post's mark when one is given", async () => {
    const res = await PATCH(req({ title: 't', body: 'b', category: 'minor' }), params('1'))
    expect(res.status).toBe(200)
    expect(updateMock).toHaveBeenCalledWith(1, {
      title: 't',
      body: 'b',
      date: undefined,
      category: 'minor',
    })
  })

  it('leaves the mark alone when none is given', async () => {
    const res = await PATCH(req({ title: 't', body: 'b' }), params('1'))
    expect(res.status).toBe(200)
    expect(updateMock).toHaveBeenCalledWith(1, {
      title: 't',
      body: 'b',
      date: undefined,
      category: undefined,
    })
  })

  it('returns 400 with no update for a mark that is neither Major nor Minor', async () => {
    const res = await PATCH(req({ title: 't', body: 'b', category: 'urgent' }), params('1'))
    expect(res.status).toBe(400)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('returns 400 for a non-integer id', async () => {
    const res = await PATCH(req({ title: 't', body: 'b' }), params('not-a-number'))
    expect(res.status).toBe(400)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('returns 400 for a zero/negative id', async () => {
    const res = await PATCH(req({ title: 't', body: 'b' }), params('0'))
    expect(res.status).toBe(400)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('returns 200 { ok: true } and calls updateChangelogPost with trimmed title/body for a valid admin request', async () => {
    const res = await PATCH(req({ title: '  New Title  ', body: '  New body  ' }), params('42'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(updateMock).toHaveBeenCalledTimes(1)
    expect(updateMock).toHaveBeenCalledWith(42, { title: 'New Title', body: 'New body' })
  })

  it('returns 400 with no update for a missing/blank title', async () => {
    const res = await PATCH(req({ title: '  ', body: 'Body' }), params('1'))
    expect(res.status).toBe(400)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('returns 400 with no update for a missing/blank body', async () => {
    const res = await PATCH(req({ title: 'Title', body: '   ' }), params('1'))
    expect(res.status).toBe(400)
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('returns 400 for a non-JSON body', async () => {
    const res = await PATCH(req('not json'), params('1'))
    expect(res.status).toBe(400)
  })

  it('returns 404 when updateChangelogPost finds no matching row', async () => {
    updateMock.mockImplementationOnce(async () => null)
    const res = await PATCH(req({ title: 'Title', body: 'Body' }), params('999'))
    expect(res.status).toBe(404)
  })

  it('returns 500 when updateChangelogPost throws', async () => {
    updateMock.mockImplementationOnce(async () => {
      throw new Error('db down')
    })
    const res = await PATCH(req({ title: 'Title', body: 'Body' }), params('1'))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'internal error' })
  })
})
