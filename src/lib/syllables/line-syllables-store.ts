/**
 * The sung syllables of a psalm's lines, read from the `psalm_line_syllables`
 * table.
 *
 * The table is the record of how the words are sung: the congregation's own
 * hand-setting, and the model's version of it. The automatic splitters (the
 * dictionary segmenter, and the metrical splitter ported from open-1650) both
 * divide ordinary English words in ways that are wrong under the notes, so the
 * table is what the site reads first.
 *
 * The unit is the LINE, not the word, because the metre counts a line: the
 * same word is sung differently in two lines of the same psalm. A word alone
 * cannot say how many syllables it has in a line that must have eight.
 *
 * The table is created on demand (`line-syllables-schema.ts`), because the
 * deploy path does not push the schema. A line with no division in the table
 * is divided by the automatic splitter instead.
 */
import { inArray } from 'drizzle-orm'
import { db } from '@/db'
import { psalmLineSyllables } from '@/db/schema'
import type { StructuredLyrics } from '@/lib/lyrics-structured'
import { ensureLineSyllablesTable } from '@/lib/syllables/line-syllables-schema'
import type { WordDivision } from '@/lib/syllables/division'

/** The divisions of a version's lines, keyed by `"<stanzaIndex>:<lineIndex>`. */
export type VersionDivisions = Map<string, WordDivision>

/** The key a line's division is stored under. */
export function lineKey(stanzaIndex: number, lineIndex: number): string {
  return `${stanzaIndex}:${lineIndex}`
}

/**
 * The divisions of the given psalm versions, keyed by version id.
 *
 * A version with no division in the table is simply absent from the result:
 * the caller falls back to the automatic splitter for its lines.
 */
export async function fetchLineDivisions(
  versionIds: number[],
): Promise<Map<number, VersionDivisions>> {
  const ids = [...new Set(versionIds.filter((id) => Number.isFinite(id)))]
  const result = new Map<number, VersionDivisions>()
  if (ids.length === 0) return result
  await ensureLineSyllablesTable(db)
  try {
    const rows = await db
      .select({
        psalmVersionId: psalmLineSyllables.psalmVersionId,
        stanzaIndex: psalmLineSyllables.stanzaIndex,
        lineIndex: psalmLineSyllables.lineIndex,
        syllables: psalmLineSyllables.syllables,
      })
      .from(psalmLineSyllables)
      .where(inArray(psalmLineSyllables.psalmVersionId, ids))
    for (const row of rows) {
      let divisions = result.get(row.psalmVersionId)
      if (!divisions) {
        divisions = new Map()
        result.set(row.psalmVersionId, divisions)
      }
      divisions.set(lineKey(row.stanzaIndex, row.lineIndex), row.syllables)
    }
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[line-syllables] could not read the table: ${message}`)
    return result
  }
}

/**
 * The stored divisions of one version's lines, put onto the lines themselves.
 *
 * The stored division is put on the line as `wordSyllables` — one entry per
 * word of the line — and the line's own `syllables` (the older hand-override)
 * is left alone. A line with no stored division is returned unchanged.
 *
 * This is a pure function: the same structured lyrics and the same stored
 * divisions always give the same result.
 */
export function applyStoredDivisions(
  structured: StructuredLyrics | null | undefined,
  divisions: VersionDivisions | null | undefined,
): StructuredLyrics | null {
  if (!structured || structured.length === 0) return structured ?? null
  if (!divisions || divisions.size === 0) return structured
  return structured.map((stanza, stanzaIndex) => {
    let changed = false
    const lines = stanza.lines.map((line, lineIndex) => {
      const division = divisions.get(lineKey(stanzaIndex, lineIndex))
      if (!division || division.length === 0) return line
      changed = true
      return { ...line, wordSyllables: division }
    })
    return changed ? { ...stanza, lines } : stanza
  })
}

/**
 * The stored divisions of every version of a psalm, put onto their lines.
 *
 * The versions come from a psalm detail query, so this is the one call the
 * read path makes: it hands the whole detail over and gets it back with the
 * stored divisions on the lines.
 */
export async function applyStoredDivisionsToVersions<
  T extends { id: number; lyricsStructured?: unknown },
>(versions: T[]): Promise<T[]> {
  if (versions.length === 0) return versions
  const divisions = await fetchLineDivisions(versions.map((v) => v.id))
  if (divisions.size === 0) return versions
  return versions.map((version) => ({
    ...version,
    lyricsStructured: applyStoredDivisions(
      (version.lyricsStructured as StructuredLyrics | null) ?? null,
      divisions.get(version.id),
    ),
  }))
}
