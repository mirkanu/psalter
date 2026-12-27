#!/usr/bin/env npx tsx
/**
 * The corpus-wide report of the model's divisions.
 *
 * It answers four questions:
 *
 *   1. How many lines of the corpus have a division, and how many come to
 *      the number of syllables their metre asks for?
 *   2. Which lines do not, and which psalms do they cluster in? (A line that
 *      is two or more syllables out is a line the corpus files under a metre
 *      it does not make; no division can fix that.)
 *   3. Which words did the model divide more than one way? (A word that is
 *      divided differently in two lines is usually right in one of them and
 *      wrong in the other.)
 *   4. Which lines were refused, and why?
 *
 * Usage:
 *   npx tsx scripts/syllabification-report.ts <divisions.json> [--out report.md]
 *
 * The script writes nothing to the database.
 */
import 'dotenv/config'
import fs from 'node:fs'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../src/db/schema'
import { psalmVersions } from '../src/db/schema'
import type { StructuredLyrics } from '../src/lib/lyrics-structured'
import { expectedSyllablesByLine } from '../src/lib/meter-syllable-shape'
import { syllabifyForAbc } from '../src/lib/syllables/legacy'
import { countPreservingSplit } from '../src/lib/syllables/switch'

/** A line's syllable count, from its hyphenated pieces. */
function countPieces(line: string): number {
  return line
    .split(/\s+/)
    .filter(Boolean)
    .reduce((sum, word) => sum + word.split('-').filter(Boolean).length, 0)
}

interface DivisionEntry {
  psalmVersionId: number
  psalmNumber: string | null
  stanzaIndex: number
  lineIndex: number
  text: string
  expected: number | null
  count: number
  division: string[][]
}

async function main() {
  const [file] = process.argv.slice(2)
  if (!file) throw new Error('Pass a divisions file.')
  const outIndex = process.argv.indexOf('--out')
  const outFile = outIndex >= 0 ? process.argv[outIndex + 1] : null

  const entries: DivisionEntry[] = JSON.parse(
    fs.readFileSync(file, 'utf8'),
  ).lines ?? []

  const client = postgres(process.env.DATABASE_URL!, { max: 1 })
  const db = drizzle(client, { schema })
  const versions = await db.select().from(psalmVersions)

  const lines: {
    version: (typeof psalmVersions.$inferSelect)
    stanzaIndex: number
    lineIndex: number
    text: string
    expected: number | null
    division: DivisionEntry | null
  }[] = []

  for (const version of versions) {
    const structured = (version.lyricsStructured as StructuredLyrics | null) ?? null
    if (!structured) continue
    const shape = expectedSyllablesByLine(version.meter)
    structured.forEach((stanza, stanzaIndex) => {
      const stanzaShape = shape && shape.length === stanza.lines.length ? shape : null
      stanza.lines.forEach((line, lineIndex) => {
        lines.push({
          version,
          stanzaIndex,
          lineIndex,
          text: line.text,
          expected: stanzaShape ? stanzaShape[lineIndex] ?? null : null,
          division:
            entries.find(
              (e) =>
                e.psalmVersionId === version.id &&
                e.stanzaIndex === stanzaIndex &&
                e.lineIndex === lineIndex,
            ) ?? null,
        })
      })
    })
  }

  const withDivision = lines.filter((l) => l.division)
  const without = lines.filter((l) => !l.division)
  const known = withDivision.filter((l) => l.expected !== null)
  const fitting = known.filter((l) => l.division?.count === l.expected)

  const report: string[] = []
  const say = (line: string) => {
    report.push(line)
    console.log(line)
  }

  say('# The sung syllables of the corpus')
  say('')
  say(`Generated ${new Date().toISOString().slice(0, 10)} from \`${file}\`.`)
  say('')
  say('## The count')
  say('')
  say(`- ${lines.length} metrical lines in ${versions.length} psalm versions.`)
  say(`- ${withDivision.length} have a division; ${without.length} do not.`)
  say(
    `- Of the ${known.length} lines whose metre is known, ${fitting.length} come to the number of syllables the metre asks for.`,
  )
  say('')

  // What the automatic splitters do with the same lines, for comparison.
  const automatic = { v1: 0, v2: 0, known: 0 }
  for (const version of versions) {
    const structured = (version.lyricsStructured as StructuredLyrics | null) ?? null
    if (!structured) continue
    const shape = expectedSyllablesByLine(version.meter)
    for (const stanza of structured) {
      const stanzaShape = shape && shape.length === stanza.lines.length ? shape : null
      if (!stanzaShape) continue
      stanza.lines.forEach((line, lineIndex) => {
        const expected = stanzaShape[lineIndex]
        if (expected === undefined) return
        automatic.known += 1
        if (countPieces(syllabifyForAbc(syllabifyForAbc(line.text))) === expected) automatic.v1 += 1
        if (countPieces(countPreservingSplit(line.text)) === expected) automatic.v2 += 1
      })
    }
  }
  say('For comparison, the automatic splitters over the same lines:')
  say('')
  say('| division | lines that come to the metre\'s count |')
  say('|---|---|')
  say(
    `| v1 — the legacy splitter | ${automatic.v1} of ${automatic.known} (${((automatic.v1 / automatic.known) * 100).toFixed(1)}%) |`,
  )
  say(
    `| v2 — the ported splitter | ${automatic.v2} of ${automatic.known} (${((automatic.v2 / automatic.known) * 100).toFixed(1)}%) |`,
  )
  say(
    `| this division | ${fitting.length} of ${known.length} (${((fitting.length / known.length) * 100).toFixed(1)}%) |`,
  )
  say('')

  // The lines that do not come to the count, and how far out they are.
  const off = known
    .filter((l) => l.division?.count !== l.expected)
    .map((l) => ({
      ...l,
      off: (l.division?.count ?? 0) - (l.expected ?? 0),
    }))
  const byDistance = new Map<number, number>()
  for (const line of off) {
    byDistance.set(Math.abs(line.off), (byDistance.get(Math.abs(line.off)) ?? 0) + 1)
  }
  say('## The lines that do not come to the count')
  say('')
  say('| syllables out | lines |')
  say('|---|---|')
  for (const [distance, count] of [...byDistance.entries()].sort((a, b) => a[0] - b[0])) {
    say(`| ${distance} | ${count} |`)
  }
  say('')
  say(
    'A line that is one syllable out is a line the model divided one way and could have divided another — the hand-setting shows the singers do that. A line that is two or more out is a line the corpus files under a metre its words do not make; no division can bring it to the count.',
  )
  say('')

  // The lines that do not come to the count, by psalm.
  const byPsalm = new Map<string, number>()
  for (const line of off) {
    const key = line.version.psalterNumber ?? `version ${line.version.id}`
    byPsalm.set(key, (byPsalm.get(key) ?? 0) + 1)
  }
  const worst = [...byPsalm.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)
  say('## The psalms with the most lines that miss')
  say('')
  say('| psalm | lines that miss |')
  say('|---|---|')
  for (const [psalm, count] of worst) say(`| ${psalm} | ${count} |`)
  say('')

  // The words divided more than one way.
  const byWord = new Map<string, Map<string, number>>()
  for (const line of withDivision) {
    const words = line.text.split(/\s+/).filter(Boolean)
    line.division!.division.forEach((syllables, index) => {
      const word = (words[index] ?? '').toLowerCase().replace(/[^a-z']/g, '')
      if (!word) return
      const written = syllables
        .join('-')
        .toLowerCase()
        .replace(/[^a-z-]/g, '')
      const seen = byWord.get(word) ?? new Map<string, number>()
      seen.set(written, (seen.get(written) ?? 0) + 1)
      byWord.set(word, seen)
    })
  }
  const inconsistent = [...byWord.entries()]
    .filter(([, seen]) => seen.size > 1)
    .sort((a, b) => b[1].size - a[1].size)
  say('## The words divided more than one way')
  say('')
  say(
    `${inconsistent.length} of ${byWord.size} words were divided more than one way across the corpus. Most of that is the metre: a word is sung with fewer syllables in a line that must have fewer.`,
  )
  say('')
  say('| word | the ways it was divided |')
  say('|---|---|')
  for (const [word, seen] of inconsistent.slice(0, 60)) {
    const ways = [...seen.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([written, count]) => `\`${written}\` × ${count}`)
      .join(', ')
    say(`| ${word} | ${ways} |`)
  }
  if (inconsistent.length > 60) say('')
  if (inconsistent.length > 60) say(`…and ${inconsistent.length - 60} more.`)
  say('')

  // The lines with no division.
  say('## The lines with no division')
  say('')
  say(`${without.length} lines have no division and fall back to the automatic splitter.`)
  say('')
  if (without.length > 0) {
    say('| psalm | line |')
    say('|---|---|')
    for (const line of without.slice(0, 80)) {
      say(`| ${line.version.psalterNumber ?? line.version.id} | ${line.text} |`)
    }
    if (without.length > 80) say('')
    if (without.length > 80) say(`…and ${without.length - 80} more.`)
    say('')
  }

  // The lines of Psalm 1 that differ from the operator's hand-setting, so that
  // they can be set by hand.
  const handSettingFile = 'data/syllabification/hand-setting-psalm-1.txt'
  if (fs.existsSync(handSettingFile)) {
    const hand = fs
      .readFileSync(handSettingFile, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    const psalm1 = lines
      .filter((l) => l.version.psalterNumber === '1')
      .sort((a, b) => a.stanzaIndex - b.stanzaIndex || a.lineIndex - b.lineIndex)
    const divergent: string[] = []
    let matched = 0
    psalm1.forEach((line, index) => {
      const written = hand[index]
      if (!written) return
      if (!line.division) {
        divergent.push(
          `| ${index + 1} | \`${written}\` | **no division** | — |`,
        )
        return
      }
      const words = line.text.split(/\s+/).filter(Boolean)
      const ours = line.division.division
        .map((syllables) => (syllables.length === 0 ? '' : syllables.join('-')))
        .join(' ')
        .trim()
      if (ours !== written) {
        divergent.push(
          `| ${index + 1} | \`${written}\` | \`${ours}\` | ${line.division.count} of ${line.expected ?? '?'} |`,
        )
      } else {
        matched += 1
      }
    })
    say('## Psalm 1 against the operator\'s hand-setting')
    say('')
    say(
      `${matched} of ${psalm1.length} lines are the hand-setting's own. The rest are:`,
    )
    say('')
    say('| line | the hand-setting | this division | syllables |')
    say('|---|---|---|---|')
    for (const row of divergent) say(row)
    say('')
  }

  if (outFile) {
    fs.writeFileSync(outFile, report.join('\n'))
    console.log(`\nWrote the report to ${outFile}.`)
  }

  await client.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
