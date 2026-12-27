#!/usr/bin/env npx tsx
/**
 * Build the contents of the public repository of the Psalter's sung syllables.
 *
 * The public repository (`mirkanu/scottish-psalter-syllables`) is in three
 * layers, and this script writes all of them:
 *
 *   psalms/psalm-NNN.txt   the words of the psalm, one file per psalm, with
 *                          the Psalter's own verse numbers and nothing else
 *   syllables.json         the divisions: for each psalm, the file it applies
 *                          to, and for each line of it, the words of the line
 *                          divided into the syllables that are sung
 *   divided/psalm-NNN.txt  the same words with the divisions applied
 *
 * The three are built from the site's corpus and from the
 * `psalm_line_syllables` table, in that order: the text, then the divisions
 * against the text, then the divided text.
 *
 * Usage:
 *   npx tsx scripts/export-public-syllables.ts <directory> [--force]
 *
 * `--force` overwrites the files that are already there. Without it, an
 * existing file is left alone and reported: once the public repository is
 * live its files are edited by hand, and a regeneration must not quietly
 * discard those edits.
 *
 * The script writes nothing to the database.
 */
import 'dotenv/config'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { asc } from 'drizzle-orm'
import * as schema from '../src/db/schema'
import { psalmLineSyllables, psalmVersions, psalms } from '../src/db/schema'
import type { StructuredLyrics } from '../src/lib/lyrics-structured'
import { expectedSyllablesByLine } from '../src/lib/meter-syllable-shape'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** The model that made the divisions. */
const MODEL = process.env.LLM_SYLLABIFIER_MODEL ?? 'MiniMax-M3'

/**
 * The metre of a version, in the form the Psalter's own editions use.
 *
 * The `meter` column holds the Psalter's own names for its metres, and the
 * odd ones carry their shape in brackets. The shape itself is derived from
 * that column by `expectedSyllablesByLine`, which is the site's canonical
 * metre taxonomy; the labels here are for the reader only.
 */
const METRE_LABELS: Record<string, string> = {
  CM: 'Common Meter (8.6.8.6)',
  SM: 'Short Meter (6.6.8.6)',
  'LM (long meter, 88 88)': 'Long Meter (8.8.8.8)',
  '87 87': '87.87',
  '66 66 88': '66.66.88',
  '66 66 D': '66.66.D',
  '10 10 10 10 10': '10.10.10.10.10',
}

/**
 * The file name of a version.
 *
 * `psalter_number` has three shapes — plain ("23"), a versification
 * ("45 (First Version)") and a section of Psalm 119 ("119:1-8 (1)") — and the
 * site reads that column, not the separate label column, so this does too.
 */
function fileNameFor(psalterNumber: string): string {
  const section = psalterNumber.match(/^119:([\d-]+) \((\d+)\)$/)
  if (section) return `psalm-119-part-${section[2]!.padStart(2, '0')}.txt`
  const versification = psalterNumber.match(/^(\d+) \((First|Second) Version.*\)$/)
  if (versification) {
    return `psalm-${versification[1]!.padStart(3, '0')}-${versification[2]!.toLowerCase()}-version.txt`
  }
  const plain = psalterNumber.match(/^(\d+)/)
  if (plain) return `psalm-${plain[1]!.padStart(3, '0')}.txt`
  throw new Error(`Cannot name a file for the psalter number ${psalterNumber}.`)
}

/**
 * The case of the word, put back onto the syllables.
 *
 * The pieces carry the same letters as the word, in the same order; only the
 * case may differ, because the word list is written in lower case. The walk
 * is in parallel over the letters.
 */
function restoreCase(pieces: string[], word: string): string[] {
  const source = Array.from(word)
  let index = 0
  return pieces.map((piece) => {
    let out = ''
    for (const character of Array.from(piece)) {
      if (!/[a-z]/i.test(character)) {
        out += character
        continue
      }
      while (index < source.length && !/[a-z]/i.test(source[index]!)) index += 1
      if (index >= source.length) {
        out += character
        continue
      }
      const sourceCharacter = source[index]!
      index += 1
      out += sourceCharacter === sourceCharacter.toUpperCase() ? character.toUpperCase() : character.toLowerCase()
    }
    return out
  })
}

/** The letters of a string, without the marks between them. */
function letters(text: string): string {
  return text.replace(/[^A-Za-z]/g, '').toLowerCase()
}

interface Line {
  stanza: number
  line: number
  verse: string | null
  text: string
  words: string[]
  division: string[][] | null
}

interface Version {
  id: number
  psalterNumber: string
  versionLabel: string | null
  title: string | null
  meter: string | null
  shape: number[] | null
  notes: string[]
  /** The lines, grouped into the stanzas the Psalter prints them in. */
  stanzas: Line[][]
  /** True when the site has no parsed lines for this version. */
  unparsed: boolean
}

async function main() {
  const out = process.argv[2]
  if (!out) throw new Error('Pass the directory to write into.')
  const force = process.argv.includes('--force')

  const client = postgres(process.env.DATABASE_URL!, { max: 1 })
  const db = drizzle(client, { schema })

  const versions = await db.select().from(psalmVersions).orderBy(asc(psalmVersions.psalterNumber))
  const psalmRows = await db.select().from(psalms)
  const titleByPsalm = new Map(psalmRows.map((row) => [row.id, row.bibleTitle]))
  const divisionRows = await db.select().from(psalmLineSyllables)
  const divisionByLine = new Map<string, string[][]>()
  for (const row of divisionRows) {
    divisionByLine.set(`${row.psalmVersionId}:${row.stanzaIndex}:${row.lineIndex}`, row.syllables)
  }

  const built: Version[] = []
  for (const version of versions) {
    const structured = (version.lyricsStructured as StructuredLyrics | null) ?? null
    // The publisher's own notes — the lines of the imported text that begin
    // with a hash — are not part of the psalm and are not sung, but they are
    // worth keeping: Psalm 72 ends with one.
    const notes = (version.lyricsImportedRaw ?? '')
      .split('\n')
      .filter((line) => line.trim().startsWith('#'))
      .map((line) => line.trim().replace(/^#+/, '').trim())
      .filter(Boolean)

    const stanzas: Line[][] = []
    if (structured) {
      structured.forEach((stanza, stanzaIndex) => {
        const lines: Line[] = stanza.lines.map((line, lineIndex) => ({
          stanza: stanzaIndex,
          line: lineIndex,
          verse: line.bibleVerseRef ?? null,
          text: line.text,
          words: line.text.split(/\s+/).filter(Boolean),
          division: divisionByLine.get(`${version.id}:${stanzaIndex}:${lineIndex}`) ?? null,
        }))
        stanzas.push(lines)
      })
    } else {
      // No parsed lines: the imported text is used as it stands, and the file
      // says so. These two versifications have no divisions and the site
      // falls back to the raw text for them.
      const imported = (version.lyricsImportedRaw ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
      stanzas.push(
        imported.map((text, lineIndex) => ({
          stanza: 0,
          line: lineIndex,
          verse: null,
          text,
          words: text.split(/\s+/).filter(Boolean),
          division: null,
        })),
      )
    }

    built.push({
      id: version.id,
      psalterNumber: version.psalterNumber ?? '',
      versionLabel: version.versionLabel,
      title: version.psalmId ? titleByPsalm.get(version.psalmId) ?? null : null,
      meter: version.meter,
      shape: expectedSyllablesByLine(version.meter),
      notes,
      stanzas,
      unparsed: !structured,
    })
  }

  mkdirSync(join(out, 'psalms'), { recursive: true })
  mkdirSync(join(out, 'divided'), { recursive: true })
  mkdirSync(join(out, 'reference'), { recursive: true })

  let divided = 0
  let total = 0
  let kept = 0

  // ── Layer 1: the words ────────────────────────────────────────────────
  const jsonPsalms: unknown[] = []
  const record: string[] = []

  for (const version of built) {
    const name = fileNameFor(version.psalterNumber)
    const label = METRE_LABELS[version.meter ?? ''] ?? version.meter ?? 'unknown metre'
    const shape = version.shape
    const number = version.psalterNumber.replace(/\s*\(.*\)$/, '')

    const headerLines = [
      `# Psalm ${number} — ${label}`,
      ...(version.versionLabel ? [`# ${version.versionLabel}.`] : []),
      ...(version.title ? [`# ${version.title.replace(/\n/g, ' ')}`] : []),
      '#',
      '# The words of the psalm, as the Psalter has them. The digits at the head',
      '# of a line are the Psalter\'s own verse numbers.',
      ...(version.unparsed
        ? [
            '#',
            '# This versification has no parsed lines on the site, so its lines are',
            '# the imported text as they stand and it has no division. It is a known',
            '# gap; see the README.',
          ]
        : []),
      '#',
      `# metre: ${version.meter ?? 'unknown'}`,
      ...(shape ? [`# shape: ${shape.join(' ')}`] : []),
    ]

    const body: string[] = []
    const dividedBody: string[] = []
    const jsonLines: unknown[] = []

    version.stanzas.forEach((lines, stanzaIndex) => {
      if (stanzaIndex > 0) {
        body.push('')
        dividedBody.push('')
      }
      for (const line of lines) {
        const rendered = line.verse !== null ? `${line.verse}${line.text}` : line.text
        body.push(rendered)
        total += 1

        const words = line.words.map((word, index) => {
          const pieces = line.division?.[index]
          if (!pieces || pieces.length === 0) return word
          const restored = restoreCase(pieces, word)
          if (letters(restored.join('')) !== letters(word)) return word
          return restored.join('-')
        })
        const marked = line.division ? words.join(' ') : `${words.join(' ')} ?`
        dividedBody.push(line.verse !== null ? `${line.verse}${marked}` : marked)
        if (line.division) divided += 1

        const stanzaLines = lines.length
        jsonLines.push({
          stanza: stanzaIndex,
          line: line.line,
          verse: line.verse,
          words: line.division ?? null,
          divided: Boolean(line.division),
          count: line.division ? line.division.reduce((n, w) => n + w.length, 0) : null,
          expected:
            shape && shape.length === stanzaLines ? (shape[line.line % shape.length] ?? null) : null,
        })
        if (line.division) {
          record.push(
            JSON.stringify({
              psalm: number,
              label: version.psalterNumber,
              file: `psalms/${name}`,
              stanza: stanzaIndex,
              line: line.line,
              model: MODEL,
              division: line.division,
            }),
          )
        }
      }
    })

    const notesBlock = version.notes.length ? ['', '#', ...version.notes.map((n) => `# ${n}`)] : []
    const text = `${headerLines.join('\n')}\n${body.join('\n')}\n${notesBlock.join('\n')}\n`
    const metreAt = headerLines.findIndex((line) => line.startsWith('# metre:'))
    const dividedHeader = [
      ...headerLines.slice(0, metreAt),
      '# The same words with the divisions applied, from syllables.json. A line',
      '# ending in " ?" has no division yet.',
      '#',
      ...headerLines.slice(metreAt),
    ]
    const dividedText = `${dividedHeader.join('\n')}\n${dividedBody.join('\n')}\n${notesBlock.join('\n')}\n`

    writeOrKeep(join(out, 'psalms', name), text, force, () => kept++)
    writeOrKeep(join(out, 'divided', name), dividedText, force, () => kept++)

    jsonPsalms.push({
      psalm: number,
      label: version.psalterNumber,
      variant: version.versionLabel,
      title: version.title,
      meter: version.meter,
      shape,
      file: `psalms/${name}`,
      dividedFile: `divided/${name}`,
      parsed: !version.unparsed,
      lines: jsonLines,
    })
  }

  // ── Layer 2: the divisions ────────────────────────────────────────────
  writeFileSync(
    join(out, 'syllables.json'),
    `${JSON.stringify(
      {
        note:
          "The sung syllables of the Scottish Psalter. Each psalm names the file its words are in, and each line of that file gives the words of the line divided into the syllables that are sung: one entry per word, in the order the words are written. An empty entry is an elided word ('th''), which is printed and takes no note of its own. A line with divided: false has no division yet.",
        generated: new Date().toISOString().slice(0, 10),
        psalms: jsonPsalms,
      },
      null,
      1,
    )}\n`,
  )

  // ── The record, as the model made it ──────────────────────────────────
  writeFileSync(
    join(out, 'reference', 'record.jsonl'),
    [
      JSON.stringify({
        note:
          'The record of the model run that made these divisions: one line of JSON per metrical line, with the words of the line divided into the syllables that are sung. One entry per word, in the order the words are written; an empty entry is an elided word ("th\'"), which is printed and takes no note of its own. The lines the model did not answer are not here — they are the lines marked " ?" in the divided files.',
        model: MODEL,
        generated: new Date().toISOString().slice(0, 10),
        records: record.length,
      }),
      ...record,
      '',
    ].join('\n'),
  )

  console.log(
    `Wrote ${built.length} psalms to ${out}: ${divided} of ${total} lines carry a division.`,
  )
  const unparsed = built.filter((v) => v.unparsed)
  if (unparsed.length > 0) {
    console.log(`\n${unparsed.length} versions have no parsed lines and carry no division:`)
    for (const version of unparsed) console.log(`  ${version.psalterNumber} (id ${version.id})`)
  }
  if (kept > 0) console.log(`\n${kept} files were kept as they were (--force was not given).`)
  await client.end()
}

/** Write a file, unless it is already there and `--force` was not given. */
function writeOrKeep(path: string, contents: string, force: boolean, kept: () => void) {
  if (existsSync(path) && !force) {
    kept()
    return
  }
  writeFileSync(path, contents)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
