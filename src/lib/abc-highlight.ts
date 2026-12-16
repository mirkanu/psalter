/**
 * The vocabulary of the site's own note highlight.
 *
 * The study page's player (`src/components/AbcPlayer.tsx`) has always marked
 * the note that is sounding by adding the class `abcjs-current-note` to the
 * note head abcjs drew (`src/app/globals.css` paints it blue). The sing view
 * marks the same note on its staff by the same class, so the two places a
 * visitor can hear the tune look the same.
 *
 * Pure helpers only — no React, no abcjs. The DOM classes abcjs writes are
 * the contract between them:
 *
 *   - `abcjs-note`  — the note head abcjs drew (one per note, in the order
 *                      the notes are played)
 *   - `abcjs-current-note` — the note that is sounding now
 *
 * A note head's position in the sequence of note heads is what identifies it
 * across two renderings of the same tune: the sing view's staff (drawn by
 * `AbcPlayer` from the unified ABC) and the sing view's player (drawn
 * off-screen by `AbcAudioControls` from the tune's own ABC) draw the same
 * notes in the same order. See
 * `openspec/changes/singing-note-highlight/design.md`.
 */

/** The class abcjs puts on every note head it draws. */
export const NOTE_CLASS = 'abcjs-note'

/** The class the site puts on the note head that is sounding. */
export const CURRENT_NOTE_CLASS = 'abcjs-current-note'

/**
 * The note heads in a rendered abcjs SVG, in the order they are played.
 *
 * The order is the document order of the note heads, which is abcjs's
 * reading order — left to right, line by line — and therefore the order the
 * notes sound in.
 */
export function collectNoteElements(
  container: ParentNode | null | undefined
): SVGElement[] {
  if (!container) return []
  return Array.from(container.querySelectorAll<SVGElement>(`.${NOTE_CLASS}`))
}

/**
 * A map from a note head to its position in the sequence of note heads.
 *
 * The player looks the elements of a timing event up in this map, which is
 * how it learns which note is sounding.
 */
export function buildNoteIndexMap(
  elements: readonly Element[]
): Map<Element, number> {
  const map = new Map<Element, number>()
  elements.forEach((element, index) => map.set(element, index))
  return map
}

/**
 * The position of the note an event names, or `null` when the event names no
 * note (a rest, or the end of the tune).
 *
 * `elements` is the `ev.elements` array of an abcjs timing event: an array
 * of groups, each group an array of SVG elements.
 */
export function findNoteIndex(
  eventElements: unknown,
  indexMap: Map<Element, number>
): number | null {
  if (!Array.isArray(eventElements)) return null
  for (const group of eventElements) {
    if (!Array.isArray(group)) continue
    for (const node of group) {
      if (!node || typeof node !== 'object') continue
      const index = indexMap.get(node as Element)
      if (index !== undefined) return index
    }
  }
  return null
}

/**
 * Move the mark from `previous` to `next`, and return the elements now
 * marked.
 *
 * The class is applied to the elements themselves rather than through React
 * state: a note head's identity never changes without the staff re-rendering,
 * and marking a note must not re-render the staff.
 */
export function setCurrentNote(
  previous: readonly SVGElement[],
  next: readonly SVGElement[]
): SVGElement[] {
  for (const element of previous) {
    element.classList.remove(CURRENT_NOTE_CLASS)
  }
  for (const element of next) {
    element.classList.add(CURRENT_NOTE_CLASS)
  }
  return next.slice()
}

/** Take the mark off every one of these elements. */
export function clearCurrentNote(elements: readonly SVGElement[]): void {
  for (const element of elements) {
    element.classList.remove(CURRENT_NOTE_CLASS)
  }
}
