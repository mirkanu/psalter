/**
 * Stanza selections: parsing, formatting and resolving. Pure module — no DOM,
 * no DB, no React.
 *
 * A **selection** is a set of stanza indices within one psalm version, counted
 * from 1. The index refers to that version's own stanzas, so the same index
 * means different stanzas in different psalm versions.
 *
 * A selection is carried in the URL as `?stanzas=2,5`. It is never stored
 * against a psalm: a selection belongs to the visit, and the URL is what makes
 * it shareable and reload-safe.
 *
 * A **Bible-verse range** is an *input* to a selection, not the selection
 * itself. It resolves to the stanzas that carry any verse in it — and because a
 * stanza is the smallest unit a selection may name, a range that falls inside
 * a stanza selects the whole of that stanza.
 *
 * The precenting set's stored `verse_range` goes through the same resolver as
 * the selector's typed field, so the interpretation a visitor sees under the
 * field is exactly what the precenting set will show.
 */
import type { StanzaLabel } from './stanza-verse-labels'
import type { StructuredLyrics } from './lyrics-structured'

/** The query parameter a selection is carried in. */
export const STANZA_PARAM = 'stanzas'

/**
 * The query parameter a selection may be carried as a verse range.
 *
 * `?verses=1-6` is an input to the selection, not a second kind of it: the
 * range is resolved to the stanzas it covers, and what is in force is still a
 * set of stanza indices. The daily reading plan uses it — the plan knows the
 * day's verses, and the psalm's own text says which stanzas those are.
 */
export const VERSE_RANGE_PARAM = 'verses'

/** The label shown when nothing is selected. */
export const ALL_VERSES_LABEL = 'all vv.'

/**
 * Parses a `?stanzas=` value into a set of 1-based stanza indices.
 *
 * Returns `null` for a value that is not a selection at all — an empty value,
 * or something that is not a comma-separated list of numbers. A value that
 * names an index outside the psalm's stanzas is kept, and dropped later by
 * whoever applies it, rather than rejected here: the count of stanzas is not
 * always known by the parser.
 */
export function parseStanzaParam(value: string | null | undefined): number[] | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null

  const parts = trimmed.split(',').map((p) => p.trim())
  if (parts.some((p) => p === '' || !/^\d+$/.test(p))) return null

  const indices = parts.map((p) => parseInt(p, 10)).filter((n) => n >= 1)
  if (indices.length === 0) return null

  // De-duplicate, preserving ascending order.
  return Array.from(new Set(indices)).sort((a, b) => a - b)
}

/**
 * Formats a set of stanza indices into a `?stanzas=` value.
 *
 * An empty selection formats as the empty string, which reads as "no selection".
 */
export function formatStanzaParam(indices: number[] | null | undefined): string {
  if (!indices || indices.length === 0) return ''
  return Array.from(new Set(indices)).sort((a, b) => a - b).join(',')
}

/**
 * A parsed Bible-verse range, or the reason it could not be parsed.
 */
export type VerseRangeParse =
  | { ok: true; start: number; end: number }
  | { ok: false; reason: 'not-a-range' | 'no-such-verses' }

/** One range of verses: `start` to `end`, inclusive. */
export interface VerseRange {
  start: number
  end: number
}

/**
 * A parsed list of Bible-verse ranges, or the reason it could not be parsed.
 */
export type VerseRangesParse =
  | { ok: true; ranges: VerseRange[] }
  | { ok: false; reason: 'not-a-range' | 'no-such-verses' }

const RANGE_RE = /^\s*(\d+)\s*[-–—]\s*(\d+)\s*$/

/**
 * Parses a typed Bible-verse range.
 *
 * A range is two numbers separated by a dash, or a single number for a range of
 * one verse. `1-6` and `3` are ranges; `6-1` is not (it is written the wrong
 * way round), and neither is anything that is not a number.
 */
export function parseVerseRange(input: string | null | undefined): VerseRangeParse {
  const trimmed = (input ?? '').trim()
  if (!trimmed) return { ok: false, reason: 'not-a-range' }

  const m = trimmed.match(RANGE_RE)
  if (m) {
    const start = parseInt(m[1]!, 10)
    const end = parseInt(m[2]!, 10)
    if (start < 1 || end < start) return { ok: false, reason: 'not-a-range' }
    return { ok: true, start, end }
  }

  const single = trimmed.match(/^(\d+)$/)
  if (single) {
    const verse = parseInt(single[1]!, 10)
    if (verse < 1) return { ok: false, reason: 'not-a-range' }
    return { ok: true, start: verse, end: verse }
  }

  return { ok: false, reason: 'not-a-range' }
}

/**
 * Parses a typed list of Bible-verse ranges.
 *
 * A list is ranges separated by commas: `1-3, 5` is verses 1 to 3 and verse 5.
 * Each part is a range in its own right — two numbers separated by a dash, or
 * a single number. An empty part, or a part that is not a range, makes the
 * whole list not a range.
 *
 * The comma is there because the field's keypad is a numeric one, and a
 * numeric keypad has no dash either — so the field offers both characters as
 * buttons of its own, and a list is the other thing a comma can mean.
 */
export function parseVerseRanges(input: string | null | undefined): VerseRangesParse {
  const trimmed = (input ?? '').trim()
  if (!trimmed) return { ok: false, reason: 'not-a-range' }

  const parts = trimmed.split(',').map((p) => p.trim())
  if (parts.some((p) => p === '')) return { ok: false, reason: 'not-a-range' }

  const ranges: VerseRange[] = []
  for (const part of parts) {
    const parsed = parseVerseRange(part)
    if (!parsed.ok) return { ok: false, reason: 'not-a-range' }
    ranges.push({ start: parsed.start, end: parsed.end })
  }

  return { ok: true, ranges }
}

/**
 * The Bible verses a psalm version carries, across all of its stanzas.
 */
export function versesInLabels(labels: StanzaLabel[]): number[] {
  const verses = new Set<number>()
  for (const label of labels) {
    for (const span of label.spans) verses.add(span.verse)
  }
  return Array.from(verses).sort((a, b) => a - b)
}

/**
 * Resolves a typed Bible-verse range to the stanzas it covers.
 *
 * A stanza is selected when it carries any verse in the range. A range that
 * names no verse in the psalm resolves to nothing — never to everything, and
 * never silently to nothing without saying so.
 *
 * A list of ranges (`1-3, 5`) resolves to the union of what each range
 * covers.
 */
export function resolveVerseRangeToStanzas(
  range: string | null | undefined,
  labels: StanzaLabel[],
): { ok: true; stanzas: number[]; verses: number[] } | { ok: false; reason: 'not-a-range' | 'no-such-verses' } {
  const parsed = parseVerseRanges(range)
  if (!parsed.ok) return { ok: false, reason: parsed.reason }

  const available = versesInLabels(labels)
  const inRange = available.filter((v) =>
    parsed.ranges.some((r) => v >= r.start && v <= r.end),
  )
  if (inRange.length === 0) return { ok: false, reason: 'no-such-verses' }

  const stanzas = labels
    .filter((label) =>
      label.spans.some((span) =>
        parsed.ranges.some((r) => span.verse >= r.start && span.verse <= r.end),
      ),
    )
    .map((label) => label.index)

  return { ok: true, stanzas, verses: inRange }
}

/**
 * Drops the indices of a selection that no longer exist in a psalm version.
 *
 * A selection is a set of indices into a version's stanzas. If the lyrics
 * change and the version has fewer stanzas, the indices that no longer exist
 * are dropped rather than being an error.
 */
export function pruneStanzaIndices(indices: number[] | null | undefined, labels: StanzaLabel[]): number[] {
  if (!indices || indices.length === 0) return []
  const max = labels.length
  return indices.filter((n) => n >= 1 && n <= max)
}

/**
 * The verse range a set of selected stanzas covers, as a label for the top bar.
 *
 * A selection of one stanza reads as that stanza's own label (`v. 1a`). A
 * selection of several reads as the range from the first selected stanza's
 * first verse to the last selected stanza's last verse (`vv. 1-6`).
 *
 * A selection of nothing reads as `all vv.`.
 */
export function describeSelection(indices: number[] | null | undefined, labels: StanzaLabel[]): string {
  const selected = pruneStanzaIndices(indices, labels)
  if (selected.length === 0) return ALL_VERSES_LABEL

  const chosen = labels.filter((l) => selected.includes(l.index))
  if (chosen.length === 0) return ALL_VERSES_LABEL
  if (chosen.length === 1) return chosen[0]!.label

  const first = chosen[0]!
  const last = chosen[chosen.length - 1]!
  return `vv. ${first.firstVerse}-${last.lastVerse}`
}

/** A selection resolved against a psalm version's stanzas. */
export interface ResolvedSelection {
  /** The 1-based indices of the selected stanzas, ascending. Empty = no selection. */
  indices: number[]
  /** The labels of the selected stanzas, in the psalm's order. */
  labels: StanzaLabel[]
  /** The description the top bar shows. */
  description: string
  /** Whether a selection is in force. */
  hasSelection: boolean
  /** Where the selection came from — the URL, or a precenting set item. */
  source: 'url' | 'verse-range' | 'none'
}

/**
 * Resolves the selection in force on a psalm page.
 *
 * The URL's `?stanzas=` wins when it holds a selection — it is the visitor's
 * own explicit choice. Otherwise a precenting set item's verse range is
 * resolved to the stanzas it covers. Otherwise there is no selection and every
 * stanza is shown.
 *
 * A selection whose indices no longer exist in this version — the lyrics
 * changed and the psalm has fewer stanzas now — is pruned to what is there,
 * rather than being an error.
 */
export function resolveSelection(options: {
  labels: StanzaLabel[]
  paramValue?: string | null
  verseRange?: string | null
}): ResolvedSelection {
  const { labels, paramValue, verseRange } = options

  const fromUrl = parseStanzaParam(paramValue)
  if (fromUrl) {
    const indices = pruneStanzaIndices(fromUrl, labels)
    return {
      indices,
      labels: labels.filter((l) => indices.includes(l.index)),
      description: describeSelection(indices, labels),
      hasSelection: indices.length > 0,
      source: 'url',
    }
  }

  if (verseRange) {
    const resolved = resolveVerseRangeToStanzas(verseRange, labels)
    if (resolved.ok) {
      const indices = pruneStanzaIndices(resolved.stanzas, labels)
      return {
        indices,
        labels: labels.filter((l) => indices.includes(l.index)),
        description: describeSelection(indices, labels),
        hasSelection: indices.length > 0,
        source: 'verse-range',
      }
    }
  }

  return {
    indices: [],
    labels: [],
    description: ALL_VERSES_LABEL,
    hasSelection: false,
    source: 'none',
  }
}

/**
 * The stanzas a selection leaves in.
 *
 * The stanzas keep their own `index`, so a filtered stanza still knows which
 * stanza of the psalm it is — the numbering a visitor sees in the selector
 * stays the numbering of the whole psalm.
 */
export function filterStanzasBySelection(
  stanzas: StructuredLyrics,
  indices: number[] | null | undefined,
): StructuredLyrics {
  if (!indices || indices.length === 0) return stanzas
  const selected = new Set(indices)
  return stanzas.filter((stanza) => selected.has(stanza.index + 1))
}
