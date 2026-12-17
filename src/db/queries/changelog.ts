import { eq } from "drizzle-orm"
import { db } from "@/db"
import { changelogPosts } from "@/db/schema"

/**
 * All changelog posts, newest first. There is no draft state in Phase 9 —
 * every row in changelog_posts is published, so createdAt is the publish date.
 */
export async function fetchPublishedPosts() {
  return db.query.changelogPosts.findMany({
    orderBy: (p, { desc }) => [desc(p.createdAt)],
  })
}

export type ChangelogPost = Awaited<ReturnType<typeof fetchPublishedPosts>>[number]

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
  values: { title: string; body: string; date?: Date | undefined },
) {
  const { date, ...rest } = values
  const [updated] = await db
    .update(changelogPosts)
    .set(date ? { ...rest, createdAt: date } : rest)
    .where(eq(changelogPosts.id, id))
    .returning()
  return updated ?? null
}
