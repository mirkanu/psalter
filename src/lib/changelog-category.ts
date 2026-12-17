/**
 * changelog-category — how much of a post a visitor sees without asking.
 *
 * 'major' — the description is always shown in full.
 * 'minor' — the description is folded away behind a "Show more".
 *
 * Major is the default: a folded description might hide something, while a
 * long one is merely long. So a post written without choosing is shown in
 * full.
 */

export const CHANGELOG_CATEGORIES = ['major', 'minor'] as const

export type ChangelogCategory = (typeof CHANGELOG_CATEGORIES)[number]

export const DEFAULT_CHANGELOG_CATEGORY: ChangelogCategory = 'major'

/**
 * The category a value names, or null when it names none.
 *
 * The comparison is case-insensitive, so "Major" and "major" are the same
 * mark — but an empty value is no mark at all, which the caller reads as
 * "leave it as it is".
 */
export function parseChangelogCategory(value: unknown): ChangelogCategory | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().toLowerCase()
  if (!trimmed) return null
  return (CHANGELOG_CATEGORIES as readonly string[]).includes(trimmed)
    ? (trimmed as ChangelogCategory)
    : null
}
