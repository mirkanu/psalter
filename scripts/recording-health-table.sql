-- recording_health — the site's record of what it knows about each tune's
-- recording.
--
-- Created by hand rather than by `db:push` so the same statement can be run
-- on the production database (the deploy path does not push the schema).
-- Idempotent: safe to run more than once.
--
--   url            the recording's canonical address (no share token)
--   tune           the tune's name, so the alert can name it
--   status         'ok' (it plays) or 'dead' (it does not)
--   title          the title it resolved to, for the alert
--   last_checked_at when it was last checked
--   notified_at    when the congregation was told — this is what makes the
--                  alert happen ONCE
CREATE TABLE IF NOT EXISTS "recording_health" (
  "url" text PRIMARY KEY NOT NULL,
  "tune" text,
  "status" text NOT NULL,
  "title" text,
  "last_checked_at" timestamp DEFAULT now() NOT NULL,
  "notified_at" timestamp
);
