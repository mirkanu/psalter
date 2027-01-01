/**
 * custom-plan-schema — the two tables the reader's own plan needs.
 *
 * They are created on demand, so that a plan can be built against a database
 * that has never had the schema pushed (the deploy path does not push it) and
 * the statements are idempotent — they run once per server process.
 *
 * It follows `src/lib/tune-fit-feedback-schema.ts`, which does the same for
 * `tune_fit_feedback`, and `src/lib/recording-health-schema.ts`, which does
 * it for `recording_health`. The columns here are the ones `custom_plans` and
 * `custom_plan_ticks` carry in `src/db/schema.ts`; the two must be kept in
 * step, because the Drizzle table and this DDL are the same table written
 * twice.
 */

import { sql, type SQLWrapper } from 'drizzle-orm'

const CREATE_TABLES_SQL = sql`
CREATE TABLE IF NOT EXISTS "custom_plans" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "mode" text DEFAULT 'days' NOT NULL,
  "stanzas_per_day" integer,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
`

const CREATE_TICKS_SQL = sql`
CREATE TABLE IF NOT EXISTS "custom_plan_ticks" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "psalm_version_id" integer NOT NULL REFERENCES "psalm_versions"("id") ON DELETE CASCADE,
  "stanza_index" integer NOT NULL,
  "ticked_at" timestamp DEFAULT now() NOT NULL
);
`

const CREATE_TICKS_INDEX_SQL = sql`
CREATE UNIQUE INDEX IF NOT EXISTS "custom_plan_ticks_stanza_key"
  ON "custom_plan_ticks" ("user_id", "psalm_version_id", "stanza_index");
`

/**
 * The columns `custom_plans` gained after it was first written.
 *
 * The tables are created on demand, so `CREATE TABLE IF NOT EXISTS` is not
 * enough: a database that already has the table would never get the new
 * columns. These statements add them, and are no-ops when the columns are
 * already there.
 */
const ALTER_PLANS_SQL = sql`
ALTER TABLE "custom_plans" ADD COLUMN IF NOT EXISTS "built_at" timestamp;
ALTER TABLE "custom_plans" ADD COLUMN IF NOT EXISTS "single_psalm_per_day" boolean DEFAULT true NOT NULL;
`

let ensured: Promise<void> | null = null

/**
 * Makes sure the two tables exist. Never throws — a failure here means the
 * plan cannot be kept, and the caller answers with an error rather than
 * losing the request silently.
 *
 * A failure is logged, loudly: without the tables the tick-off would appear
 * to work and quietly keep nothing.
 */
export function ensureCustomPlanTables(db: {
  execute: (query: string | SQLWrapper) => PromiseLike<unknown>
}): Promise<void> {
  if (!ensured) {
    try {
      ensured = Promise.resolve(
        db.execute(CREATE_TABLES_SQL)
          .then(() => db.execute(ALTER_PLANS_SQL))
          .then(() => db.execute(CREATE_TICKS_SQL))
          .then(() => db.execute(CREATE_TICKS_INDEX_SQL)),
      ).then(
        () => undefined,
        (err: unknown) => {
          const message = err instanceof Error ? err.message : String(err)
          console.error(
            '[custom-plan] the custom plan tables could not be created:',
            message,
          )
        },
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[custom-plan] the custom plan tables could not be created:', message)
      ensured = Promise.resolve()
    }
  }
  return ensured
}
