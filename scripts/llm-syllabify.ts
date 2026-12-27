#!/usr/bin/env npx tsx
/**
 * Divide the words of the Psalter into their sung syllables with a language
 * model, and keep the answer.
 *
 * The automatic splitters (the dictionary segmenter and the metrical splitter
 * ported from open-1650) both get ordinary English words wrong in ways that
 * show under the notes: "wal-keth" and "si-tteth" and "fa-deth" are not what
 * anybody sings, and the dictionary's "as-tray" and "bless-ed-ness" are not
 * what the congregation sings either. This asks a model to divide the words
 * the way they are sung, and keeps the answer in the `psalm_line_syllables`
 * table — permanently, and used by the site instead of the automatic
 * splitter.
 *
 * The unit is the LINE, not the word, because the metre counts a line and not
 * a word: the same word is sung differently in two lines of the same psalm.
 * The operator's own hand-setting of Psalm 1 is the style anchor, and the
 * metre's syllable count for the line is given to the model as a constraint.
 *
 * Usage:
 *   npx tsx scripts/llm-syllabify.ts --plan                 # the work, and what it costs
 *   npx tsx scripts/llm-syllabify.ts --psalms 1,2 --out ps12.json
 *   npx tsx scripts/llm-syllabify.ts --all --out corpus.json
 *   npx tsx scripts/llm-syllabify.ts --import ps12.json      # write it to the table
 *
 * `--generate` writes a file and touches nothing in the database. `--import`
 * is the only mode that writes, and it writes only the rows the file holds.
 *
 * The model is MiniMax, reached over its own API. The key is read from the
 * OpenCode credential store at run time — it is never printed, never written
 * to a file, and never put on a command line.
 */
import 'dotenv/config'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import * as schema from '../src/db/schema'
import { psalmLineSyllables, psalmVersions } from '../src/db/schema'
import type { StructuredLyrics } from '../src/lib/lyrics-structured'
import { expectedSyllablesByLine } from '../src/lib/meter-syllable-shape'
import { ensureLineSyllablesTable } from '../src/lib/syllables/line-syllables-schema'
import { divisionSyllableCount } from '../src/lib/syllables/division'

const MODEL = process.env.LLM_SYLLABIFIER_MODEL ?? 'MiniMax-M3'
const API_URL = 'https://api.minimax.io/v1/chat/completions'
const LINES_PER_CALL = Number(process.env.LLM_SYLLABIFIER_BATCH ?? 15)
const REPAIR_LINES_PER_CALL = Number(process.env.LLM_SYLLABIFIER_REPAIR_BATCH ?? 5)
const REPAIR_ATTEMPTS = Number(process.env.LLM_SYLLABIFIER_REPAIR_ATTEMPTS ?? 1)
const CONCURRENCY = Number(process.env.LLM_SYLLABIFIER_CONCURRENCY ?? 4)

/** The operator's own hand-setting of Psalm 1. The style to match. */
const STYLE_GUIDE = `That man hath per-fect bless-ed-ness,
who wal-keth not a-stray
In coun-sel of un-god-ly men,
nor stands in si-nners' way,
Nor si-tteth in the scor-ner's chair:
But pla-ceth his de-light
U-pon God's law, and me-di-tates
on his law day and night.
He shall be like a tree that grows
near plan-ted by a river,
Which in his sea-son yields his fruit,
and his leaf fa-deth never:
And all he doth shall pros-per well
The wi-cked are not so;
But like they are un-to the chaff,
which wind drives to and fro.
In judg-ment there-fore shall not stand
such as un-god-ly are;
Nor in th' as-sembly of the just
shall wi-cked men a-ppear.
For why? the way of god-ly men
un-to the Lord is known:
Where-as the way of wi-cked men
shall quite be o-ver-thrown.`

const PROMPT = `You set the words of the Scottish Psalter into the syllables that are sung.

A visitor reads these divisions under the notes of a tune, so a division must be
the way the word is actually sung, and the hyphen must fall where the syllable
falls. The style to match is the hand-setting below, which is the precentors'
own setting of Psalm 1.

Rules:

1. The words of the line are reproduced exactly, in order, with their
   punctuation. Only the division into syllables is added.
2. The letters of a word's syllables, joined, are the letters of the word. No
   letter may be added, dropped, doubled or respelled.
3. A word of one syllable is one piece.
4. A word that appears in the hand-setting below is divided exactly as it is
   divided there — "sinners'" is si, nners'; "sitteth" is si, tteth; "appear"
   is a, ppear; "never" and "river" are one syllable each; "assembly" is as,
   sembly. The one exception is a line whose count cannot be reached that way.
5. Otherwise the division is the way the word is actually sung in the received
   English of the Psalter. A word may be sung with fewer syllables than its
   spelling suggests, as long as all of its letters are there.
6. The "-eth" ending is a syllable of its own, and the consonant before it goes
   with it: walketh -> wal, keth; fadeth -> fa, deth.
7. A doubled consonant goes with the syllable after it, and the syllable before
   it keeps its own vowel: sinners -> si, nners; wicked -> wi, cked; appear ->
   a, ppear.
8. Where the word falls into two words, divide it there: un, god, ly;
   there, fore; o, ver, thrown; judg, ment; sea, son; pros, per; up, on.
9. "th'" before a vowel-initial word is elided: it is written out but takes no
   syllable of its own, so it is given as an empty piece.
10. Never divide a syllable so that either part is unpronounceable on its own.
11. The number of syllables in the line is the metre's, and it comes first: the
    line is divided so that it comes to that number. Only if the number cannot
    be reached without making a syllable unpronounceable, give the natural
    division instead.

The hand-setting to match:

${STYLE_GUIDE}

Return only JSON, in this shape, with one entry per line. Each line is a list
of its words, in order, and each word is written with a hyphen between its
syllables. The text of the line is given back as it was written, so that the
answer can be matched to the line:

{"lines": [{"n": 1, "text": "That man hath perfect blessedness,", "words": ["That", "man", "hath", "per-fect", "bless-ed-ness"]}]}`

interface CorpusLine {
  psalmVersionId: number
  psalmNumber: string | null
  stanzaIndex: number
  lineIndex: number
  text: string
  expected: number | null
}

interface Division {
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
  const argv = process.argv.slice(2)
  const flag = (name: string) => argv.includes(name)
  const value = (name: string) => {
    const at = argv.indexOf(name)
    return at >= 0 ? argv[at + 1] : undefined
  }

  const importFile = value('--import')
  if (importFile) {
    await importDivisions(importFile, !flag('--write'))
    return
  }

  const client = postgres(process.env.DATABASE_URL!, { max: 1 })
  const db = drizzle(client, { schema })

  const all = flag('--all')
  const psalmsArg = value('--psalms')
  const psalmNumbers = psalmsArg
    ? psalmsArg.split(',').map((n) => Number(n.trim())).filter((n) => Number.isFinite(n))
    : []

  const rows = all
    ? await db.select().from(psalmVersions)
    : await db
        .select()
        .from(psalmVersions)
        .where(inArray(psalmVersions.psalterNumber, psalmNumbers.map(String)))

  const corpus = corpusLines(rows)
  const calls = Math.ceil(corpus.length / LINES_PER_CALL)
  console.log(
    `${corpus.length} lines in ${rows.length} versions; ${calls} calls of ${LINES_PER_CALL} lines.`,
  )
  if (flag('--plan')) {
    const estimate = estimateCost(calls, corpus.length)
    console.log(estimate)
    await client.end()
    return
  }

  if (!all && psalmNumbers.length === 0) {
    throw new Error('Pass --psalms <numbers> or --all.')
  }

  const out = value('--out')
  if (!out) throw new Error('Pass --out <file.json>.')

  // The ceiling for the run, in provider charges.
  const budgetArg = value('--budget')
  if (budgetArg) {
    budget = Number(budgetArg)
    if (!Number.isFinite(budget) || budget <= 0) throw new Error('--budget takes a number of dollars.')
    console.log(`The run stops when it has cost $${budget.toFixed(2)}.`)
  }

  // The retry: a file of divisions already made, and the lines of the corpus
  // it does not hold. The model is asked about those lines again — it is
  // asked again because it is asked of a different sample each time, and a
  // line it got wrong the first time is often right the second.
  const retryFile = value('--retry')
  const already = new Set<string>()
  if (retryFile) {
    const previous = JSON.parse(readFileSync(retryFile, 'utf8')) as { lines?: Division[] }
    for (const line of previous.lines ?? []) {
      already.add(`${line.psalmVersionId}:${line.stanzaIndex}:${line.lineIndex}`)
    }
  }
  const wanted = retryFile
    ? corpus.filter(
        (line) =>
          !already.has(`${line.psalmVersionId}:${line.stanzaIndex}:${line.lineIndex}`),
      )
    : corpus
  if (retryFile) {
    console.log(
      `${already.size} divisions already made; ${wanted.length} lines to ask about again.`,
    )
  }

  const apiKey = await readModelKey()
  const results = await generate(apiKey, wanted)
  let failed = wanted.length - results.length

  // The repair pass: a line whose syllables do not come to the metre's count
  // is asked for again, with the count put to the model plainly.
  //
  // Only a line that is one syllable out is repaired. A line that is further
  // out is a line whose words do not make a metrical line at all — a line of
  // the corpus that does not match the metre it is filed under — and forcing
  // it to the count would divide a word that is not divided in the singing.
  const mismatched = wanted.filter((line) => {
    if (line.expected === null) return false
    const found = results.find((r) => sameLine(r, line))
    return found ? Math.abs(found.count - line.expected) === 1 : false
  })
  if (mismatched.length > 0) {
    console.log(`\n  ${mismatched.length} lines do not come to the metre's count; asking again.`)
    const repaired = await repair(apiKey, mismatched, results)
    console.log(`  ${repaired} lines came to the metre's count when asked again.`)
  }

  // A retry keeps the divisions that were already made, and adds the new ones.
  const kept: Division[] = []
  if (retryFile) {
    const previous = JSON.parse(readFileSync(retryFile, 'utf8')) as { lines?: Division[] }
    kept.push(...(previous.lines ?? []))
  }
  const merged = [...kept, ...results]

  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(
    out,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        model: MODEL,
        lines: merged,
      },
      null,
      1,
    ),
  )
  console.log(`Wrote ${merged.length} divisions to ${out}.`)
  console.log(usageReport())
  await client.end()
}

/** Whether two records are the same line. */
function sameLine(a: Division, b: CorpusLine): boolean {
  return (
    a.psalmVersionId === b.psalmVersionId &&
    a.stanzaIndex === b.stanzaIndex &&
    a.lineIndex === b.lineIndex
  )
}

/**
 * The first pass: the model divides every line.
 */
async function generate(apiKey: string, corpus: CorpusLine[]): Promise<Division[]> {
  const batches = chunked(corpus, LINES_PER_CALL)
  const results: Division[] = []
  let done = 0
  let refused = 0

  for (let start = 0; start < batches.length; start += CONCURRENCY) {
    if (overBudget()) {
      console.log(`\n  the ceiling of $${budget?.toFixed(2)} is reached; stopping.`)
      break
    }
    const slice = batches.slice(start, start + CONCURRENCY)
    const answers = await Promise.all(
      slice.map((batch) => askForDivisions(apiKey, batch)),
    )
    for (const [index, answer] of answers.entries()) {
      const batch = slice[index]!
      if (!answer) {
        refused += batch.length
        continue
      }
      for (const [lineIndexInBatch, line] of batch.entries()) {
        const words = line.text.split(/\s+/).filter(Boolean)
        const raw = answer.get(lineIndexInBatch)
        const division = raw ? normaliseDivision(raw, words) : null
        if (!division) {
          refused += 1
          console.log(`\n  refused: ${line.text}`)
          continue
        }
        results.push({
          psalmVersionId: line.psalmVersionId,
          psalmNumber: line.psalmNumber,
          stanzaIndex: line.stanzaIndex,
          lineIndex: line.lineIndex,
          text: line.text,
          expected: line.expected,
          count: divisionSyllableCount(division),
          division,
        })
      }
      done += batch.length
      process.stdout.write(`\r  ${done}/${corpus.length} lines (${refused} refused)`)
    }
  }
  process.stdout.write('\n')
  return results
}

/**
 * The repair pass: a line whose syllables do not come to the metre's count is
 * asked for again, with the count put to the model plainly and with the
 * division it gave the first time.
 *
 * The answer is kept only when it does come to the count — a repair that does
 * not reach the count is no better than the first answer, so the first answer
 * stands.
 */
async function repair(
  apiKey: string,
  lines: CorpusLine[],
  results: Division[],
): Promise<number> {
  const batches = chunked(lines, REPAIR_LINES_PER_CALL)
  let repaired = 0

  for (let start = 0; start < batches.length; start += CONCURRENCY) {
    if (overBudget()) {
      console.log(`\n  the ceiling of $${budget?.toFixed(2)} is reached; stopping.`)
      break
    }
    const slice = batches.slice(start, start + CONCURRENCY)
    const answers = await Promise.all(
      slice.map(async (batch) => {
        const listing = batch
          .map((line, index) => `${index + 1}. (exactly ${line.expected} syllables) ${line.text}`)
          .join('\n')
        const answer = new Map<number, string[][]>()
        for (let attempt = 0; attempt < REPAIR_ATTEMPTS; attempt += 1) {
          const got = await askForDivisions(apiKey, batch, listing, true)
          if (!got) continue
          for (const [index, words] of got) {
            if (!answer.has(index)) answer.set(index, words)
          }
          if (answer.size === batch.length) break
        }
        if (answer.size < batch.length) {
          // The model sometimes thinks at length and runs out of room, or
          // leaves a line out. The lines it left are asked for one at a time,
          // which is less for it to think about.
          for (const [index, line] of batch.entries()) {
            if (answer.has(index)) continue
            const one = await askForDivisions(
              apiKey,
              [line],
              `1. (exactly ${line.expected} syllables) ${line.text}`,
              true,
            )
            const found = one?.get(0)
            if (found) answer.set(index, found)
          }
        }
        return { batch, answer }
      }),
    )
    for (const { batch, answer } of answers) {
    for (const [index, line] of batch.entries()) {
      const words = line.text.split(/\s+/).filter(Boolean)
      const raw = answer.get(index)
      if (!raw) {
        console.log(`\n  a repair call left out: ${line.text}`)
        continue
      }
      const division = normaliseDivision(raw, words)
      if (!division) {
        console.log(`\n  a repair call answered badly for: ${line.text}`)
        continue
      }
      const count = divisionSyllableCount(division)
      if (count !== line.expected) continue
      // The repair is kept only when it changed ONE word — the way a singer
      // changes a line, by singing one word with fewer or more syllables than
      // it is written. A repair that re-divides the whole line is a different
      // answer, not a repair, and it is not kept.
      const found = results.find((r) => sameLine(r, line))
      if (!found) continue
      if (changedWords(found.division, division) !== 1) continue
      found.division = division
      found.count = count
      repaired += 1
    }
    }
  }
  return repaired
}

/** The number of words whose number of syllables differs between two divisions. */
function changedWords(before: string[][], after: string[][]): number {
  if (before.length !== after.length) return Number.MAX_SAFE_INTEGER
  let changed = 0
  for (let index = 0; index < before.length; index += 1) {
    if ((before[index] ?? []).length !== (after[index] ?? []).length) changed += 1
  }
  return changed
}

/** A division as it is written: "per-fect bless-ed-ness,". */
function renderDivision(division: string[][]): string {
  return division
    .map((syllables) =>
      syllables.length === 0 ? '' : syllables.map((s) => s.replace(/-/g, '')).join('-'),
    )
    .join(' ')
    .trim()
}

/** Every metrical line of the given versions, with the metre's count for it. */
function corpusLines(rows: (typeof psalmVersions.$inferSelect)[]): CorpusLine[] {
  const lines: CorpusLine[] = []
  for (const row of rows) {
    const structured = (row.lyricsStructured as StructuredLyrics | null) ?? null
    if (!structured) continue
    const shape = expectedSyllablesByLine(row.meter)
    structured.forEach((stanza, stanzaIndex) => {
      const stanzaShape = shape && shape.length === stanza.lines.length ? shape : null
      stanza.lines.forEach((line, lineIndex) => {
        lines.push({
          psalmVersionId: row.id,
          psalmNumber: row.psalterNumber,
          stanzaIndex,
          lineIndex,
          text: line.text,
          expected: stanzaShape ? stanzaShape[lineIndex] ?? null : null,
        })
      })
    })
  }
  return lines
}

/** What the run is likely to cost, in provider charges. */
function estimateCost(calls: number, lines: number): string {
  // MiniMax-M3 is billed at about $0.30 a million input tokens and $1.20 a
  // million output tokens. A call carries the rules and the style guide
  // (about 1,100 tokens), the lines themselves (about 60 tokens a line) and
  // the answer (about 45 tokens a line).
  const inputPerCall = 1100 + LINES_PER_CALL * 60
  const outputPerCall = LINES_PER_CALL * 45
  const firstPass = (calls * (inputPerCall * 0.3 + outputPerCall * 1.2)) / 1_000_000
  // The repair pass asks again, with the model thinking, for the lines whose
  // syllables do not come to the metre's count. On a measured sample of two
  // psalms, one line in eight needed it, and a repair call cost about four
  // cents — the thinking is most of that.
  const repairLines = lines * 0.12
  const repairCalls = repairLines / REPAIR_LINES_PER_CALL
  const repair = repairCalls * 0.004
  return (
    `Estimate: ${lines} lines, ${calls} calls for the first pass, about ` +
    `${Math.round(inputPerCall * calls / 1000)}k input and ${Math.round(outputPerCall * calls / 1000)}k output tokens; ` +
    `and about ${Math.round(repairCalls)} calls for the repair pass. ` +
    `About $${(firstPass + repair).toFixed(2)} in provider charges.`
  )
}

/**
 * The model's answer for one batch, keyed by the line it answers.
 *
 * The key is the line's position inside its stanza, which is what the model
 * is given as the line number.
 */
async function askForDivisions(
  apiKey: string,
  batch: CorpusLine[],
  listingOverride?: string,
  think = false,
): Promise<Map<number, string[][]> | null> {
  const listing =
    listingOverride ??
    batch
      .map((line, index) => {
        const number = index + 1
        const expected = line.expected ? `${line.expected} syllables` : 'no count given'
        return `${number}. (${expected}) ${line.text}`
      })
      .join('\n')
  const body: Record<string, unknown> = {
    model: MODEL,
    messages: [
      { role: 'system', content: PROMPT },
      { role: 'user', content: `Set these lines:\n\n${listing}` },
    ],
    max_tokens: think ? 8000 : 4000,
    temperature: 0.2,
  }
  // The model counts syllables better when it thinks about it, and the
  // thinking is expensive, so the first pass is made without it and only the
  // lines that do not come to the metre's count are asked for again with it.
  if (think) body.thinking = { type: 'adaptive' }
  else body.thinking = { type: 'disabled' }

  let answer: string
  try {
    answer = await callModel(apiKey, body)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`\n  a call failed: ${message}`)
    return null
  }

  let parsed: { lines?: { n?: number; text?: string; words?: unknown }[] }
  try {
    parsed = JSON.parse(stripFences(answer))
  } catch {
    console.error(`\n  a call answered with no JSON: ${answer.slice(0, 200)}`)
    return null
  }

  const map = new Map<number, string[][]>()
  for (const entry of parsed.lines ?? []) {
    const words = entry.words
    if (!Array.isArray(words)) continue
    // A word may be answered as a string ("per-fect") or as a list of its
    // syllables (["per","fect"]); both are taken apart into syllables here.
    const division = words.map((w) =>
      Array.isArray(w) ? w.map((s) => String(s)) : String(w).split('-'),
    )
    // The model sometimes leaves a line out and renumbers the rest. The text
    // it gives back is the surer key: a line is matched by its words when it
    // can be, and by its number otherwise.
    const text = typeof entry.text === 'string' ? normaliseText(entry.text) : ''
    const byText = text
      ? batch.findIndex((line) => normaliseText(line.text) === text)
      : -1
    const index = byText >= 0 ? byText : Number(entry.n) - 1
    if (!Number.isFinite(index) || index < 0 || index >= batch.length) continue
    map.set(index, division)
  }
  return map
}

/** A line's text, with the spacing and the case taken out. */
function normaliseText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase()
}

/** What the run has cost so far, in tokens. */
const usage = { input: 0, output: 0, reasoning: 0, cached: 0, calls: 0 }

/** The model, over its own API. The key is read at run time and never printed. */
async function callModel(apiKey: string, body: unknown): Promise<string> {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(300_000),
  })
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`${response.status} ${text.slice(0, 300)}`)
  }
  const json = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
    usage?: {
      prompt_tokens?: number
      completion_tokens?: number
      prompt_tokens_details?: { cached_tokens?: number }
      completion_tokens_details?: { reasoning_tokens?: number }
    }
  }
  usage.calls += 1
  usage.input += json.usage?.prompt_tokens ?? 0
  usage.output += json.usage?.completion_tokens ?? 0
  usage.reasoning += json.usage?.completion_tokens_details?.reasoning_tokens ?? 0
  usage.cached += json.usage?.prompt_tokens_details?.cached_tokens ?? 0
  return json.choices?.[0]?.message?.content ?? ''
}

/** What the run has cost, in provider charges and in tokens. */
/** What the run has cost so far, in provider charges. */
function costSoFar(): number {
  // MiniMax-M3 is billed at about $0.30 a million input tokens and $1.20 a
  // million output tokens; a cached input token is much less.
  const inputCost = ((usage.input - usage.cached) * 0.3) / 1_000_000
  const cachedCost = (usage.cached * 0.03) / 1_000_000
  const outputCost = (usage.output * 1.2) / 1_000_000
  return inputCost + cachedCost + outputCost
}

/**
 * The ceiling for the run, in provider charges.
 *
 * The cost of a run is the operator's decision, and an estimate that turns
 * out to be wrong must not turn into an open-ended bill. A run with a ceiling
 * stops when the ceiling is reached, and says so.
 */
let budget: number | null = null

/** Whether the run has reached its ceiling. */
function overBudget(): boolean {
  return budget !== null && costSoFar() >= budget
}

/** What the run has cost, in tokens and in provider charges. */
function usageReport(): string {
  return (
    `${usage.calls} calls; ${usage.input} input tokens (${usage.cached} cached), ` +
    `${usage.output} output tokens (${usage.reasoning} of them thinking). ` +
    `About $${costSoFar().toFixed(3)} in provider charges.`
  )
}

/**
 * The model's answer, checked against the line's words and put into the shape
 * the table holds.
 *
 * The words of the line are the words of the answer: the same number of them,
 * in the same order, with the same letters. The punctuation of each word is
 * put back onto the last of its syllables, so that the printed line keeps the
 * punctuation it was written with.
 *
 * A word that is elided ("th'") has no syllables of its own, and that is the
 * only way a word may be empty.
 */
function normaliseDivision(raw: string[][], words: string[]): string[][] | null {
  if (raw.length !== words.length) return null
  const out: string[][] = []
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]!
    const syllables = raw[index] ?? []
    // "th'" before a vowel-initial word is elided: it is printed, and it
    // takes no note of its own. That is the congregation's own rule, and the
    // table holds it whatever the model says.
    if (isElidable(word)) {
      out.push([])
      continue
    }
    if (syllables.length === 0) return null
    const trailing = word.match(/([.,;:!?)"']+)$/)?.[1] ?? ''
    const stem = trailing ? word.slice(0, word.length - trailing.length) : word
    // The model may answer with a word's syllables joined by a hyphen
    // ("per-fect"); they are taken apart here, so that the table holds one
    // piece per syllable.
    const pieces = syllables
      .flatMap((piece) => piece.trim().split('-'))
      .map((piece) => piece.trim())
      .filter((piece) => piece.length > 0)
    const last = pieces.length - 1
    const stripped = pieces.map((piece, i) =>
      i === last ? piece.replace(/[.,;:!?)"']+$/, '') : piece,
    )
    if (letters(stripped.join('')) !== letters(stem)) return null
    if (pieces.some((piece, i) => i !== last && /[.,;:!?)"']/.test(piece))) return null
    stripped[last] = `${stripped[last]}${trailing}`
    out.push(stripped)
  }
  return out
}

/** The letters of a string, without the marks between them. */
function letters(text: string): string {
  return text.replace(/[^A-Za-z]/g, '').toLowerCase()
}

/** The words the congregation does not sing: "th'" before a vowel. */
function isElidable(word: string): boolean {
  return /^th'$/i.test(word)
}

/**
 * Read a file of divisions and write it to the table.
 *
 * Every line is checked again against the words of the line in the database,
 * so a file that has drifted from the lyrics is refused rather than written.
 */
async function importDivisions(file: string, dryRun: boolean): Promise<void> {
  const client = postgres(process.env.DATABASE_URL!, { max: 1 })
  const db = drizzle(client, { schema })
  const raw = readFileSync(file, 'utf8')
  const parsed = JSON.parse(raw) as { model?: string; lines?: Division[] }
  const lines = parsed.lines ?? []
  if (lines.length === 0) {
    console.log('The file holds no lines.')
    await client.end()
    return
  }

  const versionIds = [...new Set(lines.map((l) => l.psalmVersionId))]
  const rows = await db.select().from(psalmVersions).where(inArray(psalmVersions.id, versionIds))
  const byId = new Map(rows.map((row) => [row.id, row]))

  const accepted: (typeof psalmLineSyllables.$inferInsert)[] = []
  let refused = 0
  let changed = 0
  for (const line of lines) {
    const version = byId.get(line.psalmVersionId)
    const structured = (version?.lyricsStructured as StructuredLyrics | null) ?? null
    const stanza = structured?.[line.stanzaIndex]
    const text = stanza?.lines?.[line.lineIndex]?.text
    if (!text) {
      refused += 1
      continue
    }
    const words = text.split(/\s+/).filter(Boolean)
    const division = normaliseDivision(line.division ?? [], words)
    if (!division) {
      refused += 1
      console.log(`  refused ${line.psalmNumber} ${line.stanzaIndex}:${line.lineIndex} — ${text}`)
      continue
    }
    if (line.expected && divisionSyllableCount(division) !== line.expected) changed += 1
    accepted.push({
      psalmVersionId: line.psalmVersionId,
      stanzaIndex: line.stanzaIndex,
      lineIndex: line.lineIndex,
      syllables: division,
      source: 'llm',
      model: parsed.model ?? MODEL,
    })
  }

  console.log(`${accepted.length} divisions accepted; ${refused} refused; ${changed} not the metre's count.`)
  if (dryRun) {
    console.log('Dry run: nothing written.')
    await client.end()
    return
  }
  await ensureLineSyllablesTable(db)
  await db
    .insert(psalmLineSyllables)
    .values(accepted)
    .onConflictDoUpdate({
      target: [
        psalmLineSyllables.psalmVersionId,
        psalmLineSyllables.stanzaIndex,
        psalmLineSyllables.lineIndex,
      ],
      set: {
        syllables: sql`excluded.syllables`,
        source: 'llm',
        model: parsed.model ?? MODEL,
        updatedAt: new Date(),
      },
    })
  console.log(`Wrote ${accepted.length} divisions to psalm_line_syllables.`)
  await client.end()
}

/**
 * The model's key, read from the OpenCode credential store.
 *
 * It is read at run time and never printed, never written to a file, and
 * never put on a command line.
 */
async function readModelKey(): Promise<string> {
  const dbPath = `${process.env.HOME}/.local/share/opencode/opencode.db`
  if (!existsSync(dbPath)) throw new Error(`No credential store at ${dbPath}.`)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (
      path: string,
      options?: { readOnly?: boolean },
    ) => {
      prepare(sql: string): { get(): { value?: string } | undefined }
      close(): void
    }
  }
  const store = new DatabaseSync(dbPath, { readOnly: true })
  try {
    const row = store
      .prepare(
        "select value from credential where active = 1 and integration_id = 'minimax' limit 1",
      )
      .get() as { value?: string } | undefined
    if (!row?.value) throw new Error('No active MiniMax credential.')
    const parsed = JSON.parse(row.value) as { key?: string }
    if (!parsed.key) throw new Error('The MiniMax credential holds no key.')
    return parsed.key
  } finally {
    store.close()
  }
}

/** The model's answer, with the code fence and any prose around it removed. */
function stripFences(text: string): string {
  const withoutThinking = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<think>[\s\S]*$/, '')
  const fenced = withoutThinking.match(/```(?:json)?\s*([\s\S]*?)```/)
  const body = fenced ? fenced[1]! : withoutThinking
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error(`No JSON in the answer: ${text.slice(0, 200)}`)
  return body.slice(start, end + 1)
}

function chunked<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
