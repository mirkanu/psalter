// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import {
  CURRENT_NOTE_CLASS,
  buildNoteIndexMap,
  clearCurrentNote,
  collectNoteElements,
  findNoteIndex,
  setCurrentNote,
} from './abc-highlight'

function makeStaff(count: number): { container: HTMLElement; notes: SVGElement[] } {
  const container = document.createElement('div')
  for (let i = 0; i < count; i++) {
    const note = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    note.setAttribute('class', 'abcjs-note abcjs-l0 abcjs-m0 abcjs-n0')
    container.appendChild(note)
  }
  document.body.appendChild(container)
  return { container, notes: Array.from(container.querySelectorAll('g')) }
}

describe('collectNoteElements', () => {
  it('returns the note heads in the order they are drawn', () => {
    const { container } = makeStaff(4)
    const notes = collectNoteElements(container)
    expect(notes).toHaveLength(4)
    expect(notes[0]).toBe(container.children[0])
    expect(notes[3]).toBe(container.children[3])
  })

  it('returns nothing for a container that was never rendered', () => {
    expect(collectNoteElements(null)).toEqual([])
    expect(collectNoteElements(undefined)).toEqual([])
    expect(collectNoteElements(document.createElement('div'))).toEqual([])
  })
})

describe('buildNoteIndexMap', () => {
  it('maps each note head to its position', () => {
    const { notes } = makeStaff(3)
    const map = buildNoteIndexMap(notes)
    expect(map.get(notes[0])).toBe(0)
    expect(map.get(notes[2])).toBe(2)
    expect(map.size).toBe(3)
  })
})

describe('findNoteIndex', () => {
  it('finds the position of the note an event names', () => {
    const { notes } = makeStaff(3)
    const map = buildNoteIndexMap(notes)
    // abcjs timing events name elements as an array of groups.
    expect(findNoteIndex([[notes[1]]], map)).toBe(1)
    expect(findNoteIndex([[], [notes[2]]], map)).toBe(2)
  })

  it('finds nothing when the event names no note', () => {
    const { notes } = makeStaff(3)
    const map = buildNoteIndexMap(notes)
    // A rest names a rest element, which is not in the map.
    expect(findNoteIndex([[]], map)).toBeNull()
    expect(findNoteIndex([], map)).toBeNull()
    expect(findNoteIndex(undefined, map)).toBeNull()
    expect(findNoteIndex(null, map)).toBeNull()
  })
})

describe('setCurrentNote', () => {
  it('moves the mark from one note to the next', () => {
    const { notes } = makeStaff(3)
    setCurrentNote([], [notes[0]])
    expect(notes[0].classList.contains(CURRENT_NOTE_CLASS)).toBe(true)

    setCurrentNote([notes[0]], [notes[1]])
    expect(notes[0].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
    expect(notes[1].classList.contains(CURRENT_NOTE_CLASS)).toBe(true)
  })

  it('takes the mark off when there is nothing to mark', () => {
    const { notes } = makeStaff(3)
    setCurrentNote([], [notes[0]])
    setCurrentNote([notes[0]], [])
    expect(notes[0].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
  })
})

describe('clearCurrentNote', () => {
  it('takes the mark off every element it is given', () => {
    const { notes } = makeStaff(2)
    notes[0].classList.add(CURRENT_NOTE_CLASS)
    notes[1].classList.add(CURRENT_NOTE_CLASS)
    clearCurrentNote(notes)
    expect(notes[0].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
    expect(notes[1].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
  })
})
