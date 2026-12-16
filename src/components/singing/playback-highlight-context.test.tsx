// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import {
  PlaybackHighlightProvider,
  usePlaybackHighlight,
} from './playback-highlight-context'
import { CURRENT_NOTE_CLASS } from '@/lib/abc-highlight'

afterEach(() => {
  cleanup()
})

function makeNotes(count: number): SVGElement[] {
  return Array.from({ length: count }, () => {
    const note = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    note.setAttribute('class', 'abcjs-note')
    return note
  })
}

/** Renders the provider and hands the channel to the test. */
function renderChannel() {
  let api: ReturnType<typeof usePlaybackHighlight> = null
  function Probe() {
    api = usePlaybackHighlight()
    return null
  }
  render(
    <PlaybackHighlightProvider>
      <Probe />
    </PlaybackHighlightProvider>
  )
  return () => api
}

describe('PlaybackHighlightProvider', () => {
  it('marks the note that is sounding', () => {
    const getApi = renderChannel()
    const notes = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(notes)
      getApi()?.publishNote(2, 4)
    })
    expect(notes[2].classList.contains(CURRENT_NOTE_CLASS)).toBe(true)
    expect(notes[0].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
  })

  it('moves the mark as the tune goes on', () => {
    const getApi = renderChannel()
    const notes = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(notes)
      getApi()?.publishNote(0, 4)
    })
    act(() => {
      getApi()?.publishNote(1, 4)
    })
    expect(notes[0].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
    expect(notes[1].classList.contains(CURRENT_NOTE_CLASS)).toBe(true)
  })

  it('takes the mark off when the player stops', () => {
    const getApi = renderChannel()
    const notes = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(notes)
      getApi()?.publishNote(3, 4)
    })
    act(() => {
      getApi()?.clearNote()
    })
    expect(notes[3].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
  })

  it('marks nothing when the staff and the sound do not correspond', () => {
    const getApi = renderChannel()
    const notes = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(notes)
      // The player has 40 notes; the staff shows 4. The positions do not
      // mean the same thing, so nothing is marked.
      getApi()?.publishNote(2, 40)
    })
    expect(notes.some((n) => n.classList.contains(CURRENT_NOTE_CLASS))).toBe(false)
  })

  it('marks nothing when the position is outside the staff', () => {
    const getApi = renderChannel()
    const notes = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(notes)
      getApi()?.publishNote(99, 4)
    })
    expect(notes.some((n) => n.classList.contains(CURRENT_NOTE_CLASS))).toBe(false)
  })

  it('moves the mark onto the new note heads when the staff re-renders', () => {
    const getApi = renderChannel()
    const first = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(first)
      getApi()?.publishNote(2, 4)
    })
    const second = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(second)
    })
    expect(second[2].classList.contains(CURRENT_NOTE_CLASS)).toBe(true)
  })

  it('leaves no mark behind when the staff goes away', () => {
    const getApi = renderChannel()
    const notes = makeNotes(4)
    act(() => {
      getApi()?.registerNotes(notes)
      getApi()?.publishNote(1, 4)
    })
    cleanup()
    expect(notes[1].classList.contains(CURRENT_NOTE_CLASS)).toBe(false)
  })
})
