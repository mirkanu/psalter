#!/usr/bin/env npx tsx
/**
 * Compare a file of divisions with the operator's own hand-setting of Psalm 1.
 *
 * The hand-setting (`data/syllabification/hand-setting-psalm-1.txt`) is the
 * ground truth: it is how the congregation's precentors set the words, and it
 * fits the metre, CM 8.6.8.6, line for line. A division that does not match it
 * is a division to look at.
 *
 * The script writes nothing. It reports:
 *   - the lines that match the hand-setting, and the lines that do not;
 *   - the syllable count of each line, and the count the metre asks for.
 *
 * Usage:
 *   npx tsx scripts/check-against-hand-setting.ts divisions.json
 */
import { readFileSync } from 'node:fs'
import { divisionSyllableCount } from '../src/lib/syllables/division'

const HAND_SETTING = 'data/syllabification/hand-setting-psalm-1.txt'
const SHAPE = [8, 6, 8, 6]

interface Division {
  psalmNumber: string | null
  stanzaIndex: number
  lineIndex: number
  text: string
  expected: number | null
  count: number
  division: string[][]
}

/** A line as the hand-setting writes it: "per-fect bless-ed-ness,". */
function renderHandSetting(line: string): string {
  return line
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.includes('-') ? word : word))
    .join(' ')
}

/** A division as the hand-setting writes it: "per-fect bless-ed-ness,". */
function renderDivision(division: string[][]): string {
  return division
    .map((syllables) =>
      syllables.length === 0 ? '' : syllables.map((s) => s.replace(/-/g, '')).join('-'),
    )
    .join(' ')
    .trim()
}
/** The syllables of a hand-setting line, counted. */
function countHandSetting(line: string): number {
  return line
    .split(/\s+/)
    .filter(Boolean)
    .reduce((total, word) => total + word.split('-').filter(Boolean).length, 0)
}

function main() {
  const file = process.argv[2]
  if (!file) throw new Error('Pass the divisions file.')
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as { lines?: Division[] }
  const lines = (parsed.lines ?? []).filter((l) => l.psalmNumber === '1')
  lines.sort((a, b) => a.stanzaIndex - b.stanzaIndex || a.lineIndex - b.lineIndex)

  const handSetting = readFileSync(HAND_SETTING, 'utf8').trim().split('\n')
  let matched = 0
  let metreFit = 0
  let handSettingFit = 0

  handSetting.forEach((hand, index) => {
    const expected = SHAPE[index % SHAPE.length]!
    const handCount = countHandSetting(hand)
    if (handCount === expected) handSettingFit += 1
    const line = lines[index]
    if (!line) {
      console.log(`${index + 1}. (no division)`)
      return
    }
    const rendered = renderDivision(line.division)
    const same = rendered === renderHandSetting(hand)
    if (same) matched += 1
    if (line.count === expected) metreFit += 1
    if (same && line.count === expected) return
    console.log(`${index + 1}. expected ${expected}, count ${line.count}`)
    console.log(`   hand: ${hand}`)
    console.log(`   ours: ${rendered}`)
  })

  console.log('')
  console.log(`${matched}/${handSetting.length} lines match the hand-setting.`)
  console.log(`${metreFit}/${handSetting.length} lines have the metre's count.`)
  console.log(`The hand-setting itself has the metre's count on ${handSettingFit}/${handSetting.length} lines.`)
}

main()
