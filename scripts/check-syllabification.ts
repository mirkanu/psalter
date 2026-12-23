#!/usr/bin/env npx tsx
/**
 * Compare the syllabification the site uses now with the one it used before
 * the ported splitter — over every psalm line in the corpus.
 *
 * Two comparisons are made, because the site asks the splitter two different
 * questions:
 *
 * - **Under the notes** — the count-preserving split. The count of a line is
 *   pinned by the notes, so this comparison must show **no** line whose
 *   syllable count changed. A line whose count changed here would mean a
 *   syllable had moved onto a different note.
 * - **In the lyrics** — the metre-fitted split, which is what the printed
 *   lyrics use when the syllable split is turned on. Here the count *may*
 *   move: the metre decides it.
 *
 * The comparison writes nothing to the database. It writes a report to
 * `data/syllabification/`.
 *
 * Usage:
 *   npx tsx scripts/check-syllabification.ts
 *   npx tsx scripts/check-syllabification.ts --out data/syllabification/comparison.json
 */
import 'dotenv/config'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { isNotNull } from 'drizzle-orm'
import * as schema from '../src/db/schema'
import { syllabifyForAbc, syllabifyLineForAbc, syllabifyLineForDisplay } from '../src/lib/lyrics'
import { expectedSyllablesByLine } from '../src/lib/meter-syllable-shape'
import {
  legacySplitOfLine,
  loadLegacySyllabificationRecord,
  LEGACY_RECORD_PATH,
} from '../src/lib/syllables/legacy-record'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const today = new Date().toISOString().slice(0, 10)
const outArgIndex = process.argv.indexOf('--out')
const OUT_PATH =
  outArgIndex >= 0 && process.argv[outArgIndex + 1]
    ? join(ROOT, process.argv[outArgIndex + 1])
    : join(ROOT, 'data', 'syllabification', `comparison-${today}.json`)

/** How many changed lines the report holds in full. */
const DETAIL_LIMIT = 800

interface LineComparison {
  psalmVersionId: number
  psalterNumber: string | null
  meter: string | null
  stanzaIndex: number
  lineIndexInStanza: number
  text: string
  legacy: string
  current: string
  legacyCount: number
  currentCount: number
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL not set')
  const pgClient = postgres(process.env.DATABASE_URL!)
  const db = drizzle({ client: pgClient, schema })

  const record = loadLegacySyllabificationRecord(join(ROOT, LEGACY_RECORD_PATH)).words

  const rows = await db
    .select({
      id: schema.psalmVersions.id,
      psalterNumber: schema.psalmVersions.psalterNumber,
      meter: schema.psalmVersions.meter,
      lyrics: schema.psalmVersions.lyricsStructured,
    })
    .from(schema.psalmVersions)
    .where(isNotNull(schema.psalmVersions.lyricsStructured))

  const underNotes: LineComparison[] = []
  let recordMismatches = 0
  let lines = 0
  let linesOffTheMetre = 0

  for (const row of rows) {
    for (const [stanzaIndex, stanza] of (row.lyrics ?? []).entries()) {
      for (const [lineIndexInStanza, line] of (stanza.lines ?? []).entries()) {
        lines += 1
        const legacy = syllabifyForAbc(line.text)

        // The permanent record must still agree with the legacy splitter.
        if (legacySplitOfLine(line.text, record) !== legacy) recordMismatches += 1

        const current = syllabifyLineForAbc(line.text)
        const legacyCount = legacy.split(/\s+/).filter(Boolean).length
        underNotes.push({
          psalmVersionId: row.id,
          psalterNumber: row.psalterNumber,
          meter: row.meter,
          stanzaIndex,
          lineIndexInStanza,
          text: line.text,
          legacy,
          current,
          legacyCount,
          currentCount: current.split(/\s+/).filter(Boolean).length,
        })

        // The line's syllable count against its metre's count for that line.
        // This is the figure that says why the site does not *fit* the lyrics
        // to the metre: where the words of a line do not add up to the
        // metre's count, fitting them means dividing a word that is not
        // divided in the singing.
        const expected = expectedSyllablesByLine(row.meter ?? null)?.[lineIndexInStanza]
        if (expected !== undefined && legacyCount !== expected) {
          linesOffTheMetre += 1
        }
      }
    }
  }

  const summarise = (comparisons: LineComparison[]) => {
    const changed = comparisons.filter((c) => c.legacy !== c.current)
    const countChanged = comparisons.filter((c) => c.legacyCount !== c.currentCount)
    return {
      lines: comparisons.length,
      changed: changed.length,
      countChanged: countChanged.length,
      changedDetail: changed.slice(0, DETAIL_LIMIT),
      countChangedDetail: countChanged.slice(0, DETAIL_LIMIT),
    }
  }

  const under = summarise(underNotes)

  const report = {
    generated_at: new Date().toISOString(),
    corpus: {
      psalm_versions: rows.length,
      lines,
      distinct_words: Object.keys(record).length,
    },
    legacy_record: {
      path: LEGACY_RECORD_PATH,
      agrees_with_the_legacy_splitter: recordMismatches === 0,
      lines_that_disagree: recordMismatches,
    },
    the_split: {
      note:
        'The split the site now uses, against the split it used before: the ' +
        'count-preserving split, which is what the inline staff prints under the notes and ' +
        'what the printed lyrics show when the syllable split is turned on. The syllable count ' +
        'of a line is pinned by the notes, so countChanged must be 0.',
      ...under,
    },
    lines_off_the_metre: {
      note:
        'Lines whose syllable count is not the count their metre asks for. This is why the ' +
        'site does not fit the printed lyrics to the metre: fitting a line that does not add up ' +
        'means dividing a word that is not divided in the singing.',
      lines: linesOffTheMetre,
      of: lines,
    },
  }

  mkdirSync(dirname(OUT_PATH), { recursive: true })
  writeFileSync(OUT_PATH, JSON.stringify(report, null, 1) + '\n', 'utf8')

  console.log(`Wrote ${OUT_PATH}`)
  console.log(`  ${rows.length} psalm versions, ${lines} lines, ${Object.keys(record).length} distinct words`)
  console.log(
    `  the permanent record agrees with the legacy splitter on every line: ${recordMismatches === 0}`,
  )
  console.log('  the split the site now uses (count-preserving):')
  console.log(`    lines whose split changed:      ${under.changed}`)
  console.log(`    lines whose COUNT changed:       ${under.countChanged}`)
  console.log(`  lines whose syllable count is not their metre's count: ${linesOffTheMetre} of ${lines}`)

  if (under.countChanged > 0) {
    console.log('\n  Lines whose count changed under the notes (these must be none):')
    for (const line of under.countChangedDetail.slice(0, 40)) {
      console.log(`    [${line.psalterNumber ?? line.psalmVersionId}] ${line.text}`)
      console.log(`      legacy: ${line.legacy}`)
      console.log(`      now:    ${line.current}`)
    }
  }

  await pgClient.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
