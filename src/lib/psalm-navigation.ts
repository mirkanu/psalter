import 'server-only'
import { db } from '@/db'
import { psalms, psalmVersions } from '@/db/schema'
import { asc, eq } from 'drizzle-orm'
import { buildOrderedSlugsFromRows } from '@/lib/psalm-navigation-order'

/**
 * Builds the canonical ordered list of psalm slugs used for prev/next navigation.
 *
 * Mirrors the data source and ordering of `generateStaticParams` in
 * `src/app/psalms/[id]/page.tsx`, with one difference: for multi-version psalms
 * we keep ONLY the versioned slug (e.g. "45b") and EXCLUDE the bare numeric
 * backward-compat slug ("45"). This way arrow-key/prev-next stepping walks the
 * canonical versioned slugs only. The bare numeric slug still RESOLVES via the
 * static-params backward-compat path; if a user lands on `/psalms/45`, we still
 * locate it in the canonical list and return correct neighbors.
 *
 * "Canonical" here is the psalm's **canonical versification**: of the two
 * texts of Psalm 45, the recommended one ("45b") is the stop, and the other
 * ("45a") is not a stop in the sequence at all. It stays reachable by its own
 * URL and stays in the psalm listing. See `src/lib/canonical-psalm-version.ts`
 * for the rule, and `src/lib/psalm-navigation-order.ts` for the ordering
 * itself, which is a pure function of the rows.
 *
 * Psalm 119's 22 rows are verse-range sections of one psalm, not
 * versifications, so all 22 remain stops.
 */

let cachedOrderedSlugs: string[] | null = null
let cachedNumericToCanonical: Map<number, string> | null = null

async function buildOrderedSlugs(): Promise<{
  ordered: string[]
  numericToCanonical: Map<number, string>
}> {
  if (cachedOrderedSlugs && cachedNumericToCanonical) {
    return { ordered: cachedOrderedSlugs, numericToCanonical: cachedNumericToCanonical }
  }

  const rows = await db
    .select({
      psalmId: psalms.id,
      versionId: psalmVersions.id,
      psalterNumber: psalmVersions.psalterNumber,
    })
    .from(psalms)
    .leftJoin(psalmVersions, eq(psalmVersions.psalmId, psalms.id))
    .orderBy(asc(psalms.id), asc(psalmVersions.id))

  const { ordered, numericToCanonical } = buildOrderedSlugsFromRows(rows)

  cachedOrderedSlugs = ordered
  cachedNumericToCanonical = numericToCanonical
  return { ordered, numericToCanonical }
}

export async function getPsalmNeighbors(
  slug: string,
): Promise<{ prev: string | null; next: string | null }> {
  const { ordered, numericToCanonical } = await buildOrderedSlugs()

  let idx = ordered.indexOf(slug)
  if (idx === -1) {
    // Backward-compat: bare numeric slug for a multi-version psalm
    const asNum = parseInt(slug, 10)
    if (Number.isFinite(asNum)) {
      const canonical = numericToCanonical.get(asNum)
      if (canonical) idx = ordered.indexOf(canonical)
    }
  }
  if (idx === -1) return { prev: null, next: null }

  return {
    prev: idx > 0 ? ordered[idx - 1] : null,
    next: idx < ordered.length - 1 ? ordered[idx + 1] : null,
  }
}
