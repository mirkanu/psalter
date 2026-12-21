import { describe, it, expect, vi, beforeEach } from 'vitest'

type NotifyInput = {
  psalmLabel: string
  tuneName: string
  note?: string | null
  source?: string | null
}

const { state, notifyMock, ensureMock } = vi.hoisted(() => ({
  state: {
    psalms: [] as { id: number }[],
    tunes: [] as { id: number; name: string }[],
    versions: [] as { id: number }[],
    inserted: [] as Record<string, unknown>[],
  },
  notifyMock: vi.fn(async (_input: NotifyInput) => ({ ok: true, id: 'msg-1' })),
  ensureMock: vi.fn(async () => undefined),
}))

vi.mock('@/db', async () => {
  const schema = await import('@/db/schema')
  const db = {
    select: (_fields?: unknown) => ({
      from: (table: unknown) => ({
        where: (_condition?: unknown) => ({
          limit: async (_count?: number) => {
            if (table === schema.psalms) return state.psalms
            if (table === schema.tunes) return state.tunes
            if (table === schema.psalmVersions) return state.versions
            return []
          },
        }),
      }),
    }),
    insert: (_table: unknown) => ({
      values: async (values: Record<string, unknown>) => {
        state.inserted.push(values)
      },
    }),
  }
  return { db }
})

vi.mock('@/lib/tune-fit-feedback-schema', () => ({
  ensureTuneFitFeedbackTable: ensureMock,
}))

vi.mock('@/lib/tune-fit-feedback-email', () => ({
  sendTuneFitFeedbackNotification: notifyMock,
}))

// Imports must come after vi.mock so the mocks are in place before module evaluation.
import { POST } from './route'
import { resetRateLimit } from '@/lib/rate-limit'

function req(body: unknown, ip = '203.0.113.1') {
  return new Request('http://test/api/tune-fit-feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('POST /api/tune-fit-feedback', () => {
  beforeEach(() => {
    resetRateLimit()
    state.psalms = [{ id: 10 }]
    state.tunes = [{ id: 100, name: 'Ostend' }]
    state.versions = [{ id: 55 }]
    state.inserted = []
    notifyMock.mockClear()
    ensureMock.mockClear()
  })

  it('records a valid report and answers 200', async () => {
    const res = await POST(req({ psalmId: 10, tuneId: 100 }, '203.0.113.10') as any)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(state.inserted).toHaveLength(1)
    expect(state.inserted[0]).toMatchObject({ psalmId: 10, tuneId: 100, source: 'visitor' })
  })

  it('records the psalm version and the note when they are given', async () => {
    await POST(
      req({ psalmId: 10, psalmVersionId: 55, tuneId: 100, note: 'It does not fit' }, '203.0.113.11') as any,
    )
    expect(state.inserted[0]).toMatchObject({
      psalmId: 10,
      psalmVersionId: 55,
      tuneId: 100,
      note: 'It does not fit',
    })
  })

  it('records a report made from the precenting set', async () => {
    await POST(
      req({ psalmId: 10, tuneId: 100, source: 'precentor' }, '203.0.113.12') as any,
    )
    expect(state.inserted[0]).toMatchObject({ source: 'precentor' })
  })

  it('refuses a report naming a psalm the site does not hold', async () => {
    state.psalms = []
    const res = await POST(req({ psalmId: 999, tuneId: 100 }, '203.0.113.13') as any)
    expect(res.status).toBe(400)
    expect(state.inserted).toHaveLength(0)
  })

  it('refuses a report naming a tune the site does not hold', async () => {
    state.tunes = []
    const res = await POST(req({ psalmId: 10, tuneId: 999 }, '203.0.113.14') as any)
    expect(res.status).toBe(400)
    expect(state.inserted).toHaveLength(0)
  })

  it('refuses a report naming a version that does not belong to the psalm', async () => {
    state.versions = []
    const res = await POST(
      req({ psalmId: 10, psalmVersionId: 55, tuneId: 100 }, '203.0.113.15') as any,
    )
    expect(res.status).toBe(400)
    expect(state.inserted).toHaveLength(0)
  })

  it('emails the operator about the report', async () => {
    await POST(
      req({ psalmId: 10, tuneId: 100, note: 'It does not fit' }, '203.0.113.16') as any,
    )
    expect(notifyMock).toHaveBeenCalledTimes(1)
    expect(notifyMock.mock.calls[0][0]).toMatchObject({
      psalmLabel: 'Psalm 10',
      tuneName: 'Ostend',
      note: 'It does not fit',
    })
  })

  it('refuses a body without a psalm or a tune', async () => {
    const noPsalm = await POST(req({ tuneId: 100 }, '203.0.113.17') as any)
    expect(noPsalm.status).toBe(400)
    const noTune = await POST(req({ psalmId: 10 }, '203.0.113.18') as any)
    expect(noTune.status).toBe(400)
    expect(state.inserted).toHaveLength(0)
  })

  it('refuses invalid JSON with 400', async () => {
    const res = await POST(req('not json', '203.0.113.19') as any)
    expect(res.status).toBe(400)
  })

  it('allows 5 sequential reports from one place, then throttles the 6th with 429', async () => {
    const ip = '203.0.113.20'
    for (let i = 0; i < 5; i++) {
      const res = await POST(req({ psalmId: 10, tuneId: 100 }, ip) as any)
      expect(res.status).toBe(200)
    }
    const sixth = await POST(req({ psalmId: 10, tuneId: 100 }, ip) as any)
    expect(sixth.status).toBe(429)
    expect(await sixth.json()).toMatchObject({ error: 'too many requests' })
    expect(state.inserted).toHaveLength(5)
  })

  it('does not email for a report that was refused', async () => {
    state.tunes = []
    await POST(req({ psalmId: 10, tuneId: 999 }, '203.0.113.21') as any)
    expect(notifyMock).not.toHaveBeenCalled()
  })
})
