/**
 * reader-library-schema — the four tables a reader's own library needs.
 *
 * They are created on demand, so that a reader can mark a psalm against a
 * database that has never had the schema pushed (the deploy path does not
 * push it) and the statements are idempotent — they run once per server
 * process.
 *
 * It follows `src/lib/custom-plan-schema.ts`, which does the same for
 * `custom_plans` and `custom_plan_ticks`. The columns here are the ones
 * the four tables carry in `src/db/schema.ts`; the two must be kept in
 * step, because the Drizzle table and this DDL are the same table written
 * twice.
 *
 * The table names and the paths of the endpoints that read them are chosen
 * so that no path under `/api/reader/` contains `/tunes/`, `/explore/`,
 * `/psalms/` or `/precent/` — the `cprc.co.uk` zone's cache rules match on
 * those substrings, and one of them caches for a year with the edge's TTL
 * overriding the origin's headers.
 */

import { sql, type SQLWrapper } from 'drizzle-orm'

const CREATE_FAVOURITES_SQL = sql`
CREATE TABLE IF NOT EXISTS "reader_favourites" (
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "kind" text NOT NULL,
  "target_id" integer NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "kind", "target_id")
);
`

const CREATE_NOTES_SQL = sql`
CREATE TABLE IF NOT EXISTS "reader_notes" (
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "kind" text NOT NULL,
  "target_id" integer NOT NULL,
  "body" text NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "kind", "target_id")
);
`

const CREATE_PSALM_TUNES_SQL = sql`
CREATE TABLE IF NOT EXISTS "reader_psalm_tunes" (
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "psalm_version_id" integer NOT NULL REFERENCES "psalm_versions"("id") ON DELETE CASCADE,
  "tune_id" integer NOT NULL REFERENCES "tunes"("id") ON DELETE CASCADE,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "psalm_version_id")
);
`

const CREATE_SETTINGS_SQL = sql`
CREATE TABLE IF NOT EXISTS "reader_settings" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "prefer_own_tune" boolean DEFAULT false NOT NULL,
  "seen_tune_change_hint" boolean DEFAULT false NOT NULL,
  "seen_open_modal" boolean DEFAULT false NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
`

let ensured: Promise<void> | null = null

/**
 * Makes sure the four tables exist. Never throws — a failure here means the
 * library cannot be kept, and the caller answers with an error rather than
 * losing the request silently.
 *
 * A failure is logged, loudly: without the tables the heart would appear to
 * work and quietly keep nothing.
 */
export function ensureReaderLibraryTables(db: {
  execute: (query: string | SQLWrapper) => PromiseLike<unknown>
}): Promise<void> {
  if (!ensured) {
    try {
      ensured = Promise.resolve(
        db.execute(CREATE_FAVOURITES_SQL)
          .then(() => db.execute(CREATE_NOTES_SQL))
          .then(() => db.execute(CREATE_PSALM_TUNES_SQL))
          .then(() => db.execute(CREATE_SETTINGS_SQL)),
      ).then(
        () => undefined,
        (err: unknown) => {
          const message = err instanceof Error ? err.message : String(err)
          console.error(
            '[reader-library] the reader library tables could not be created:',
            message,
          )
        },
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[reader-library] the reader library tables could not be created:', message)
      ensured = Promise.resolve()
    }
  }
  return ensured
}
