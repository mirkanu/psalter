// The reader's plan, as data — issue #329.
//
// The daily plan's page shows the plan in its custom version tab, and that
// tab is part of a static page: the plan cannot be in the page's HTML. The
// tab fetches it from here when it is opened.
//
// The endpoint requires a session. A reader's plan is their own: the ticks
// are read for the signed-in reader and nobody else.
export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getSessionOr401 } from '@/lib/precent-auth'
import { ensureCustomPlanTables } from '@/lib/custom-plan-schema'
import { buildCustomPlanView } from '@/lib/custom-plan-view'

/** GET — the reader's plan: its settings, its days and their stanzas. */
export async function GET() {
  const { session, res } = await getSessionOr401()
  if (res) return res

  await ensureCustomPlanTables(db)

  const data = await buildCustomPlanView(session.user.id)

  return NextResponse.json(data)
}
