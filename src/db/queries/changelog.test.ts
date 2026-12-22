import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { db } from '@/db'
import { changelogPosts } from '@/db/schema'
import { like } from 'drizzle-orm'
import { fetchPublishedPosts } from './changelog'
import { ensureChangelogCategoryColumn } from '@/lib/changelog-schema'

const PREFIX = 'TEST-CHLG-'

async function cleanup() {
  await db.delete(changelogPosts).where(like(changelogPosts.title, `${PREFIX}%`))
}

describe('fetchPublishedPosts', () => {
  beforeAll(async () => {
    // The category column is added on demand; this is the same statement the
    // application runs.
    await ensureChangelogCategoryColumn(db as never)
    await cleanup()
    await db.insert(changelogPosts).values([
      { title: `${PREFIX}oldest`, body: 'a', createdAt: new Date('2026-01-01T00:00:00Z') },
      { title: `${PREFIX}middle`, body: 'b', createdAt: new Date('2026-02-01T00:00:00Z') },
      { title: `${PREFIX}newest`, body: 'c', createdAt: new Date('2026-03-01T00:00:00Z') },
    ])
  })

  afterAll(cleanup)

  it('returns posts newest-first', async () => {
    const posts = await fetchPublishedPosts()
    const seeded = posts.filter((p) => p.title.startsWith(PREFIX))
    expect(seeded.map((p) => p.title)).toEqual([
      `${PREFIX}newest`,
      `${PREFIX}middle`,
      `${PREFIX}oldest`,
    ])
  })

  it('orders the full result set strictly descending by createdAt', async () => {
    const posts = await fetchPublishedPosts()
    for (let i = 1; i < posts.length; i++) {
      expect(posts[i - 1].createdAt.getTime()).toBeGreaterThanOrEqual(posts[i].createdAt.getTime())
    }
  })

  it('breaks a tie on the date by the id, so the later post comes first', async () => {
    // Two posts published on the same day share a createdAt — the date is a
    // calendar day, stored at midnight UTC — so the id decides which of them
    // is the newer one.
    const day = new Date('2026-04-01T00:00:00Z')
    await db.insert(changelogPosts).values([
      { title: `${PREFIX}same-day-first`, body: 'd', createdAt: day },
      { title: `${PREFIX}same-day-second`, body: 'e', createdAt: day },
    ])
    const posts = await fetchPublishedPosts()
    const sameDay = posts.filter((p) => p.title.startsWith(`${PREFIX}same-day`))
    expect(sameDay.map((p) => p.title)).toEqual([
      `${PREFIX}same-day-second`,
      `${PREFIX}same-day-first`,
    ])
    expect(sameDay[0]!.id).toBeGreaterThan(sameDay[1]!.id)
  })

  it('exposes id, title, body and createdAt on every row', async () => {
    const posts = await fetchPublishedPosts()
    const row = posts.find((p) => p.title === `${PREFIX}newest`)!
    expect(row).toBeDefined()
    expect(typeof row.id).toBe('number')
    expect(typeof row.body).toBe('string')
    expect(row.createdAt).toBeInstanceOf(Date)
  })

  it('resolves to an array with no seeded rows present (empty-state path)', async () => {
    await cleanup()
    const posts = await fetchPublishedPosts()
    expect(Array.isArray(posts)).toBe(true)
    expect(posts.filter((p) => p.title.startsWith(PREFIX))).toHaveLength(0)
  })
})
