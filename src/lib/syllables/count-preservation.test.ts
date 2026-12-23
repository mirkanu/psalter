// @vitest-environment node
/**
 * The count of the syllables under the notes.
 *
 * The whole point of the port is that the syllables a visitor reads under the
 * staff do not move: the number of syllables in a line is pinned by the
 * notes, so a syllable may not move onto a different note. The boundaries
 * inside a word may move — that is the improvement — but the count may not.
 *
 * The comparison runs over every line of the corpus, and checks the count
 * after the renderer has fitted the line to the number of notes its phrase
 * has, because that is the count that decides which syllable sits under
 * which note.
 */
import 'dotenv/config'
import { describe, it, expect } from 'vitest'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { isNotNull } from 'drizzle-orm'
import * as schema from '../../db/schema'
import { psalmVersions } from '../../db/schema'
import { expectedSyllablesByLine } from '../meter-syllable-shape'
import { forceMatchMeterShape } from '../force-match-meter-shape'
import { syllabifyForAbc } from './legacy'
import { countPreservingSplit } from './switch'

const tokens = (text: string) => text.split(/\s+/).filter(Boolean)

/**
 * The `w:` line the site draws today: the legacy splitter, applied twice,
 * exactly as the renderer used to apply it.
 */
const legacyWLine = (text: string) => syllabifyForAbc(syllabifyForAbc(text))

describe('the syllables under the notes', () => {
  it('keep the number the line has, on every line of the corpus', async () => {
    const client = postgres(process.env.DATABASE_URL!, { max: 1 })
    try {
      const db = drizzle(client, { schema })
      const rows = await db.select().from(psalmVersions).where(isNotNull(psalmVersions.lyricsStructured))

      const moved: string[] = []
      let lines = 0

      for (const row of rows) {
        for (const stanza of ((row.lyricsStructured as unknown[]) ?? [])) {
          for (const line of (stanza as { lines?: { text?: string }[] }).lines ?? []) {
            const text = line.text
            if (!text) continue
            lines += 1
            const legacy = tokens(legacyWLine(text)).length
            const ported = tokens(countPreservingSplit(text)).length
            if (legacy !== ported) moved.push(text)
          }
        }
      }

      expect(lines).toBeGreaterThan(8000)
      // The number of syllables in a line is the number the site drew before
      // the port: not one line of the corpus has a different number.
      expect([...new Set(moved)]).toEqual([])
    } finally {
      await client.end()
    }
  })

  it('keep their number under the notes, on every line of the corpus', async () => {
    const client = postgres(process.env.DATABASE_URL!, { max: 1 })
    try {
      const db = drizzle(client, { schema })
      const rows = await db.select().from(psalmVersions).where(isNotNull(psalmVersions.lyricsStructured))

      const moved: string[] = []
      let lines = 0

      for (const row of rows) {
        const shape = expectedSyllablesByLine(row.meter ?? null)
        if (!shape) continue
        for (const stanza of ((row.lyricsStructured as unknown[]) ?? [])) {
          for (const line of (stanza as { lines?: { text?: string }[] }).lines ?? []) {
            const text = line.text
            if (!text) continue
            lines += 1
            const legacy = tokens(legacyWLine(text))
            const ported = tokens(countPreservingSplit(text))
            for (const expected of shape) {
              const legacyFitted = forceMatchMeterShape([legacy], [expected]).fixed[0]!
              const portedFitted = forceMatchMeterShape([ported], [expected]).fixed[0]!
              if (legacyFitted.length !== portedFitted.length) {
                moved.push(text)
                break
              }
            }
          }
        }
      }

      expect(lines).toBeGreaterThan(8000)
      // Not one line of the corpus draws a different number of syllables
      // under the notes — not even the lines whose syllables do not add up
      // to their metre, where the site has to make up the difference.
      expect([...new Set(moved)]).toEqual([])
    } finally {
      await client.end()
    }
  })

  it('keep the same letters, in the same order', async () => {
    const client = postgres(process.env.DATABASE_URL!, { max: 1 })
    try {
      const db = drizzle(client, { schema })
      const rows = await db.select().from(psalmVersions).where(isNotNull(psalmVersions.lyricsStructured))

      const moved: string[] = []

      for (const row of rows) {
        const shape = expectedSyllablesByLine(row.meter ?? null)
        if (!shape) continue
        for (const stanza of ((row.lyricsStructured as unknown[]) ?? [])) {
          for (const line of (stanza as { lines?: { text?: string }[] }).lines ?? []) {
            const text = line.text
            if (!text) continue
            const legacy = tokens(legacyWLine(text)).map((token) => token.replace(/-/g, ''))
            const ported = tokens(countPreservingSplit(text)).map((token) => token.replace(/-/g, ''))
            if (legacy.join('') !== ported.join('')) moved.push(text)
          }
        }
      }

      // The letters of a line are the same, whatever the boundaries inside
      // its words: the port moves a boundary, it never changes a word.
      expect([...new Set(moved)]).toEqual([])
    } finally {
      await client.end()
    }
  })
})
