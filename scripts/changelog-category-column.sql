-- The category of a changelog post: 'major' (the description is always
-- shown in full) or 'minor' (the description is folded away).
--
-- The application adds this column on demand (src/lib/changelog-schema.ts),
-- because the deploy path does not push the schema. Run this by hand if
-- you would rather the column be there before the first request.

ALTER TABLE "changelog_posts" ADD COLUMN IF NOT EXISTS "category" text NOT NULL DEFAULT 'major';
