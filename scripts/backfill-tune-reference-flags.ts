/**
 * Backfill the two derived reference flags on `tunes`.
 *
 * `in_prca_psalter` ("In PRCA Psalter") and `has_famous_hymn` ("Has famous
 * hymn") were Airtable checkboxes, imported by
 * `scripts/backfill-tune-prca-fields.ts`. They were never populated: every
 * tune kept the column default of `false`, so the two filters built on them
 * — "In PRCA Psalter" and "Famous Hymn" on /tunes — could only ever return
 * zero results (issue #153).
 *
 * Both flags are derivable from the columns beside them, which *were*
 * imported:
 *
 *   * "In PRCA Psalter" is true exactly when the tune has a "# in PRCA
 *     Psalter" number — 41 tunes.
 *   * "Has famous hymn" is true exactly when the tune has a "Famous Hymn"
 *     name — 13 tunes.
 *
 * Verified against the Airtable base on 2026-12-13: all 172 `Tunes` records
 * were fetched and each checkbox compared with the derived value. Zero
 * mismatches, for both flags.
 *
 * The script is idempotent — running it twice changes nothing — and safe to
 * run against any environment. It reads DATABASE_URL from the environment,
 * so on the production host it must be run with the production env file
 * loaded:
 *
 *   set -a; . /home/services/.env.production; set +a
 *   npx tsx scripts/backfill-tune-reference-flags.ts --dry-run
 *   npx tsx scripts/backfill-tune-reference-flags.ts
 *
 * (This project's `drizzle/migrations/` directory is gitignored, so a
 * migration file would not be a durable record of what was applied. A script
 * in `scripts/` is.)
 */
import 'dotenv/config'
import { db } from '../src/db'
import { tunes } from '../src/db/schema'
import { eq, sql } from 'drizzle-orm'

const DRY_RUN = process.argv.includes('--dry-run')

async function main() {
  const rows = await db
    .select({
      id: tunes.id,
      name: tunes.name,
      inPrcaPsalter: tunes.inPrcaPsalter,
      hasFamousHymn: tunes.hasFamousHymn,
      numInPrcaPsalter: tunes.numInPrcaPsalter,
      famousHymn: tunes.famousHymn,
    })
    .from(tunes)

  const changes: Array<{
    id: number
    name: string
    inPrcaPsalter: boolean
    hasFamousHymn: boolean
  }> = []

  for (const row of rows) {
    const inPrcaPsalter = row.numInPrcaPsalter != null
    const hasFamousHymn = !!row.famousHymn && row.famousHymn.trim() !== ''
    if (row.inPrcaPsalter !== inPrcaPsalter || row.hasFamousHymn !== hasFamousHymn) {
      changes.push({ id: row.id, name: row.name, inPrcaPsalter, hasFamousHymn })
    }
  }

  console.log(`tunes: ${rows.length}`)
  console.log(
    `already correct: in_prca_psalter ${rows.filter((r) => r.inPrcaPsalter).length}, ` +
      `has_famous_hymn ${rows.filter((r) => r.hasFamousHymn).length}`,
  )
  console.log(`to change: ${changes.length}`)
  for (const change of changes) {
    console.log(
      `  #${change.id} ${change.name} — in_prca_psalter=${change.inPrcaPsalter} ` +
        `has_famous_hymn=${change.hasFamousHymn}`,
    )
  }

  if (DRY_RUN) {
    console.log('\n--dry-run: nothing was written.')
    return
  }
  if (changes.length === 0) {
    console.log('\nnothing to do.')
    return
  }

  // Two statements, each idempotent on its own.
  const prca = await db.execute(sql`
    UPDATE "tunes"
    SET "in_prca_psalter" = ("num_in_prca_psalter" IS NOT NULL)
    WHERE "in_prca_psalter" IS DISTINCT FROM ("num_in_prca_psalter" IS NOT NULL)
  `)
  const hymn = await db.execute(sql`
    UPDATE "tunes"
    SET "has_famous_hymn" = ("famous_hymn" IS NOT NULL AND "famous_hymn" <> '')
    WHERE "has_famous_hymn" IS DISTINCT FROM ("famous_hymn" IS NOT NULL AND "famous_hymn" <> '')
  `)

  const after = await db
    .select({
      inPrcaPsalter: sql<number>`COUNT(*) FILTER (WHERE in_prca_psalter)::int`,
      hasFamousHymn: sql<number>`COUNT(*) FILTER (WHERE has_famous_hymn)::int`,
      total: sql<number>`COUNT(*)::int`,
    })
    .from(tunes)

  console.log('\nwritten.', after[0])
  console.log('rows touched:', prca, hymn)
  process.exit(0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
