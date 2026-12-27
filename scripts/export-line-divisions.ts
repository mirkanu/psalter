#!/usr/bin/env npx tsx
/**
 * Export the stored divisions of every line as a file, so that the record
 * survives a lost database and can be read without a model.
 *
 * The divisions were made by a model. The model is not part of the record;
 * the divisions are. This file is the record — the same argument as the
 * permanent backup of the previous syllabification
 * (`data/syllabification/legacy-word-splits.json`).
 *
 * Usage:
 *   npx tsx scripts/export-line-divisions.ts data/syllabification/model-line-divisions.json
 *
 * The words of a line are not in the file: they are in the corpus, and the
 * line is named by its psalm version, its stanza and its line.
 */
import 'dotenv/config'
import fs from 'node:fs'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { asc } from 'drizzle-orm'
import * as schema from '../src/db/schema'
import { psalmLineSyllables } from '../src/db/schema'

async function main() {
  const out = process.argv[2]
  if (!out) throw new Error('Pass the file to write.')
  const client = postgres(process.env.DATABASE_URL!, { max: 1 })
  const db = drizzle(client, { schema })
  const rows = await db
    .select()
    .from(psalmLineSyllables)
    .orderBy(
      asc(psalmLineSyllables.psalmVersionId),
      asc(psalmLineSyllables.stanzaIndex),
      asc(psalmLineSyllables.lineIndex),
    )
  const models = [...new Set(rows.map((row) => row.model).filter(Boolean))]
  const header = {
    generatedAt: new Date().toISOString(),
    models,
    note:
      "The division of every metrical line's words into their sung syllables. One entry per word, in the order the words are written; an empty entry is an elided word ('th''), which is printed and takes no note of its own. The letters of a word's syllables, joined, are the letters of the word. One line of JSON per record.",
  }
  // One record per line: the file stays readable, greppable and diffable.
  const body = rows
    .map((row) =>
      JSON.stringify({
        psalmVersionId: row.psalmVersionId,
        stanzaIndex: row.stanzaIndex,
        lineIndex: row.lineIndex,
        division: row.syllables,
      }),
    )
    .join('\n')
  fs.writeFileSync(out, `${JSON.stringify(header)}\n${body}\n`)
  console.log(`Wrote ${rows.length} divisions to ${out}.`)
  await client.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
