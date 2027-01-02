'use client'

import { createContext, useContext, type ReactNode } from 'react'
import {
  useReaderLibrary,
  type UseReaderLibrary,
} from '@/components/reader/useReaderLibrary'

/**
 * The reader's library, held once for a whole surface — issue #325.
 *
 * The psalm view shows the same reader's state in three places at once: the
 * Gear menu (the heart, the note, the tune they keep), the hint that offers
 * to save a pairing, and the question about how their psalms should open.
 * Each of them needs the same state, and each asking for itself would be a
 * separate request for the same answer.
 *
 * So the surface that owns the state provides it, and the parts read it
 * from here. Context flows through React portals, so a part that renders
 * inside a popover or a dialog still reads the same state.
 *
 * Two providers, because the fetch may not happen twice:
 *
 *   - `ReaderLibraryProvider` fetches for the psalm (or tune) it is given;
 *   - `ReaderLibraryScope` passes a library it is given straight through,
 *     for a surface that already has one — it fetches nothing.
 */

const ReaderLibraryContext = createContext<UseReaderLibrary | null>(null)

export interface ReaderLibraryProviderProps {
  /** The psalm versification the surface is about, when it is a psalm. */
  psalmVersionId?: number | null
  /** The tune the surface is about, when it is a tune. */
  tuneId?: number | null
  children: ReactNode
}

/** Holds the reader's library for a psalm (or a tune) and shares it. */
export function ReaderLibraryProvider({
  psalmVersionId = null,
  tuneId = null,
  children,
}: ReaderLibraryProviderProps) {
  const library = useReaderLibrary({ psalmVersionId, tuneId })

  return (
    <ReaderLibraryContext.Provider value={library}>
      {children}
    </ReaderLibraryContext.Provider>
  )
}

/** Shares a library the surface already holds. Fetches nothing. */
export function ReaderLibraryScope({
  library,
  children,
}: {
  library: UseReaderLibrary
  children: ReactNode
}) {
  return (
    <ReaderLibraryContext.Provider value={library}>
      {children}
    </ReaderLibraryContext.Provider>
  )
}

/**
 * The reader's library, from the surface that owns it.
 *
 * Returns null where there is no provider — a part of the site that has no
 * reader state to offer. Those parts draw nothing.
 */
export function useReaderLibraryContext(): UseReaderLibrary | null {
  return useContext(ReaderLibraryContext)
}
