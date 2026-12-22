/**
 * Stanza → Bible-verse labels. Pure module — no DOM, no DB, no React.
 *
 * A **stanza** is a metrical unit (one CM stanza is 8.6.8.6); a **Bible verse**
 * is a scripture division. The two are independent and N-to-N: a verse may begin
 * mid-stanza and may run past the end of one into the next. That relationship is
 * `docs/research/scottish-psalter-structure.md` §3, and it is why this module
 * exists rather than a stored label.
 *
 * This module derives, for each stanza, the range of Bible verses it carries:
 *
 *   Psalm 1 (CM, six stanzas, verse refs on lines 1,3,1,2,1,2):
 *     v. 1a   vv. 1b-2   v. 3a   vv. 3b-4   v. 5a   vv. 5b-6
 *
 * The rule:
 *   - A verse that runs past the end of its stanza is split into lettered
 *     parts, counting from `a`. The letter names the *part* of the verse the
 *     stanza carries, so `1a` is the first part and `1b` the second.
 *   - A stanza that carries the whole of a single verse is labelled with that
 *     verse's number alone.
 *   - A stanza that carries more than one verse is labelled with the range it
 *     carries, from its first verse to its last.
 *
 * Labels are derived, never stored: nothing here writes to the database, and
 * the labels cannot drift from the lyrics they describe.
 *
 * This module imports only the *types* of `lyrics-structured.ts` and never
 * modifies that file, per that file's own rule and the project's binding rule
 * on `docs/research/lyric-to-note-alignment.md`.
 */
import type { StructuredLyrics } from './lyrics-structured'

/** The verses one stanza carries, with the lettered part of each verse. */
export interface StanzaVerseSpan {
  /** The Bible verse number. */
  verse: number
  /**
   * The part of that verse this stanza carries — `a` for the first stanza the
   * verse runs through, `b` for the second, and so on. `null` when the whole
   * verse falls inside this stanza.
   */
  part: string | null
}

/** A stanza's label, and the spans it is made of. */
export interface StanzaLabel {
  /** The stanza's 1-based index within its psalm version. */
  index: number
  /** The label, e.g. `v. 1a`, `vv. 1b-2`, `v. 3`. */
  label: string
  /**
   * The verse range without the `v.`/`vv.` prefix — `1a`, `1b-2`, `3`.
   *
   * The selector's boxes show this, under a heading that already says
   * "Verses": the prefix would be noise there. The label keeps the prefix
   * for the places that name a verse in a sentence.
   */
  verseRange: string
  /** The verses the stanza carries, in order. */
  spans: StanzaVerseSpan[]
  /** The first Bible verse the stanza carries. */
  firstVerse: number
  /** The last Bible verse the stanza carries. */
  lastVerse: number
}

/** How one end of a label is written: `1`, `1a`. */
function verseMark(span: StanzaVerseSpan): string {
  return span.part ? `${span.verse}${span.part}` : String(span.verse)
}

/**
 * The verse range a stanza carries, without a prefix: `1a`, `1b-2`, `3`.
 *
 * One span → that verse's mark. More than one → the range from the first
 * span's mark to the last's.
 */
export function formatVerseRange(spans: StanzaVerseSpan[]): string {
  if (spans.length === 0) return '—'
  const first = verseMark(spans[0]!)
  if (spans.length === 1) return first
  const last = verseMark(spans[spans.length - 1]!)
  return `${first}-${last}`
}

/**
 * Renders a stanza's label from the spans it carries.
 *
 * One span → `v. 1a` (or `v. 3` when the verse is whole). More than one →
 * `vv. 1b-2`, from the first span's mark to the last's.
 */
export function formatStanzaLabel(spans: StanzaVerseSpan[]): string {
  if (spans.length === 0) return '—'
  const first = verseMark(spans[0]!)
  if (spans.length === 1) return `v. ${first}`
  const last = verseMark(spans[spans.length - 1]!)
  return `vv. ${first}-${last}`
}

/**
 * Derives the label of every stanza of a psalm version.
 *
 * The walk is over the stanzas in order and over each stanza's lines in order,
 * which is the document order of the psalm. A line's `bibleVerseRef` marks the
 * start of a verse; a line without one continues the verse already running —
 * which may be a verse that began in an earlier stanza.
 *
 * The lettered parts are assigned per verse: a verse that runs through *n*
 * stanzas has *n* parts, and the *k*-th stanza it runs through carries part
 * `a`, `b`, … for its position in that run.
 *
 * A stanza with no verse reference at all — a psalm version whose lyrics carry
 * no verse numbers — still gets a label, `—`, so that every stanza in a psalm
 * has one.
 */
export function deriveStanzaLabels(lyrics: StructuredLyrics | null): StanzaLabel[] {
  if (!lyrics || lyrics.length === 0) return []

  // Pass 1 — which verses does each stanza carry, and how many stanzas does
  // each verse run through? The count is needed before the letters can be
  // assigned, because a letter is only given to a verse that is split.
  //
  // `stanzasPerVerse` counts *distinct* stanzas: a verse that begins in one
  // stanza and continues into the next is one verse spanning two stanzas.
  const versesPerStanza: number[][] = []
  const stanzasPerVerse = new Map<number, Set<number>>()

  let runningVerse: number | null = null

  for (let s = 0; s < lyrics.length; s++) {
    const stanza = lyrics[s]!
    const seen: number[] = []

    for (const line of stanza.lines) {
      if (line.bibleVerseRef !== undefined) {
        runningVerse = line.bibleVerseRef
        if (!seen.includes(runningVerse)) seen.push(runningVerse)
        let set = stanzasPerVerse.get(runningVerse)
        if (!set) {
          set = new Set<number>()
          stanzasPerVerse.set(runningVerse, set)
        }
        set.add(s)
      } else if (runningVerse !== null) {
        // A continuation of the verse already running — possibly a verse that
        // began in an earlier stanza.
        if (!seen.includes(runningVerse)) seen.push(runningVerse)
        stanzasPerVerse.get(runningVerse)?.add(s)
      }
    }

    versesPerStanza.push(seen)
  }

  // Pass 2 — assign the lettered parts, in stanza order.
  const partCounter = new Map<number, number>()
  const labels: StanzaLabel[] = []

  for (let s = 0; s < versesPerStanza.length; s++) {
    const spans: StanzaVerseSpan[] = []
    for (const verse of versesPerStanza[s]!) {
      const total = stanzasPerVerse.get(verse)?.size ?? 1
      let part: string | null = null
      if (total > 1) {
        const position = partCounter.get(verse) ?? 0
        part = String.fromCharCode('a'.charCodeAt(0) + position)
        partCounter.set(verse, position + 1)
      }
      spans.push({ verse, part })
    }

    labels.push({
      index: s + 1,
      label: formatStanzaLabel(spans),
      verseRange: formatVerseRange(spans),
      spans,
      firstVerse: spans.length > 0 ? spans[0]!.verse : 0,
      lastVerse: spans.length > 0 ? spans[spans.length - 1]!.verse : 0,
    })
  }

  return labels
}

/**
 * The Bible verses a stanza carries, as a plain list.
 *
 * A stanza that carries the head of a verse carries that verse's number, so
 * this is the set of verses the stanza touches.
 */
export function versesOfLabel(label: StanzaLabel): number[] {
  return label.spans.map((s) => s.verse)
}
