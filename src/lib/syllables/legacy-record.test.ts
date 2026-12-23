import { describe, it, expect, beforeAll } from 'vitest'
import { join } from 'node:path'
import { sql } from '@/db'
import { drizzle } from 'drizzle-orm/postgres-js'
import { eq } from 'drizzle-orm'
import * as schema from '@/db/schema'
import { syllabifyForAbc } from '../lyrics'
import {
  legacySplitOfLine,
  loadLegacySyllabificationRecord,
  LEGACY_RECORD_PATH,
} from './legacy-record'

const ROOT = join(__dirname, '..', '..', '..')
const record = loadLegacySyllabificationRecord(join(ROOT, LEGACY_RECORD_PATH)).words

/**
 * The lines of Psalm 23 and both versions of Psalm 148, read from the same
 * `psalm_versions.lyrics_structured` the record was taken from.
 */
let lines: Array<{ label: string; text: string }> = []

beforeAll(async () => {
  const db = drizzle({ client: sql, schema })
  const rows = await db
    .select({
      psalterNumber: schema.psalmVersions.psalterNumber,
      psalmNumber: schema.psalms.id,
      lyrics: schema.psalmVersions.lyricsStructured,
    })
    .from(schema.psalmVersions)
    .innerJoin(schema.psalms, eq(schema.psalmVersions.psalmId, schema.psalms.id))

  lines = rows
    .filter((r) => r.psalmNumber === 23 || r.psalmNumber === 148)
    .flatMap((r) =>
      (r.lyrics ?? []).flatMap((stanza) =>
        (stanza.lines ?? []).map((line) => ({
          label: `Psalm ${r.psalmNumber}${r.psalterNumber ? ` ${r.psalterNumber}` : ''}`,
          text: line.text,
        })),
      ),
    )
})

describe('the permanent record of the legacy syllabification', () => {
  it('the record is present and covers a corpus', () => {
    expect(Object.keys(record).length).toBeGreaterThan(1000)
  })

  it('Psalm 23 and both versions of Psalm 148 are read', () => {
    const labels = new Set(lines.map((l) => l.label))
    expect(labels.size).toBe(3)
    expect(lines.length).toBeGreaterThan(20)
  })

  it('reproduces the legacy split of every one of those lines, from the record alone', () => {
    for (const line of lines) {
      // The record alone: no legacy code, no legacy library.
      expect(legacySplitOfLine(line.text, record)).toBe(syllabifyForAbc(line.text))
    }
  })

  it('every word of those lines is in the record', () => {
    for (const line of lines) {
      for (const word of line.text.split(/\s+/).filter(Boolean)) {
        expect(Object.prototype.hasOwnProperty.call(record, word)).toBe(true)
      }
    }
  })
})
