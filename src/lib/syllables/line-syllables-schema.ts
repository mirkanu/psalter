/**
 * line-syllables-schema — the one table the sung-syllable store needs.
 *
 * The table is created on demand, so the store works on a database that has
 * never had the schema pushed (the deploy path does not push it), and the
 * statement is idempotent — it runs once per server process.
 */

import { sql, type SQLWrapper } from 'drizzle-orm'

const CREATE_TABLE_SQL = sql`
CREATE TABLE IF NOT EXISTS "psalm_line_syllables" (
  "id" serial PRIMARY KEY NOT NULL,
  "psalm_version_id" integer NOT NULL,
  "stanza_index" integer NOT NULL,
  "line_index" integer NOT NULL,
  "syllables" jsonb NOT NULL,
  "source" text DEFAULT 'llm' NOT NULL,
  "model" text,
  "note" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
`

const CREATE_INDEX_SQL = sql`
CREATE UNIQUE INDEX IF NOT EXISTS "psalm_line_syllables_line_key"
  ON "psalm_line_syllables" ("psalm_version_id", "stanza_index", "line_index");
`

let ensured: Promise<void> | null = null

/**
 * Makes sure the table exists. Never throws — a failure here means the
 * syllables cannot be read, and the caller falls back to the automatic
 * splitter.
 */
export function ensureLineSyllablesTable(db: {
  execute: (query: SQLWrapper) => Promise<unknown>
}): Promise<void> {
  if (!ensured) {
    try {
      ensured = db
        .execute(CREATE_TABLE_SQL)
        .then(() => db.execute(CREATE_INDEX_SQL))
        .then(
          () => undefined,
          (err: unknown) => {
            const message = err instanceof Error ? err.message : String(err)
            console.error(`[line-syllables] could not create the table: ${message}`)
          },
        )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error(`[line-syllables] could not create the table: ${message}`)
      ensured = Promise.resolve()
    }
  }
  return ensured
}
