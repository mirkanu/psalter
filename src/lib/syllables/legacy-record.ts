/**
 * The permanent record of the syllabification the site used before the
 * ported splitter — read back without the splitter that produced it.
 *
 * The record is `data/syllabification/legacy-word-splits.json`: a table of
 * "word -> split" for every distinct word in the psalm corpus, taken from the
 * splitter that was in use (see `scripts/snapshot-legacy-syllabification.ts`).
 *
 * The current splitter splits each word on its own, so the whole of its
 * output is a function of the word. That is what makes the record complete:
 * a line's split is the per-word splits joined with a space, and nothing else
 * is needed to rebuild it — not the old code, not the old library.
 */

/** A table of "word -> the split the legacy splitter gave it". */
export type LegacyWordSplits = Record<string, string>

/** The path of the committed record, relative to the repository root. */
export const LEGACY_RECORD_PATH = 'data/syllabification/legacy-word-splits.json'

/**
 * Rebuild a line's legacy split from the record alone.
 *
 * A word with no syllables (an elided "th'") is dropped, exactly as the
 * legacy splitter dropped it. A word that is not in the record is an error:
 * the record is meant to cover the whole corpus, and a silent drop would
 * hide an incomplete record.
 *
 * @throws if a word in the line is not in the record.
 */
export function legacySplitOfLine(line: string, record: LegacyWordSplits): string {
  const words = line.split(/\s+/).filter(Boolean)
  const parts: string[] = []
  for (const word of words) {
    const split = record[word]
    if (split === undefined) {
      throw new Error(`No recorded legacy split for the word ${JSON.stringify(word)}`)
    }
    if (split) parts.push(split)
  }
  return parts.join(' ')
}

/**
 * The shape of the committed record file.
 */
export interface LegacySyllabificationRecord {
  generated_at: string
  splitter: string
  note: string
  corpus: {
    psalm_versions: number
    lines: number
    distinct_words: number
  }
  words: LegacyWordSplits
}

/**
 * Read the committed record from disk.
 *
 * Server-side and test use only — it reads a file, so it must not reach the
 * browser bundle.
 */
export function loadLegacySyllabificationRecord(
  path: string,
): LegacySyllabificationRecord {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require('node:fs') as typeof import('node:fs')
  const raw = readFileSync(path, 'utf8')
  return JSON.parse(raw) as LegacySyllabificationRecord
}
