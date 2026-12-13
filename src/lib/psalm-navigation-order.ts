import { deriveVersionSlug, stripStar } from '@/lib/psalm-slugs'
import { resolveCanonicalVersion } from '@/lib/canonical-psalm-version'

/**
 * The prev/next ordering rule, as a pure function of the rows.
 *
 * It lives apart from `psalm-navigation.ts` (which is `server-only` and does
 * the database read) so that the rule itself can be tested without a
 * database and without a server runtime.
 *
 * Grouped by psalm, in the order the rows arrive. A psalm with versifications
 * contributes exactly one stop — its canonical versification, the recommended
 * one. A psalm without versifications contributes one stop per version, which
 * for Psalm 119 means all 22 of its verse-range sections.
 */

/** One row of `psalms LEFT JOIN psalm_versions`, as the ordering needs it. */
export interface PsalmNavRow {
  psalmId: number | null
  /** Null for a psalm with no versification rows at all. */
  versionId: number | null
  psalterNumber: string | null
}

export interface OrderedSlugs {
  ordered: string[]
  numericToCanonical: Map<number, string>
}

export function buildOrderedSlugsFromRows(rows: PsalmNavRow[]): OrderedSlugs {
  const byPsalm = new Map<number, PsalmNavRow[]>()
  for (const row of rows) {
    if (row.psalmId == null) continue
    const group = byPsalm.get(row.psalmId)
    if (group) group.push(row)
    else byPsalm.set(row.psalmId, [row])
  }

  const ordered: string[] = []
  const seen = new Set<string>()
  // For multi-version psalms, map the bare numeric id (e.g. 45) to its
  // canonical slug (e.g. "45b") so that landing on a backward-compat URL
  // still finds a position in the navigation order.
  const numericToCanonical = new Map<number, string>()

  for (const [psalmId, versions] of byPsalm) {
    const isMulti = versions.length > 1
    const canonical = resolveCanonicalVersion(
      versions.map((v) => ({ id: v.versionId as number, psalterNumber: v.psalterNumber })),
    )

    // A psalm with versifications contributes only its canonical one. A psalm
    // without them (a single psalm, or Psalm 119's sections) contributes all
    // of its versions.
    const chosen = canonical
      ? versions.filter((v) => v.versionId === canonical.id)
      : versions

    for (const row of chosen) {
      // A psalm with no versification row at all still gets a stop: its
      // bare number.
      const rawLabel =
        row.versionId == null
          ? String(psalmId)
          : deriveVersionSlug(psalmId, row.psalterNumber, isMulti)
      const slug = stripStar(rawLabel)
      if (seen.has(slug)) continue
      seen.add(slug)
      ordered.push(slug)
      if (isMulti && !numericToCanonical.has(psalmId)) {
        numericToCanonical.set(psalmId, slug)
      }
    }
  }

  return { ordered, numericToCanonical }
}

/**
 * The neighbours of a slug in the ordered list.
 *
 * A slug that is not a stop — the bare numeric form of a multi-version psalm
 * ("45"), or a versification that is not the canonical one ("45a") — resolves
 * to the psalm's canonical stop, so that a visitor on either of them steps to
 * the neighbouring *psalms* rather than to the other versification of the one
 * they are reading.
 */
export function getNeighborsFromOrdered(
  ordered: readonly string[],
  numericToCanonical: ReadonlyMap<number, string>,
  slug: string,
): { prev: string | null; next: string | null } {
  let idx = ordered.indexOf(slug)
  if (idx === -1) {
    // Backward-compat: bare numeric slug for a multi-version psalm, or a
    // versification that is not the canonical one.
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
