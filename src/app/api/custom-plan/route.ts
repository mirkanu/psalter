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
  clearCustomPlanTicks,
  type CustomPlanSettings,
} from '@/db/queries/custom-plan'

export const dynamic = 'force-dynamic'

/** The largest stanza count a reader may ask for in a day. */
const MAX_STANZAS_PER_DAY = 20

/** The stanza count a custom split starts from. */
const DEFAULT_STANZAS_PER_DAY = 4

/** The plan a reader has before they have chosen one. */
const DEFAULT_PLAN: CustomPlanSettings = {
  mode: 'days',
  stanzasPerDay: null,
  built: false,
  singlePsalmPerDay: true,
}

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
    plan: plan ?? DEFAULT_PLAN,
    ticks: Array.from(ticks),
  })
}

/**
 * POST — the reader's plan settings, and the ticks.
 *
 * The body may carry:
 *   - `mode` and `stanzasPerDay`: the reader's choice of plan.
 *   - `singlePsalmPerDay`: whether a custom split is limited to one psalm a
 *     day.
 *   - `built`: that the reader has confirmed the plan.
 *   - `reset`: that every tick is to be cleared.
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

  // The plan is written whole: the reader's current settings, with the
  // change merged into them.
  let plan = (await fetchCustomPlan(userId)) ?? DEFAULT_PLAN

  if (body.mode !== undefined) {
    if (body.mode !== 'days' && body.mode !== 'stanzas') {
      return NextResponse.json(
        { error: "mode must be 'days' or 'stanzas'" },
        { status: 400 },
      )
    }
    plan = { ...plan, mode: body.mode }
  }

  if (body.stanzasPerDay !== undefined && body.stanzasPerDay !== null) {
    const raw = body.stanzasPerDay
    const value = typeof raw === 'number' ? raw : Number(raw)
    if (!Number.isInteger(value) || value < 1 || value > MAX_STANZAS_PER_DAY) {
      return NextResponse.json(
        { error: `stanzasPerDay must be a whole number between 1 and ${MAX_STANZAS_PER_DAY}` },
        { status: 400 },
      )
    }
    plan = { ...plan, stanzasPerDay: value }
  }

  if (body.singlePsalmPerDay !== undefined) {
    if (typeof body.singlePsalmPerDay !== 'boolean') {
      return NextResponse.json(
        { error: 'singlePsalmPerDay must be true or false' },
        { status: 400 },
      )
    }
    plan = { ...plan, singlePsalmPerDay: body.singlePsalmPerDay }
  }

  if (body.built !== undefined) {
    if (typeof body.built !== 'boolean') {
      return NextResponse.json({ error: 'built must be true or false' }, { status: 400 })
    }
    plan = { ...plan, built: body.built }
  }

  if (plan.mode === 'days') {
    plan = { ...plan, stanzasPerDay: null }
  } else if (plan.stanzasPerDay === null) {
    // A custom split always has a count. A request that names the mode
    // without one gets the default rather than a plan that cannot be cut.
    plan = { ...plan, stanzasPerDay: DEFAULT_STANZAS_PER_DAY }
  }

  const changesPlan =
    body.mode !== undefined ||
    body.stanzasPerDay !== undefined ||
    body.singlePsalmPerDay !== undefined ||
    body.built !== undefined

  if (changesPlan) {
    await saveCustomPlan(userId, plan)
  }

  if (body.reset !== undefined) {
    if (body.reset !== true) {
      return NextResponse.json({ error: 'reset must be true' }, { status: 400 })
    }
    await clearCustomPlanTicks(userId)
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

  const [saved, ticks] = await Promise.all([
    fetchCustomPlan(userId),
    fetchCustomPlanTicks(userId),
  ])

  return NextResponse.json({
    plan: saved ?? DEFAULT_PLAN,
    ticks: Array.from(ticks),
  })
}
