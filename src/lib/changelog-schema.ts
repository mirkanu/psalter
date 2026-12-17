/**
 * changelog-schema — the one column the changelog needs beyond the table
 * it already has.
 *
 * A post is marked Major or Minor, and the mark lives in a column. The
 * deploy path does not push the schema, so the column is added on demand
 * and the statement is idempotent — it runs once per server process.
 *
 * `scripts/changelog-category-column.sql` holds the same statement for
 * operators who would rather add the column themselves.
 */

import { sql } from 'drizzle-orm'

const ADD_CATEGORY_COLUMN_SQL = sql`
ALTER TABLE "changelog_posts" ADD COLUMN IF NOT EXISTS "category" text NOT NULL DEFAULT 'major';
`

let ensured: Promise<void> | null = null

/**
 * Makes sure the category column exists. Never throws — a failure here
 * means the column is missing, and the caller falls back to treating every
 * post as Major (the whole description shown), which is the safe default.
 *
 * A failure is logged, loudly: without the column, saving a post would
 * fail outright.
 */
export function ensureChangelogCategoryColumn(db: {
  execute: (query: unknown) => Promise<unknown>
}): Promise<void> {
  if (!ensured) {
    try {
      ensured = db.execute(ADD_CATEGORY_COLUMN_SQL).then(
        () => undefined,
        (err: unknown) => {
          const message = err instanceof Error ? err.message : String(err)
          console.error(
            '[changelog] the category column could not be added:',
            message,
          )
        },
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[changelog] the category column could not be added:', message)
      ensured = Promise.resolve()
    }
  }
  return ensured
}
