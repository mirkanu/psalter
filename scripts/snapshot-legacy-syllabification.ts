#!/usr/bin/env npx tsx
/**
 * Take the permanent record of the syllabification the site uses today.
 *
 * The current splitter splits each word on its own, so the whole of its
 * output is a function of the word: the split of any line in the corpus can
 * be rebuilt from a table of "word -> split" and nothing else. That table is
 * what this script writes, and it is what makes the previous syllabification
 * permanent — it survives the code that produced it, and it survives the
 * library that produced it.
 *
 * The record is written to `data/syllabification/legacy-word-splits.json`.
 *
 * Usage:
 *   npx tsx scripts/snapshot-legacy-syllabification.ts
 */
import 'dotenv/config'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { isNotNull } from 'drizzle-orm'
import * as schema from '../src/db/schema'
import { syllabifyForAbc } from '../src/lib/lyrics'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_PATH = join(ROOT, 'data', 'syllabification', 'legacy-word-splits.json')

/** The name recorded against the snapshot, so the record says what produced it. */
const SPLITTER =
  'nlp-syllables 0.0.5 + PSALM_SYLLABLE_OVERRIDES (src/lib/syllables/project-words.ts)'

/**
 * The words of a line, split the way the current splitter splits them.
 *
 * `syllabifyForAbc` splits on whitespace and maps each word independently,
 * so a word's split is the same whether it is asked about on its own or in a
 * line. An elided word ("th'") yields no syllables and is recorded as an
 * empty string, which is what the splitter does with it.
 */
export function legacySplitOfWord(word: string): string {
  return syllabifyForAbc(word)
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL not set')
  const pgClient = postgres(process.env.DATABASE_URL!)
  const db = drizzle({ client: pgClient, schema })

  const rows = await db
    .select({
      id: schema.psalmVersions.id,
      meter: schema.psalmVersions.meter,
      lyrics: schema.psalmVersions.lyricsStructured,
    })
    .from(schema.psalmVersions)
    .where(isNotNull(schema.psalmVersions.lyricsStructured))

  const words = new Set<string>()
  let lineCount = 0
  for (const row of rows) {
    for (const stanza of row.lyrics ?? []) {
      for (const line of stanza.lines ?? []) {
        lineCount += 1
        for (const word of line.text.split(/\s+/)) {
          if (word) words.add(word)
        }
      }
    }
  }

  const record: Record<string, string> = {}
  for (const word of [...words].sort()) {
    record[word] = legacySplitOfWord(word)
  }

  const payload = {
    generated_at: new Date().toISOString(),
    splitter: SPLITTER,
    note:
      'The split of every distinct word in the psalm corpus, as the splitter named above produced it. ' +
      'A line\'s split is the per-word splits joined with a space, skipping words with no syllables. ' +
      'This file is the permanent record of the syllabification in use before the ported splitter; it is ' +
      'written by scripts/snapshot-legacy-syllabification.ts and read by src/lib/syllables/legacy-record.ts.',
    corpus: {
      psalm_versions: rows.length,
      lines: lineCount,
      distinct_words: words.size,
    },
    words: record,
  }

  mkdirSync(dirname(OUT_PATH), { recursive: true })
  writeFileSync(OUT_PATH, JSON.stringify(payload, null, 1) + '\n', 'utf8')

  // A spot-check: ten words, printed with the split beside them.
  const sample = [...words].sort().slice(0, 10)
  console.log(`Wrote ${OUT_PATH}`)
  console.log(`  ${rows.length} psalm versions, ${lineCount} lines, ${words.size} distinct words`)
  console.log('  sample:')
  for (const word of sample) {
    console.log(`    ${JSON.stringify(word)} -> ${JSON.stringify(record[word])}`)
  }

  await pgClient.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
