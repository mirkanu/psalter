import React from 'react'

/**
 * Extracts a short excerpt from text centred around the first occurrence of query.
 * Returns null if query is not found in text.
 */
export function buildSnippet(text: string | null, query: string, maxLen = 100): string | null {
  if (!text || !query) return null
  const lower = text.toLowerCase()
  const lowerQuery = query.toLowerCase()
  const idx = lower.indexOf(lowerQuery)
  if (idx === -1) return null
  const start = Math.max(0, idx - 30)
  const end = Math.min(text.length, start + maxLen)
  let excerpt = text.slice(start, end)
  if (start > 0) excerpt = '…' + excerpt
  if (end < text.length) excerpt = excerpt + '…'
  return excerpt
}

/**
 * Splits snippet around all case-insensitive occurrences of query and wraps
 * matches in <strong>. Uses RegExp test instead of string comparison to avoid
 * failures with gi flag edge cases.
 */
export function renderSnippet(snippet: string, query: string): React.ReactNode {
  if (!query) return React.createElement('span', null, snippet)
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = snippet.split(regex).filter(Boolean)
  const matchRegex = new RegExp(`^${escaped}$`, 'i')
  return React.createElement(
    React.Fragment,
    null,
    ...parts.map((part, i) =>
      matchRegex.test(part)
        ? React.createElement('strong', { key: i }, part)
        : React.createElement('span', { key: i }, part)
    )
  )
}

/**
 * A psalm match returned by the server's search endpoint.
 *
 * The listing's search asks the server for the matches that live deeper in a
 * psalm's text (issue #154) — the endpoint already searches the whole text,
 * the listing only searched the first line.
 */
export interface PsalmSearchHit {
  /** The psalm's id. */
  id: number
  /** The versification's id — the stable key for a row. */
  versionId?: number | null
  slug?: string | null
  firstLine?: string | null
  /** The text around the match. */
  snippet?: string | null
}

/**
 * Merge the listing's own matches with the server's full-text matches.
 *
 * The listing keeps its own matches first, in its own order: a word in the
 * first line is the better answer, and the first line is the better excerpt.
 * A server match for a versification the listing did not match is added
 * after them, carrying the server's snippet.
 *
 * Rows are matched by versification id, not by psalm id: a psalm with several
 * versifications must list the one that matched, and its slug depends on
 * whether the psalm is multi-version.
 */
export function mergePsalmSearchResults<
  T extends { id: number; versionId: number | null; snippet: string | null },
>(
  localRows: T[],
  hits: PsalmSearchHit[],
  rowsByVersionId: Map<number | null, T>,
): T[] {
  if (hits.length === 0) return localRows
  const merged = [...localRows]
  const seen = new Set(localRows.map((r) => r.versionId))
  for (const hit of hits) {
    const versionId = hit.versionId ?? null
    if (versionId === null) continue
    if (seen.has(versionId)) continue
    const row = rowsByVersionId.get(versionId)
    if (!row) continue
    seen.add(versionId)
    merged.push({ ...row, snippet: hit.snippet ?? null })
  }
  return merged
}
