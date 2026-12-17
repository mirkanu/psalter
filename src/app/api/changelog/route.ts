/**
 * Changelog publish endpoint (Phase 09, CHLG-02 / CHLG-05).
 *
 * This route is the ONLY real security boundary for publishing. `ChangelogComposer`'s
 * `authClient.useSession()` check controls whether the form is rendered — it is a UI
 * affordance, not authorization. Never relax the server-side gate below.
 *
 * No rate limiter: the route is admin-gated, unlike the public /api/feedback.
 */
import { NextResponse } from 'next/server'
import { db } from '@/db'
import { changelogPosts } from '@/db/schema'
import { getAdminSessionOr401 } from '@/lib/admin-auth'
import { broadcastToSubscribers } from '@/lib/changelog-broadcast'
import { parseChangelogDate } from '@/lib/changelog-date'
import {
  DEFAULT_CHANGELOG_CATEGORY,
  parseChangelogCategory,
} from '@/lib/changelog-category'
import { ensureChangelogCategoryColumn } from '@/lib/changelog-schema'
import { revalidatePath } from 'next/cache'

export const dynamic = 'force-dynamic'

export const MAX_TITLE = 200
export const MAX_BODY = 20_000

export async function POST(req: Request) {
  const { res: authRes } = await getAdminSessionOr401()
  if (authRes) return authRes

  let raw: Record<string, unknown>
  try {
    raw = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid JSON body' }, { status: 400 })
  }

  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  const body = typeof raw.body === 'string' ? raw.body.trim() : ''

  if (!title) return NextResponse.json({ error: 'title is required' }, { status: 400 })
  if (title.length > MAX_TITLE) return NextResponse.json({ error: 'title too long' }, { status: 400 })
  if (!body) return NextResponse.json({ error: 'body is required' }, { status: 400 })
  if (body.length > MAX_BODY) return NextResponse.json({ error: 'body too long' }, { status: 400 })

  // The post's date is optional: without one, the post is dated the day it
  // is written, which is what the column's default does. A date that is not
  // a real day is refused, and nothing is written.
  let postDate: Date | undefined
  if (typeof raw.date === 'string' && raw.date.trim()) {
    const parsed = parseChangelogDate(raw.date)
    if ('error' in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    postDate = parsed.date
  }

  // The post's mark: how much of it a visitor sees without asking. A post
  // written without one is Major — the description in full.
  let category = DEFAULT_CHANGELOG_CATEGORY
  if (typeof raw.category === 'string' && raw.category.trim()) {
    const parsed = parseChangelogCategory(raw.category)
    if (!parsed) {
      return NextResponse.json({ error: 'category must be major or minor' }, { status: 400 })
    }
    category = parsed
  }

  try {
    // The column is added on demand: the deploy path does not push the schema.
    await ensureChangelogCategoryColumn(db as never)
    await db.insert(changelogPosts).values({
      title,
      body,
      category,
      ...(postDate ? { createdAt: postDate } : {}),
    })
  } catch (err) {
    console.error('[changelog] DB insert failed:', err)
    return NextResponse.json({ error: 'internal error' }, { status: 500 })
  }

  // Detached on purpose: the post is already committed and visible. Tens of sequential
  // sends would otherwise keep the admin waiting seconds for a response, and a Resend
  // outage must never turn a successful publish into an error.
  void broadcastToSubscribers({ title, body }).catch((err) =>
    console.error('[changelog] broadcast threw:', err),
  )

  // Issue #82 Phase 2: T1 routes are indefinite ISR. Publishing a changelog post
  // must invalidate `/changelog` and the homepage so the new post surfaces without
  // a Vercel redeploy.
  revalidatePath('/changelog')
  revalidatePath('/')

  return NextResponse.json({ ok: true })
}
