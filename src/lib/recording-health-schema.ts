/**
 * recording-health-schema — the one table the failsafe needs.
 *
 * The table is created on demand, so the failsafe works on a database that
 * has never had the schema pushed (the deploy path does not push it) and
 * the statement is idempotent — it runs once per server process.
 *
 * `scripts/recording-health-table.sql` holds the same statement for
 * operators who would rather create it themselves.
 */

import { sql } from 'drizzle-orm'

const CREATE_TABLE_SQL = sql`
CREATE TABLE IF NOT EXISTS "recording_health" (
  "url" text PRIMARY KEY NOT NULL,
  "tune" text,
  "status" text NOT NULL,
  "title" text,
  "last_checked_at" timestamp DEFAULT now() NOT NULL,
  "notified_at" timestamp
);
`

let ensured: Promise<void> | null = null

/**
 * Makes sure the table exists. Never throws — a failure here means the
 * check cannot be recorded, and the caller falls back to showing the
 * recording.
 *
 * A failure is logged, loudly: without the table the failsafe silently
 * does nothing, and the congregation would never hear about a recording
 * that died.
 */
export function ensureRecordingHealthTable(db: {
  execute: (query: unknown) => Promise<unknown>
}): Promise<void> {
  if (!ensured) {
    try {
      ensured = db.execute(CREATE_TABLE_SQL).then(
        () => undefined,
        (err: unknown) => {
          const message = err instanceof Error ? err.message : String(err)
          console.error(
            '[recording-health] the recording_health table could not be created:',
            message,
          )
        },
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[recording-health] the recording_health table could not be created:', message)
      ensured = Promise.resolve()
    }
  }
  return ensured
}
