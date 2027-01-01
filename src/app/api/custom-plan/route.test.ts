import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { SQLWrapper } from 'drizzle-orm'

/**
 * The plan API.
 *
 * The contract:
 *   1. Without a session, the endpoint answers 401 and touches nothing.
 *   2. A tick is stored against a *stanza* — a psalm version id and a stanza
 *      index — not against a day's position in the plan, so it survives a
 *      change of the stanza count.
 *   3. A reader's ticks are their own: another reader sees none of them.
 *
 * The database is a small in-memory stand-in, so that the storage layer
 * itself is under test rather than mocked away. It understands only what the
 * queries module does: a select with a where, an insert with a conflict
 * clause, and a delete with a where.
 */

const { state, sessionState } = vi.hoisted(() => ({
  state: {
    plans: [] as { userId: string; mode: string; stanzasPerDay: number | null }[],
    ticks: [] as {
      userId: string
      psalmVersionId: number
      stanzaIndex: number
    }[],
  },
  sessionState: { session: null as { user: { id: string; role: string } } | null },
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

vi.mock('@/db', async () => {
  const schema = await import('@/db/schema')

  /**
   * The values a condition carries, in order. Drizzle's `eq` and `and` put
   * each compared value in a `Param` chunk, and the fake matches rows on
   * them — which is enough to tell one reader's rows from another's.
   */
  function paramsOf(condition: unknown): unknown[] {
    const values: unknown[] = []
    const walk = (chunk: unknown): void => {
      if (!chunk || typeof chunk !== 'object') return
      const c = chunk as { value?: unknown; queryChunks?: unknown[]; encoder?: unknown }
      // A bound value carries an encoder and a primitive value; a SQL chunk
      // carries an array of chunks instead.
      if (c.encoder !== undefined && !Array.isArray(c.value)) {
        values.push(c.value)
        return
      }
      for (const inner of c.queryChunks ?? []) walk(inner)
    }
    walk(condition)
    return values
  }

  const db = {
    execute: async (_query: SQLWrapper | string) => undefined,
    select: (_fields?: unknown) => ({
      from: (table: unknown) => ({
        where: (condition?: unknown) => {
          const values = paramsOf(condition)
          const rows = table === schema.customPlans ? state.plans : state.ticks
          const filtered = rows.filter((row) =>
            values.every((v, i) => {
              const keys = Object.keys(row)
              return row[keys[i] as keyof typeof row] === v
            }),
          )
          return {
            then: (resolve: (r: unknown[]) => unknown) => Promise.resolve(filtered).then(resolve),
            limit: async (n: number) => filtered.slice(0, n),
          }
        },
      }),
    }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => ({
        onConflictDoNothing: async () => {
          if (table === schema.customPlans) {
            state.plans.push(values as never)
          } else {
            const exists = state.ticks.some(
              (t) =>
                t.userId === values.userId &&
                t.psalmVersionId === values.psalmVersionId &&
                t.stanzaIndex === values.stanzaIndex,
            )
            if (!exists) state.ticks.push(values as never)
          }
        },
        onConflictDoUpdate: async ({ set }: { target: unknown; set: Record<string, unknown> }) => {
          const existing = state.plans.find(
            (p) => p.userId === (values as { userId: string }).userId,
          )
          if (existing) {
            Object.assign(existing, set)
          } else {
            state.plans.push({ ...values, ...set } as never)
          }
        },
      }),
    }),
    delete: (table: unknown) => ({
      where: async (condition?: unknown) => {
        const values = paramsOf(condition)
        if (table === schema.customPlanTicks) {
          if (values.length === 1) {
            // The reset: every tick of one reader, and nobody else's.
            const [userId] = values as [string]
            state.ticks = state.ticks.filter((t) => t.userId !== userId)
            return
          }
          const [userId, versionId, stanzaIndex] = values as [string, number, number]
          state.ticks = state.ticks.filter(
            (t) =>
              !(
                t.userId === userId &&
                t.psalmVersionId === versionId &&
                t.stanzaIndex === stanzaIndex
              ),
          )
        }
      },
    }),
  }
  return { db }
})

import { GET, POST } from './route'

function req(body: unknown) {
  return new Request('http://test/api/custom-plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  state.plans = []
  state.ticks = []
  sessionState.session = null
})

describe('/api/custom-plan', () => {
  it('answers 401 without a session', async () => {
    const res = await GET()
    expect(res.status).toBe(401)
  })

  it('does not write anything without a session', async () => {
    const res = await POST(req({ ticks: [{ versionId: 1, stanzaIndex: 1, ticked: true }] }))
    expect(res.status).toBe(401)
    expect(state.ticks).toHaveLength(0)
  })

  it('stores a tick against a stanza, not against a day', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    const res = await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 3, ticked: true }] }))
    expect(res.status).toBe(200)
    expect(state.ticks).toEqual([
      { userId: 'reader-1', psalmVersionId: 42, stanzaIndex: 3 },
    ])
  })

  it('unticks a stanza', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 3, ticked: true }] }))
    await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 3, ticked: false }] }))
    expect(state.ticks).toHaveLength(0)
  })

  it('keeps the ticks when the stanza count changes', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 3, ticked: true }] }))
    await POST(req({ mode: 'stanzas', stanzasPerDay: 4 }))
    await POST(req({ mode: 'stanzas', stanzasPerDay: 2 }))
    const res = await GET()
    const body = await res.json()
    expect(body.ticks).toEqual(['42:3'])
    expect(body.plan.mode).toBe('stanzas')
    expect(body.plan.stanzasPerDay).toBe(2)
  })

  it('a plan that is not built yet is not built', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    const res = await GET()
    const body = await res.json()
    expect(body.plan.built).toBe(false)
    expect(body.plan.singlePsalmPerDay).toBe(true)
  })

  it('records that the reader has confirmed the plan', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ mode: 'stanzas', stanzasPerDay: 4, built: true }))
    const res = await GET()
    const body = await res.json()
    expect(body.plan.built).toBe(true)
  })

  it('keeps the limit to a single psalm a day', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ mode: 'stanzas', stanzasPerDay: 4, singlePsalmPerDay: false }))
    const res = await GET()
    const body = await res.json()
    expect(body.plan.singlePsalmPerDay).toBe(false)
  })

  it('resets the progress, and keeps the plan', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ mode: 'stanzas', stanzasPerDay: 4, built: true }))
    await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 3, ticked: true }] }))
    await POST(req({ reset: true }))
    const res = await GET()
    const body = await res.json()
    expect(body.ticks).toEqual([])
    expect(body.plan.mode).toBe('stanzas')
    expect(body.plan.built).toBe(true)
  })

  it('accepts a plan of 365 days, which has no stanza count', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ mode: 'stanzas', stanzasPerDay: 4, built: true }))
    const res = await POST(req({ mode: 'days', stanzasPerDay: null }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.plan.mode).toBe('days')
    expect(body.plan.stanzasPerDay).toBeNull()
    expect(body.plan.built).toBe(true)
  })

  it('keeps one reader\'s reset from touching another reader\'s ticks', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 3, ticked: true }] }))
    sessionState.session = { user: { id: 'reader-2', role: 'precentor' } }
    await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 4, ticked: true }] }))
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ reset: true }))
    const res = await GET()
    const body = await res.json()
    expect(body.ticks).toEqual([])
    sessionState.session = { user: { id: 'reader-2', role: 'precentor' } }
    const other = await GET()
    expect((await other.json()).ticks).toEqual(['42:4'])
  })

  it('keeps one reader from seeing another reader’s ticks', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    await POST(req({ ticks: [{ versionId: 42, stanzaIndex: 3, ticked: true }] }))

    sessionState.session = { user: { id: 'reader-2', role: 'precentor' } }
    const res = await GET()
    const body = await res.json()
    expect(body.ticks).toEqual([])
  })

  it('refuses a stanza count below one', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    const res = await POST(req({ mode: 'stanzas', stanzasPerDay: 0 }))
    expect(res.status).toBe(400)
  })

  it('refuses an unknown mode', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    const res = await POST(req({ mode: 'weekly' }))
    expect(res.status).toBe(400)
  })

  it('refuses a tick without a stanza', async () => {
    sessionState.session = { user: { id: 'reader-1', role: 'precentor' } }
    const res = await POST(req({ ticks: [{ versionId: 42, ticked: true }] }))
    expect(res.status).toBe(400)
  })
})
