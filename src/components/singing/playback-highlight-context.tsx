'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react'
import { setCurrentNote } from '@/lib/abc-highlight'

/**
 * The channel between the visible staff and the player.
 *
 * The sing view holds two abcjs renderings of the same tune: the staff the
 * visitor reads (`AbcPlayer`) and the off-screen rendering the synth plays
 * from (`AbcAudioControls`). They draw the same notes in the same order, so
 * the note that is sounding can be named by its position in that order — and
 * that position is what this channel carries.
 *
 * The mark is applied to the note head directly, not through React state, so
 * that marking a note does not re-render the staff.
 *
 * Where there is no provider — the tune listing rows, the study page — the
 * hook returns `null` and every component behaves exactly as it did before.
 */
export interface PlaybackHighlightApi {
  /** The staff tells the channel which note heads it drew, in order. */
  registerNotes: (elements: SVGElement[]) => void
  /**
   * The player tells the channel which note is sounding.
   *
   * `total` is the number of notes in the sound being played. It is compared
   * with the number of note heads the staff registered: when they differ the
   * two do not correspond, and nothing is marked — a wrong note marked is
   * worse than no note marked.
   */
  publishNote: (index: number | null, total?: number) => void
  /** Take the mark off. */
  clearNote: () => void
}

const PlaybackHighlightContext = createContext<PlaybackHighlightApi | null>(null)

export function PlaybackHighlightProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const notesRef = useRef<SVGElement[]>([])
  const markedRef = useRef<SVGElement[]>([])
  const indexRef = useRef<number | null>(null)
  const totalRef = useRef<number | null>(null)

  const registerNotes = useCallback((elements: SVGElement[]) => {
    const current = notesRef.current
    const same =
      current.length === elements.length &&
      current.every((element, index) => element === elements[index])
    if (same) return
    notesRef.current = elements
    // The staff re-rendered: the mark has to move onto the new note heads.
    const index = indexRef.current
    if (index !== null) {
      const target =
        index >= 0 && index < elements.length ? [elements[index]] : []
      markedRef.current = setCurrentNote(markedRef.current, target)
    }
  }, [])

  const publishNote = useCallback((index: number | null, total?: number) => {
    if (typeof total === 'number') totalRef.current = total
    indexRef.current = index

    if (index === null) {
      markedRef.current = setCurrentNote(markedRef.current, [])
      return
    }

    const notes = notesRef.current
    // The staff and the sound do not correspond — mark nothing.
    if (totalRef.current !== null && totalRef.current !== notes.length) {
      markedRef.current = setCurrentNote(markedRef.current, [])
      return
    }
    if (index < 0 || index >= notes.length) {
      markedRef.current = setCurrentNote(markedRef.current, [])
      return
    }
    markedRef.current = setCurrentNote(markedRef.current, [notes[index]])
  }, [])

  const clearNote = useCallback(() => {
    indexRef.current = null
    markedRef.current = setCurrentNote(markedRef.current, [])
  }, [])

  // Never leave a mark behind on a note head that is going away.
  useEffect(() => {
    return () => {
      for (const element of markedRef.current) {
        element.classList.remove('abcjs-current-note')
      }
      markedRef.current = []
    }
  }, [])

  const api = useMemo<PlaybackHighlightApi>(
    () => ({ registerNotes, publishNote, clearNote }),
    [registerNotes, publishNote, clearNote]
  )

  return (
    <PlaybackHighlightContext.Provider value={api}>
      {children}
    </PlaybackHighlightContext.Provider>
  )
}

/** The channel, or `null` where there is none. */
export function usePlaybackHighlight(): PlaybackHighlightApi | null {
  return useContext(PlaybackHighlightContext)
}
