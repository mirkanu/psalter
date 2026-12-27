#!/usr/bin/env npx tsx
/**
 * Print a psalm's lines as a markdown table with three divisions side by side:
 *
 *   v1  — the legacy splitter, applied twice (what the site drew before the
 *         ported splitter was adopted)
 *   v2  — the ported metrical splitter, applied once
 *   llm — the LLM's division, from a divisions file
 *
 *   npx tsx scripts/show-syllabification-table.ts <divisions.json> 1 2 3
 *
 * The comparison writes nothing.
 *
 * The divisions file is the LLM's answer, in the shape the generator writes:
 *   {"lines": [{"psalmVersionId": 12, "stanzaIndex": 0, "lineIndex": 0,
 *               "count": 8, "division": [["That"], ["man"], ...]}]}
 */
import 'dotenv/config'
import fs from 'node:fs'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { inArray } from 'drizzle-orm'
import * as schema from '../src/db/schema'
import { psalmVersions } from '../src/db/schema'
import { syllabifyForAbc } from '../src/lib/syllables/legacy'
import { countPreservingSplit } from '../src/lib/syllables/switch'
import { expectedSyllablesByLine } from '../src/lib/meter-syllable-shape'
import { divisionToDisplay } from '../src/lib/syllables/division'

/** The operator's own hand-setting of Psalm 1 — the ground truth. */
const HAND_SETTING = 'data/syllabification/hand-setting-psalm-1.txt'

interface DivisionEntry {
  psalmVersionId: number
  stanzaIndex: number
  lineIndex: number
  count: number
  division: string[][]
}

async function main() {
  const [divisionsFile, ...numberArgs] = process.argv.slice(2)
  if (!divisionsFile) {
    throw new Error('Pass a divisions file, then one or more psalm numbers.')
  }
  const numbers = numberArgs.map(Number)
  if (numbers.length === 0) throw new Error('Pass one or more psalm numbers.')

  const entries: DivisionEntry[] = JSON.parse(
    fs.readFileSync(divisionsFile, 'utf8'),
  ).lines ?? []

  const handSetting = fs.existsSync(HAND_SETTING)
    ? fs
        .readFileSync(HAND_SETTING, 'utf8')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    : []

  const client = postgres(process.env.DATABASE_URL!, { max: 1 })
  const db = drizzle(client, { schema })
  const rows = await db
    .select()
    .from(psalmVersions)
    .where(inArray(psalmVersions.psalterNumber, numbers.map(String)))

  /** A line's syllable count, from its hyphenated pieces. */
  const count = (line: string): number =>
    line
      .split(/\s+/)
      .filter(Boolean)
      .reduce((sum, word) => sum + word.split('-').filter(Boolean).length, 0)

  const tallies = { v1: 0, v2: 0, llm: 0, lines: 0 }

  for (const n of numbers) {
    const row = rows.find((r) => Number(r.psalterNumber) === n)
    if (!row) {
      console.log(`\n=== Psalm ${n} — not found`)
      continue
    }
    const shape = expectedSyllablesByLine(row.meter ?? null)
    console.log(
      `\n### Psalm ${n} — ${row.meter ?? 'no metre'}${shape ? ` (${shape.join('.')})` : ''}\n`,
    )
    console.log('| # | the words | v1 (legacy) | v2 (ported) | LLM |')
    console.log('|---|---|---|---|---|')

    let lineNumber = 0
    for (const stanza of ((row.lyricsStructured as unknown[]) ?? [])) {
      const stanzaLines = (stanza as { lines?: { text?: string }[] }).lines ?? []
      for (const [lineIndex, line] of stanzaLines.entries()) {
        const text = (line.text ?? '').trim()
        if (!text) continue
        lineNumber += 1
        const expected = shape ? shape[(lineNumber - 1) % shape.length] : null
        const v1 = syllabifyForAbc(syllabifyForAbc(text))
        const v2 = countPreservingSplit(text)
        const entry = entries.find(
          (e) =>
            e.psalmVersionId === row.id &&
            e.stanzaIndex === (stanza as { index?: number }).index &&
            e.lineIndex === lineIndex,
        )
        const words = text.split(/\s+/).filter(Boolean)
        const llm = entry ? divisionToDisplay(entry.division, words) : null
        const v1Count = count(v1)
        const v2Count = count(v2)
        const llmCount = entry ? entry.count : null
        if (expected !== null) {
          tallies.lines += 1
          if (v1Count === expected) tallies.v1 += 1
          if (v2Count === expected) tallies.v2 += 1
          if (llmCount === expected) tallies.llm += 1
        }
        const cell = (text2: string | null, c: number | null) => {
          if (text2 === null) return '—'
          const mark = expected === null || c === null ? '' : c === expected ? ' ✓' : ` ✗${expected}`
          return `\`${text2}\`${mark}`
        }
        const hand = n === 1 ? handSetting[lineNumber - 1] : undefined
        const wordCell = hand ? `${text}<br>\`${hand}\`` : text
        console.log(
          `| ${lineNumber} | ${wordCell} | ${cell(v1, v1Count)} | ${cell(v2, v2Count)} | ${cell(llm, llmCount)} |`,
        )
      }
    }
  }

  console.log(
    `\nOf ${tallies.lines} lines: v1 fits the metre on ${tallies.v1}, v2 on ${tallies.v2}, the LLM on ${tallies.llm}.`,
  )

  await client.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
