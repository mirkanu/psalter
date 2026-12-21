/**
 * tune-fit-feedback-schema — the one table the tune-fit reports need.
 *
 * The table is created on demand, so a report can be made against a database
 * that has never had the schema pushed (the deploy path does not push it) and
 * the statement is idempotent — it runs once per server process.
 *
 * It follows `recording-health-schema.ts`, which does the same for
 * `recording_health`. The columns here are the ones `tune_fit_feedback`
 * carries in `src/db/schema.ts`; the two must be kept in step, because the
 * Drizzle table and this DDL are the same table written twice.
 */

import { sql, type SQLWrapper } from 'drizzle-orm'

const CREATE_TABLE_SQL = sql`
CREATE TABLE IF NOT EXISTS "tune_fit_feedback" (
  "id" serial PRIMARY KEY NOT NULL,
  "psalm_id" integer NOT NULL REFERENCES "psalms"("id"),
  "psalm_version_id" integer REFERENCES "psalm_versions"("id"),
  "tune_id" integer NOT NULL REFERENCES "tunes"("id"),
  "note" text,
  "source" text DEFAULT 'visitor' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
`

let ensured: Promise<void> | null = null

/**
 * Makes sure the table exists. Never throws — a failure here means the report
 * cannot be stored, and the caller answers with an error rather than losing
 * the request silently.
 *
 * A failure is logged, loudly: without the table the report control would
 * appear to work and quietly keep nothing.
 */
export function ensureTuneFitFeedbackTable(db: {
  execute: (query: string | SQLWrapper) => PromiseLike<unknown>
}): Promise<void> {
  if (!ensured) {
    try {
      ensured = Promise.resolve(db.execute(CREATE_TABLE_SQL)).then(
        () => undefined,
        (err: unknown) => {
          const message = err instanceof Error ? err.message : String(err)
          console.error(
            '[tune-fit-feedback] the tune_fit_feedback table could not be created:',
            message,
          )
        },
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[tune-fit-feedback] the tune_fit_feedback table could not be created:', message)
      ensured = Promise.resolve()
    }
  }
  return ensured
}
