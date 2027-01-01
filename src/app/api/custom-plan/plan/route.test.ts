import { describe, it, expect, vi, beforeEach } from 'vitest'

/**
 * The plan endpoint.
 *
 * The plan is the reader's own, so the endpoint answers 401 to a reader who is
 * not signed in, and the reader's plan to one who is. The plan itself is
 * assembled by `src/lib/custom-plan-view.ts`, which is mocked here: this
 * endpoint's own work is the gate and the answer.
 */

const { sessionState, buildMock } = vi.hoisted(() => ({
  sessionState: { session: null as { user: { id: string; role: string } } | null },
  buildMock: vi.fn(async (_userId: string) => ({
    plan: { mode: 'stanzas', stanzasPerDay: 4, built: true, singlePsalmPerDay: true },
    ticks: ['7:1'],
    days: [],
    daysPlanDays: 365,
    stanzasPlanDays: { 4: 511 },
    stanzasPlanDaysSingle: { 4: 568 },
  })),
}))

vi.mock('@/lib/precent-auth', () => ({
  getSessionOr401: async () =>
    sessionState.session
      ? { session: sessionState.session, res: null }
      : {
          session: null,
          res: new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
        },
}))

vi.mock('@/db', () => ({ db: { execute: async () => undefined } }))

vi.mock('@/lib/custom-plan-schema', () => ({
  ensureCustomPlanTables: async () => undefined,
}))

vi.mock('@/lib/custom-plan-view', () => ({ buildCustomPlanView: buildMock }))

import { GET } from './route'

beforeEach(() => {
  sessionState.session = null
  buildMock.mockClear()
})

describe('/api/custom-plan/plan', () => {
  it('answers 401 without a session', async () => {
    const res = await GET()
    expect(res.status).toBe(401)
    expect(buildMock).not.toHaveBeenCalled()
  })

  it('answers the reader’s plan', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    const res = await GET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.plan.mode).toBe('stanzas')
    expect(body.ticks).toEqual(['7:1'])
    expect(buildMock).toHaveBeenCalledWith('reader-1')
  })

  it('keeps one reader from seeing another reader’s plan', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await GET()
    sessionState.session = { user: { id: 'reader-2', role: 'precentor' } }
    await GET()
    expect(buildMock.mock.calls.map((c) => c[0])).toEqual(['reader-1', 'reader-2'])
  })
})
