#!/usr/bin/env npx tsx
/**
 * Compare the syllabification the site uses now with the one it used before
 * the ported splitter — over every psalm line in the corpus.
 *
 * Three comparisons are made, because the site asks the splitter three
 * different questions:
 *
 * - **Under the notes, before the metre has its say** — the `w:` line the
 *   renderer draws. The legacy splitter is applied twice there (the cycle
 *   model syllabified the line, and the renderer syllabified that again);
 *   the ported splitter is applied once. The number of syllables in a line
 *   is reported here, and it may move: the legacy second pass invents
 *   fragments ("in- iq- u- i- ties" for a four-syllable word).
 * - **Under the notes, after the metre has its say** — the same line after
 *   the renderer has fitted it to the number of notes the phrase has. This
 *   is the count that decides which syllable sits under which note, and it
 *   is the figure that must not move.
 * - **In the lyrics** — the printed split, when the visitor turns the
 *   syllable split on in the settings menu.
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
import { expectedSyllablesByLine } from '../src/lib/meter-syllable-shape'
import { forceMatchMeterShape } from '../src/lib/force-match-meter-shape'
import { syllabifyForAbc } from '../src/lib/syllables/legacy'
import { legacyRenderedPiecesOfWord } from '../src/lib/syllables/legacy'
import {
  countPreservingPiecesByWord,
  displayWordsForLine,
  formatPiecesForAbc,
  legacyDisplayWordsForLine,
} from '../src/lib/syllables/switch'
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

/** The tokens of a `w:` line: one per syllable. */
const tokensOf = (text: string) => text.split(/\s+/).filter(Boolean)

/**
 * The `w:` line the legacy strategy draws: the legacy splitter, applied
 * twice, exactly as the renderer used to do it.
 */
function legacyWLine(text: string): string {
  return syllabifyForAbc(syllabifyForAbc(text))
}

/**
 * The `w:` line the ported strategy draws: the ported splitter, applied
 * once. The words are kept apart, and the syllables of a word are joined
 * with abcjs's separator.
 */
function portedWLine(text: string): string {
  return countPreservingPiecesByWord(text)
    .map((pieces) => formatPiecesForAbc(pieces))
    .join(' ')
}

/** The syllables of a line, counted. */
function countOf(piecesPerWord: string[][]): number {
  return piecesPerWord.reduce((sum, pieces) => sum + pieces.length, 0)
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
  const inLyrics: LineComparison[] = []
  let recordMismatches = 0
  let lines = 0
  let linesOffTheMetre = 0
  /** Lines whose syllable count under the notes moved, after the metre. */
  const countMovedUnderTheNotes: LineComparison[] = []

  for (const row of rows) {
    const shape = expectedSyllablesByLine(row.meter ?? null)
    for (const [stanzaIndex, stanza] of (row.lyrics ?? []).entries()) {
      for (const [lineIndexInStanza, line] of (stanza.lines ?? []).entries()) {
        lines += 1
        const text = line.text as string
        if (!text) continue

        // The permanent record must still agree with the legacy splitter.
        if (legacySplitOfLine(text, record) !== syllabifyForAbc(text)) recordMismatches += 1

        const legacy = legacyWLine(text)
        const current = portedWLine(text)
        const legacyCount = tokensOf(legacy).length
        const currentCount = tokensOf(current).length
        underNotes.push({
          psalmVersionId: row.id,
          psalterNumber: row.psalterNumber,
          meter: row.meter,
          stanzaIndex,
          lineIndexInStanza,
          text,
          legacy,
          current,
          legacyCount,
          currentCount,
        })

        // After the metre has had its say: the renderer fits the line to the
        // number of notes the phrase has. This is the count that decides
        // which syllable sits under which note.
        //
        // The line's own place in the stanza is not the place the renderer
        // fits it at — the renderer fits it at the phrase's place in the
        // metre's shape — so every count the shape asks for is checked, and
        // a line is reported when any of them moves the count.
        if (shape) {
          let moved = false
          let detail = { legacy: '', current: '', expected: 0 }
          for (const expected of shape) {
            const legacyFitted = forceMatchMeterShape([tokensOf(legacy)], [expected]).fixed[0]!
            const currentFitted = forceMatchMeterShape([tokensOf(current)], [expected]).fixed[0]!
            if (legacyFitted.length !== currentFitted.length) {
              moved = true
              detail = {
                legacy: legacyFitted.join(' '),
                current: currentFitted.join(' '),
                expected,
              }
              break
            }
          }
          if (moved) {
            countMovedUnderTheNotes.push({
              psalmVersionId: row.id,
              psalterNumber: row.psalterNumber,
              meter: row.meter,
              stanzaIndex,
              lineIndexInStanza,
              text,
              legacy: detail.legacy,
              current: detail.current,
              legacyCount: tokensOf(detail.legacy).length,
              currentCount: tokensOf(detail.current).length,
            })
          }
          if (currentCount !== shape[lineIndexInStanza]) linesOffTheMetre += 1
        }

        // The printed split, in the lyrics. The syllable count is counted
        // from the pieces, not from the printed string: a word may contain a
        // hyphen of its own ("loving-kindness"), and that hyphen is not a
        // syllable boundary.
        const legacyWords = legacyDisplayWordsForLine(text)
        const currentWords = displayWordsForLine(text)
        const legacyPieces = text
          .split(/\s+/)
          .filter(Boolean)
          .map((word) => legacyRenderedPiecesOfWord(word))
        const currentPieces = countPreservingPiecesByWord(text)
        inLyrics.push({
          psalmVersionId: row.id,
          psalterNumber: row.psalterNumber,
          meter: row.meter,
          stanzaIndex,
          lineIndexInStanza,
          text,
          legacy: legacyWords.join(' '),
          current: currentWords.join(' '),
          legacyCount: countOf(legacyPieces),
          currentCount: countOf(currentPieces),
        })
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
      changed_detail: changed.slice(0, DETAIL_LIMIT),
      changed_detail_truncated: changed.length > DETAIL_LIMIT,
      count_changed_detail: countChanged.slice(0, DETAIL_LIMIT),
      count_changed_detail_truncated: countChanged.length > DETAIL_LIMIT,
    }
  }

  const under = summarise(underNotes)
  const printed = summarise(inLyrics)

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
    under_the_notes: {
      note:
        'The w: line the renderer draws, before the metre has its say: the legacy splitter ' +
        'applied twice (as the site used to do it) against the ported splitter applied once. ' +
        'The count may move here, because the legacy second pass invents fragments — ' +
        '"in- iq- u- i- ties" for a four-syllable word.',
      ...under,
    },
    under_the_notes_after_the_metre: {
      note:
        'The same line after the renderer has fitted it to the number of notes the phrase has. ' +
        'This is the count that decides which syllable sits under which note, and it is the ' +
        'figure that must not move.',
      lines: countMovedUnderTheNotes.length,
      of: lines,
      detail: countMovedUnderTheNotes.slice(0, DETAIL_LIMIT),
      detail_truncated: countMovedUnderTheNotes.length > DETAIL_LIMIT,
    },
    in_the_lyrics: {
      note:
        'The printed split — the same behaviour, in the form a reader reads it. No word is ' +
        'dropped, added or respelled: only the boundaries inside a word move.',
      ...printed,
    },
    lines_off_the_metre: {
      note:
        "Lines whose syllable count is not the count their metre asks for. This is why the site " +
        'does not fit the printed lyrics to the metre: fitting a line that does not add up ' +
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
  console.log('  under the notes, before the metre:')
  console.log(`    lines whose split changed:      ${under.changed}`)
  console.log(`    lines whose COUNT changed:       ${under.countChanged}`)
  console.log('  under the notes, after the metre (the count that must not move):')
  console.log(`    lines whose COUNT changed:       ${countMovedUnderTheNotes.length}`)
  console.log('  in the lyrics:')
  console.log(`    lines whose split changed:      ${printed.changed}`)
  console.log(`    lines whose COUNT changed:       ${printed.countChanged}`)
  console.log(`  lines whose syllable count is not their metre's count: ${linesOffTheMetre} of ${lines}`)

  if (countMovedUnderTheNotes.length > 0) {
    console.log('\n  Lines whose syllable count under the notes moved:')
    for (const line of countMovedUnderTheNotes.slice(0, 20)) {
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
