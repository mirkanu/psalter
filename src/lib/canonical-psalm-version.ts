/**
 * The site's rule for resolving a psalm to one canonical versification.
 *
 * Thirteen of the 150 psalms are published in two versifications — two
 * different texts of the same psalm. Which one the Church recommends is
 * recorded in exactly one place: the free text of
 * `psalm_versions.psalter_number`, e.g. `"45 (Second Version, Recommended)"`.
 *
 * Nothing read that marker until now. Every surface that had to answer
 * "which versification of this psalm?" picked one by accident — usually the
 * lowest version id — and the accidents disagreed with each other. This
 * module is where the answer now lives, so that there is one of it.
 *
 * Psalm 119 is the case that keeps this honest. Its 22 rows are
 * **verse-range sections** of one psalm ("119:1-8 (1)"), not versifications,
 * and all 22 are legitimate navigation stops. A psalm only has a canonical
 * *versification* if it has versifications at all.
 *
 * The rule, in full:
 *
 *   1. A psalm with no versifications has no canonical versification.
 *   2. Among a psalm's versifications, the one marked `Recommended` is
 *      canonical.
 *   3. If none is marked, the one with the lowest version id is canonical.
 *      (No current psalm relies on this: all 13 have exactly one marker. The
 *      rule has to be total, though — a surface that resolved "nothing"
 *      would be worse than one that resolved the wrong thing.)
 *
 * `psalm_versions.psalter_number` is the source of truth for the marker.
 * `deriveVersionSlug()` in `psalm-slugs.ts` puts the same marker's `*` on
 * the label it renders; a test asserts the two agree.
 */

/** The word that marks a versification as the recommended one. */
export const RECOMMENDED_MARKER = 'Recommended'

/**
 * The same marker as a SQL pattern, for the queries that resolve a psalm
 * with `DISTINCT ON`. Bound as a parameter, never interpolated as SQL text.
 */
export const RECOMMENDED_LABEL_PATTERN = `%${RECOMMENDED_MARKER}%`

/** The minimum a version row needs for this module to reason about it. */
export interface PsalmVersionLike {
  id: number
  psalterNumber: string | null
}

/**
 * Is this versification the recommended one?
 *
 * "45 (Second Version, Recommended)" → true.
 * "45 (First Version)" → false.
 */
export function isRecommendedVersionLabel(
  psalterNumber: string | null | undefined,
): boolean {
  if (!psalterNumber) return false
  return psalterNumber.includes(RECOMMENDED_MARKER)
}

/**
 * Is this a Psalm 119 verse-range section ("119:1-8 (1)") rather than a
 * versification?
 *
 * Sections are not alternatives to each other — they are parts of one text —
 * so they are never resolved away.
 */
export function isVerseRangeSection(
  psalterNumber: string | null | undefined,
): boolean {
  if (!psalterNumber) return false
  return /^\d+:\d+-\d+/.test(psalterNumber.trim())
}

/**
 * Is this a versification label ("45 (First Version)")?
 *
 * The three label shapes in the data are a plain number ("23"), a
 * versification ("45 (First Version)"), and a verse-range section
 * ("119:1-8 (1)").
 */
export function isVersificationLabel(
  psalterNumber: string | null | undefined,
): boolean {
  if (!psalterNumber) return false
  return psalterNumber.includes('Version')
}

/**
 * The canonical versification of a psalm, or null when the psalm has none.
 *
 * Only versifications are considered: a psalm whose rows are all verse-range
 * sections (Psalm 119) has no canonical versification, and each of its
 * sections stands on its own.
 */
export function resolveCanonicalVersion<T extends PsalmVersionLike>(
  versions: readonly T[],
): T | null {
  const versifications = versions.filter((v) => isVersificationLabel(v.psalterNumber))
  if (versifications.length === 0) return null

  const recommended = versifications.filter((v) =>
    isRecommendedVersionLabel(v.psalterNumber),
  )
  const pool = recommended.length > 0 ? recommended : versifications

  let canonical = pool[0]
  for (const version of pool) {
    if (version.id < canonical.id) canonical = version
  }
  return canonical
}

/** What a psalm URL says about which versification the visitor asked for. */
export interface VersionSlugSelector {
  /** The psalm's id, for the Psalm 119 range form. */
  psalmId: number
  /** "a" or "b" — the first or second versification. */
  versionLetter?: 'a' | 'b'
  /** A Psalm 119 verse range, e.g. "1-8". */
  verseRange?: string
}

/**
 * The versification a psalm URL resolves to.
 *
 * An explicit versification in the URL wins — `/psalms/45a` is the First
 * Version whatever the recommendation says. A URL with no versification in it
 * (`/psalms/45`, the URL a visitor types or an outside link points at)
 * resolves to the **canonical** versification, which used to be the first
 * version by id and is for half the multi-version psalms the wrong text.
 *
 * Psalm 119's range slugs (`/psalms/119-1-8`) resolve to that section.
 */
export function resolveVersionForSlug<T extends PsalmVersionLike>(
  versions: readonly T[],
  selector: VersionSlugSelector,
): T | null {
  const sorted = [...versions].sort((a, b) => a.id - b.id)
  const first = sorted[0] ?? null

  if (selector.versionLetter === 'a') {
    return (
      versions.find((v) => v.psalterNumber?.includes('First')) ??
      first
    )
  }
  if (selector.versionLetter === 'b') {
    return (
      versions.find((v) => v.psalterNumber?.includes('Second')) ??
      sorted[1] ??
      first
    )
  }
  if (selector.verseRange) {
    return (
      versions.find((v) =>
        v.psalterNumber?.includes(`${selector.psalmId}:${selector.verseRange}`),
      ) ?? first
    )
  }

  return resolveCanonicalVersion(sorted) ?? first
}
