/**
 * Changelog edit endpoint (Phase 09 follow-up).
 *
 * Same admin gate as POST /api/changelog, but deliberately does NOT call
 * broadcastToSubscribers — re-emailing every subscriber on every typo fix would be wrong.
 * `ChangelogPostCard`'s session check controls whether the edit UI is rendered — it is a
 * UI affordance, not authorization. Never relax the server-side gate below.
 */
import { NextResponse } from 'next/server'
import { getAdminSessionOr401 } from '@/lib/admin-auth'
import { updateChangelogPost } from '@/db/queries/changelog'
import { MAX_TITLE, MAX_BODY } from '../route'
import { parseChangelogDate } from '@/lib/changelog-date'
import { parseChangelogCategory } from '@/lib/changelog-category'
import { ensureChangelogCategoryColumn } from '@/lib/changelog-schema'
import { db } from '@/db'
import { revalidatePath } from 'next/cache'

export const dynamic = 'force-dynamic'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { res: authRes } = await getAdminSessionOr401()
  if (authRes) return authRes

  const { id: rawId } = await params
  const id = Number(rawId)
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: 'invalid post id' }, { status: 400 })
  }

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

  // The date is optional: an edit that does not send one keeps the date the
  // post has. A date that is not a real day is refused, and nothing is
  // written.
  let postDate: Date | undefined
  if (typeof raw.date === 'string' && raw.date.trim()) {
    const parsed = parseChangelogDate(raw.date)
    if ('error' in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }
    postDate = parsed.date
  }

  // The mark: a value that is neither Major nor Minor is refused, and an
  // edit without one leaves the post's mark as it is.
  let category: 'major' | 'minor' | undefined
  if (typeof raw.category === 'string' && raw.category.trim()) {
    const parsed = parseChangelogCategory(raw.category)
    if (!parsed) {
      return NextResponse.json({ error: 'category must be major or minor' }, { status: 400 })
    }
    category = parsed
  }

  let updated
  try {
    // The column is added on demand: the deploy path does not push the schema.
    await ensureChangelogCategoryColumn(db as never)
    updated = await updateChangelogPost(id, { title, body, date: postDate, category })
  } catch (err) {
    console.error('[changelog] DB update failed:', err)
    return NextResponse.json({ error: 'internal error' }, { status: 500 })
  }

  if (!updated) return NextResponse.json({ error: 'post not found' }, { status: 404 })

  // The homepage is an indefinite-ISR route that shows the latest post, and
  // /changelog lists them all: an edited post — its title, its body, or now
  // its date — has to reach both. The publish route has revalidated them
  // since Issue #82 Phase 2; the edit route did not.
  revalidatePath('/changelog')
  revalidatePath('/')

  return NextResponse.json({ ok: true })
}
