// The reader's own plan: its settings, and the stanzas they have sung.
//
// The plan itself is never sent or stored — it is derived from the daily
// plan's readings on the server (`src/lib/custom-plan.ts`), so the browser
// and the server always agree about which stanzas a day holds. What travels
// over this endpoint is the reader's *choice* (which plan, and how many
// stanzas a day) and the ticks, which are recorded against a stanza so they
// survive a change of that choice.
//
// Both endpoints require a session. A reader's plan is their own: the ticks
// are read and written for the signed-in reader and nobody else.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getSessionOr401 } from '@/lib/precent-auth'
import { ensureCustomPlanTables } from '@/lib/custom-plan-schema'
import {
  fetchCustomPlan,
  fetchCustomPlanTicks,
  saveCustomPlan,
  setStanzaTicked,
} from '@/db/queries/custom-plan'

export const dynamic = 'force-dynamic'

/** The largest stanza count a reader may ask for in a day. */
const MAX_STANZAS_PER_DAY = 20

/** GET — the reader's plan settings and the stanzas they have ticked. */
export async function GET() {
  const { session, res } = await getSessionOr401()
  if (res) return res

  await ensureCustomPlanTables(db)

  const [plan, ticks] = await Promise.all([
    fetchCustomPlan(session.user.id),
    fetchCustomPlanTicks(session.user.id),
  ])

  return NextResponse.json({
    plan: plan ?? { mode: 'days', stanzasPerDay: null },
    ticks: Array.from(ticks),
  })
}

/**
 * POST — the reader's plan settings, and the ticks.
 *
 * The body may carry:
 *   - `mode` and `stanzasPerDay`: the reader's choice of plan.
 *   - `ticks`: an array of `{ versionId, stanzaIndex, ticked }` — the stanzas
 *     to tick or untick. A whole day is one entry per stanza.
 */
export async function POST(req: Request) {
  const { session, res } = await getSessionOr401()
  if (res) return res

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid JSON body' }, { status: 400 })
  }

  await ensureCustomPlanTables(db)

  const userId = session.user.id

  if (body.mode !== undefined) {
    if (body.mode !== 'days' && body.mode !== 'stanzas') {
      return NextResponse.json(
        { error: "mode must be 'days' or 'stanzas'" },
        { status: 400 },
      )
    }
    let stanzasPerDay: number | null = null
    if (body.mode === 'stanzas') {
      const raw = body.stanzasPerDay
      const value = typeof raw === 'number' ? raw : Number(raw)
      if (!Number.isInteger(value) || value < 1 || value > MAX_STANZAS_PER_DAY) {
        return NextResponse.json(
          { error: `stanzasPerDay must be a whole number between 1 and ${MAX_STANZAS_PER_DAY}` },
          { status: 400 },
        )
      }
      stanzasPerDay = value
    }
    await saveCustomPlan(userId, { mode: body.mode, stanzasPerDay })
  }

  if (body.ticks !== undefined) {
    if (!Array.isArray(body.ticks)) {
      return NextResponse.json({ error: 'ticks must be an array' }, { status: 400 })
    }
    for (const tick of body.ticks) {
      if (typeof tick !== 'object' || tick === null) {
        return NextResponse.json({ error: 'a tick must be an object' }, { status: 400 })
      }
      const { versionId, stanzaIndex, ticked } = tick as Record<string, unknown>
      if (
        typeof versionId !== 'number' ||
        !Number.isInteger(versionId) ||
        typeof stanzaIndex !== 'number' ||
        !Number.isInteger(stanzaIndex) ||
        stanzaIndex < 1 ||
        (ticked !== true && ticked !== false)
      ) {
        return NextResponse.json(
          { error: 'a tick needs a versionId, a stanzaIndex and a ticked flag' },
          { status: 400 },
        )
      }
      await setStanzaTicked(userId, versionId, stanzaIndex, ticked)
    }
  }

  const [plan, ticks] = await Promise.all([
    fetchCustomPlan(userId),
    fetchCustomPlanTicks(userId),
  ])

  return NextResponse.json({
    plan: plan ?? { mode: 'days', stanzasPerDay: null },
    ticks: Array.from(ticks),
  })
}
