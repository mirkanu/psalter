import { eq, sql } from "drizzle-orm"
import { db } from "@/db"
import { changelogPosts } from "@/db/schema"
import { ensureChangelogCategoryColumn } from "@/lib/changelog-schema"

/** A changelog post, as the site reads it. */
export type ChangelogPost = {
  id: number
  title: string
  body: string
  createdAt: Date
  category: string
}

/**
 * All changelog posts, newest first. There is no draft state in Phase 9 —
 * every row in changelog_posts is published, so createdAt is the publish date.
 *
 * Two posts published on the same day share a createdAt — a post's date is a
 * calendar day, stored at midnight UTC — so the date alone does not say
 * which of them is the newer one. The id breaks the tie, and it breaks it
 * the same way every time: the post written last is the post listed first.
 * Without it the order of same-day posts is whatever the database happens to
 * return, which put a day's *earlier* post above its later one.
 *
 * The category column is added on demand, because the deploy path does not
 * push the schema. If it still cannot be read — the database user may have
 * no right to ALTER the table — the posts are read without it and every one
 * of them is treated as Major, which is the safe default: the description is
 * shown in full.
 */
export async function fetchPublishedPosts(): Promise<ChangelogPost[]> {
  await ensureChangelogCategoryColumn(db as never)
  try {
    const posts = await db.query.changelogPosts.findMany({
      orderBy: (p, { desc }) => [desc(p.createdAt), desc(p.id)],
    })
    return posts
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[changelog] the category column could not be read:', message)
    const rows = (await db.execute(
      sql`select id, title, body, created_at from changelog_posts order by created_at desc`,
    )) as unknown as Array<{
      id: number
      title: string
      body: string
      created_at: Date
    }>
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      createdAt: row.created_at,
      category: 'major',
    }))
  }
}

/**
 * Edits an existing post's title/body in place, and — when a date is given —
 * its date. The date is the post's publish date (`createdAt`), so a post
 * whose date is changed moves to where that date belongs in the
 * reverse-chronological list; an edit without a date keeps the post where it
 * is.
 *
 * Does not re-trigger the subscriber broadcast — editing a typo shouldn't
 * re-email everyone.
 */
export async function updateChangelogPost(
  id: number,
  values: {
    title: string
    body: string
    date?: Date | undefined
    category?: 'major' | 'minor' | undefined
  },
) {
  const { date, category, ...rest } = values
  const [updated] = await db
    .update(changelogPosts)
    .set({
      ...rest,
      ...(date ? { createdAt: date } : {}),
      ...(category ? { category } : {}),
    })
    .where(eq(changelogPosts.id, id))
    .returning()
  return updated ?? null
}
