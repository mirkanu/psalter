/**
 * reader-accounts — the two tables a reader's own account needs.
 *
 * `reader_accounts` keeps the two names apart (the `user` table has one
 * `name` column, and the operator's email names the account by its first
 * name and its last name). `reader_verifications` keeps the tokens that
 * prove a reader owns the mailbox they signed up with.
 *
 * They are created on demand, so that an account can be made against a
 * database that has never had the schema pushed (the deploy path does not
 * push it) and the statements are idempotent — they run once per server
 * process.
 *
 * It follows `src/lib/custom-plan-schema.ts`, which does the same for
 * `custom_plans` and `custom_plan_ticks`, and
 * `src/lib/tune-fit-feedback-schema.ts`, which does it for
 * `tune_fit_feedback`. The columns here are the ones `reader_accounts` and
 * `reader_verifications` carry in `src/db/schema.ts`; the two must be kept
 * in step, because the Drizzle table and this DDL are the same table
 * written twice.
 */

import { sql, type SQLWrapper } from 'drizzle-orm'

const CREATE_ACCOUNTS_SQL = sql`
CREATE TABLE IF NOT EXISTS "reader_accounts" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "first_name" text NOT NULL,
  "last_name" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "verified_at" timestamp
);
`

const CREATE_VERIFICATIONS_SQL = sql`
CREATE TABLE IF NOT EXISTS "reader_verifications" (
  "token" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "expires_at" timestamp NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
`

let ensured: Promise<void> | null = null

/**
 * Makes sure the two tables exist. Never throws — a failure here means the
 * account cannot be kept, and the caller answers with an error rather than
 * losing the request silently.
 *
 * A failure is logged, loudly: without the tables the sign-up would appear
 * to work and quietly keep nothing.
 */
export function ensureReaderAccountTables(db: {
  execute: (query: string | SQLWrapper) => PromiseLike<unknown>
}): Promise<void> {
  if (!ensured) {
    try {
      ensured = Promise.resolve(
        db.execute(CREATE_ACCOUNTS_SQL).then(() => db.execute(CREATE_VERIFICATIONS_SQL)),
      ).then(
        () => undefined,
        (err: unknown) => {
          const message = err instanceof Error ? err.message : String(err)
          console.error(
            '[reader-accounts] the reader account tables could not be created:',
            message,
          )
        },
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[reader-accounts] the reader account tables could not be created:', message)
      ensured = Promise.resolve()
    }
  }
  return ensured
}
