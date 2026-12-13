import { describe, it, expect } from 'vitest'
import { db } from '@/db'
import { sql } from 'drizzle-orm'
import { fetchMessianicPsalms, fetchPsalmsByAuthor } from './explore'
import { psalms, psalmVersions } from '@/db/schema'
import { eq } from 'drizzle-orm'
import {
  RECOMMENDED_LABEL_PATTERN,
  VERSIFICATION_LABEL_PATTERN,
  resolveCanonicalVersion,
} from '@/lib/canonical-psalm-version'

/**
 * The explore surfaces present one entry per psalm, and that entry has to be
 * the psalm's canonical versification — the recommended one. These tests
 * assert that against the live database, because the bug was a query that
 * looked right and returned the wrong text.
 */

describe('the explore surfaces show the canonical versification', () => {
  it('/explore/messianic lists Psalm 45 with the recommended first line and meter', async () => {
    const rows = await fetchMessianicPsalms()
    const psalm45 = rows.find((r) => r.psalmId === 45)
    expect(psalm45).toBeDefined()
    expect(psalm45?.firstLine).toBe('My heart inditing is...')
    expect(psalm45?.meter).toBe('SM')
  })

  it('the listing by author agrees with the messianic listing', async () => {
    const rows = await fetchPsalmsByAuthor('Sons of Korah')
    const psalm45 = rows.find((r) => r.id === 45)
    expect(psalm45).toBeDefined()
    expect(psalm45?.firstLine).toBe('My heart inditing is...')
    expect(psalm45?.meter).toBe('SM')
  })

  it('every row in the messianic listing is its psalm\'s canonical versification', async () => {
    const rows = await fetchMessianicPsalms()
    const canonical = await canonicalVersifications()

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      const expected = canonical.get(row.psalmId)
      expect(expected, `psalm ${row.psalmId} is missing from the canonical map`).toBeDefined()
      expect(row.firstLine, `psalm ${row.psalmId}`).toBe(expected?.firstLine)
      expect(row.meter, `psalm ${row.psalmId}`).toBe(expected?.meter)
    }
  })

  it('every row in the listing by author is its psalm\'s canonical versification', async () => {
    const rows = await fetchPsalmsByAuthor('David')
    const canonical = await canonicalVersifications()

    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      const expected = canonical.get(row.id)
      expect(expected, `psalm ${row.id} is missing from the canonical map`).toBeDefined()
      expect(row.firstLine, `psalm ${row.id}`).toBe(expected?.firstLine)
      expect(row.meter, `psalm ${row.id}`).toBe(expected?.meter)
    }
  })
})

/** The canonical first line and meter of every psalm, straight from the data. */
async function canonicalVersifications() {
  const rows = await db
    .select({
      psalmId: psalmVersions.psalmId,
      versionId: psalmVersions.id,
      psalterNumber: psalmVersions.psalterNumber,
      firstLine: psalmVersions.firstLine,
      meter: psalmVersions.meter,
    })
    .from(psalmVersions)
    .orderBy(psalmVersions.psalmId, psalmVersions.id)

  const byPsalm = new Map<
    number,
    { id: number; psalterNumber: string | null; firstLine: string | null; meter: string | null }[]
  >()
  for (const row of rows) {
    if (row.psalmId == null) continue
    const group = byPsalm.get(row.psalmId)
    const version = {
      id: row.versionId,
      psalterNumber: row.psalterNumber,
      firstLine: row.firstLine,
      meter: row.meter,
    }
    if (group) group.push(version)
    else byPsalm.set(row.psalmId, [version])
  }

  const map = new Map<number, { firstLine: string | null; meter: string | null }>()
  for (const [psalmId, versions] of byPsalm) {
    const canonical = resolveCanonicalVersion(versions)
    const chosen = canonical ?? versions[0]
    map.set(psalmId, { firstLine: chosen.firstLine, meter: chosen.meter })
  }
  return map
}

describe('the data the rule depends on', () => {
  it('every multi-version psalm has exactly one recommended versification', async () => {
    const rows = await db
      .select({
        psalmId: psalmVersions.psalmId,
        versionId: psalmVersions.id,
        psalterNumber: psalmVersions.psalterNumber,
      })
      .from(psalmVersions)
      .orderBy(psalmVersions.psalmId, psalmVersions.id)

    const byPsalm = new Map<number, { id: number; psalterNumber: string | null }[]>()
    for (const row of rows) {
      if (row.psalmId == null) continue
      const group = byPsalm.get(row.psalmId)
      if (group) group.push({ id: row.versionId, psalterNumber: row.psalterNumber })
      else byPsalm.set(row.psalmId, [{ id: row.versionId, psalterNumber: row.psalterNumber }])
    }

    const multi = [...byPsalm.entries()].filter(([, versions]) => versions.length > 1)
    // 13 psalms with two versifications, plus Psalm 119 with 22 sections.
    expect(multi).toHaveLength(14)

    const versificationPsalms = multi.filter(([, versions]) =>
      versions.some((v) => v.psalterNumber?.includes('Version')),
    )
    expect(versificationPsalms).toHaveLength(13)

    for (const [psalmId, versions] of versificationPsalms) {
      const recommended = versions.filter((v) => v.psalterNumber?.includes('Recommended'))
      expect(
        recommended.length,
        `psalm ${psalmId} has ${recommended.length} recommended versifications`,
      ).toBe(1)
      // And the rule must agree that this is the canonical one.
      expect(resolveCanonicalVersion(versions)?.id).toBe(recommended[0].id)
    }
  })

  it('Psalm 119 is a verse-range psalm, not a versification psalm', async () => {
    const rows = await db
      .select({ psalterNumber: psalmVersions.psalterNumber })
      .from(psalmVersions)
      .where(eq(psalmVersions.psalmId, 119))

    expect(rows).toHaveLength(22)
    for (const row of rows) {
      expect(row.psalterNumber).toMatch(/^119:\d+-\d+/)
    }
  })

  it('Psalm 45 has two versifications and one of them is recommended', async () => {
    const rows = await db
      .select({ psalterNumber: psalmVersions.psalterNumber, meter: psalmVersions.meter })
      .from(psalmVersions)
      .where(eq(psalmVersions.psalmId, 45))

    expect(rows).toHaveLength(2)
    const recommended = rows.find((r) => r.psalterNumber?.includes('Recommended'))
    expect(recommended?.psalterNumber).toBe('45 (Second Version, Recommended)')
    expect(recommended?.meter).toBe('SM')
  })
})

describe('the SQL ordering and the TypeScript rule are the same rule', () => {
  // The explore queries express the rule in SQL; the module expresses it in
  // TypeScript. They must never disagree — that is what "one rule, in one
  // module" means in practice.
  it('picks the same versification for every psalm in the book', async () => {
    const sqlRows = await db.execute(sql`
      SELECT DISTINCT ON (p.id)
        p.id AS "psalmId",
        pv.id AS "versionId",
        pv.psalter_number AS "psalterNumber"
      FROM psalms p
      LEFT JOIN psalm_versions pv ON pv.psalm_id = p.id
      ORDER BY p.id,
        (pv.psalter_number LIKE ${VERSIFICATION_LABEL_PATTERN}) DESC NULLS LAST,
        (pv.psalter_number LIKE ${RECOMMENDED_LABEL_PATTERN}) DESC NULLS LAST,
        pv.id
    `)

    const all = await db
      .select({
        psalmId: psalmVersions.psalmId,
        versionId: psalmVersions.id,
        psalterNumber: psalmVersions.psalterNumber,
      })
      .from(psalmVersions)
      .orderBy(psalmVersions.psalmId, psalmVersions.id)

    const byPsalm = new Map<
      number,
      { id: number; psalterNumber: string | null }[]
    >()
    for (const row of all) {
      if (row.psalmId == null) continue
      const group = byPsalm.get(row.psalmId)
      const version = { id: row.versionId, psalterNumber: row.psalterNumber }
      if (group) group.push(version)
      else byPsalm.set(row.psalmId, [version])
    }

    const sqlChoice = new Map<number, number>()
    for (const row of sqlRows as unknown as Array<{
      psalmId: number
      versionId: number | null
    }>) {
      sqlChoice.set(row.psalmId, row.versionId as number)
    }

    expect(sqlChoice.size).toBe(byPsalm.size)

    for (const [psalmId, versions] of byPsalm) {
      const canonical = resolveCanonicalVersion(versions)
      if (!canonical) {
        // No versifications: the SQL keeps the lowest version id.
        const lowest = versions.reduce((a, b) => (b.id < a.id ? b : a))
        expect(sqlChoice.get(psalmId)).toBe(lowest.id)
        continue
      }
      expect(
        sqlChoice.get(psalmId),
        `psalm ${psalmId}: SQL chose ${sqlChoice.get(psalmId)}, the rule chose ${canonical.id}`,
      ).toBe(canonical.id)
    }
  })
})
