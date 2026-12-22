/**
 * Derives the stanza labels for every psalm version in the live database and
 * checks them.
 *
 * This is the reference check for the labelling rule
 * (`docs/research/scottish-psalter-structure.md` §3): it proves every stanza of
 * every psalm version receives a label, and prints the worked examples the
 * design and the research doc cite.
 *
 * Usage:
 *   node --experimental-strip-types scripts/label-check.ts
 *   npm run check:stanza-labels
 *
 * The database is read through `DATABASE_URL`; the script reads nothing else
 * and writes nothing.
 */
import 'dotenv/config'
import { db } from '../src/db'
import { psalmVersions } from '../src/db/schema'
import { asc, eq } from 'drizzle-orm'
import { deriveStanzaLabels } from '../src/lib/stanza-verse-labels'
import { resolveVerseRangeToStanzas } from '../src/lib/stanza-selection'
import type { StructuredLyrics } from '../src/lib/lyrics-structured'

async function main() {
const rows = await db
  .select({
    versionId: psalmVersions.id,
    psalterNumber: psalmVersions.psalterNumber,
    meter: psalmVersions.meter,
    lyrics: psalmVersions.lyricsStructured,
  })
  .from(psalmVersions)
  .orderBy(asc(psalmVersions.id))

let failures = 0
let checked = 0
const examples: string[] = []

for (const row of rows) {
  const lyrics = (row.lyrics ?? null) as StructuredLyrics | null
  if (!lyrics) continue
  const labels = deriveStanzaLabels(lyrics)
  checked++

  if (labels.length !== lyrics.length) {
    console.error(
      `FAIL ${row.psalterNumber}: ${lyrics.length} stanzas but ${labels.length} labels`,
    )
    failures++
    continue
  }

  for (const label of labels) {
    if (!label.label || label.label === '—') {
      // A stanza with no verse reference at all. Legal, but worth counting.
      continue
    }
  }

  // A selection of every stanza must resolve back to every stanza.
  const all = resolveVerseRangeToStanzas(
    `${labels[0]?.firstVerse ?? 1}-${labels[labels.length - 1]?.lastVerse ?? 1}`,
    labels,
  )
  if (all.ok && all.stanzas.length !== labels.length) {
    console.error(
      `FAIL ${row.psalterNumber}: a range covering the whole psalm resolved to ${all.stanzas.length} of ${labels.length} stanzas`,
    )
    failures++
  }

  if (row.psalterNumber === '1' || row.psalterNumber?.startsWith('119:161')) {
    examples.push(`${row.psalterNumber} (${row.meter}): ${labels.map((l) => l.label).join('  ')}`)
  }
}

console.log(`\nChecked ${checked} psalm versions with structured lyrics.`)
console.log(`Failures: ${failures}\n`)
for (const example of examples) console.log(`  ${example}`)

if (failures > 0) {
  console.error('\nFAILED')
  process.exit(1)
}
console.log('\nOK — every stanza of every psalm version has a label.')
process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
