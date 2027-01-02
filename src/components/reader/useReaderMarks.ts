'use client'

import { useEffect, useState } from 'react'
import { authClient } from '@/lib/auth-client'

/**
 * The reader's marks on the psalms — issue #339.
 *
 * The psalm listing is statically rendered and edge-cached, so nothing
 * about a reader may be in its HTML. This hook asks the browser for the
 * reader's marks, and holds them while the listing draws them.
 *
 * It asks the endpoint only when there is a reader at all. An anonymous
 * visitor pays nothing: the session is the same call the site header makes
 * on every page, and the marks endpoint is never called without one.
 */

/** The three kinds of mark, as psalm versification ids. */
export interface ReaderMarks {
  /** The psalm versifications the reader has marked as favourites. */
  favourites: number[]
  /** The psalm versifications the reader has written a note about. */
  notes: number[]
  /** The psalm versifications the reader keeps a tune of their own for. */
  ownTunes: number[]
}

/** No marks at all — what a visitor has, and what a reader has before the answer arrives. */
export const NO_READER_MARKS: ReaderMarks = { favourites: [], notes: [], ownTunes: [] }

export interface UseReaderMarks {
  /** Whether there is a signed-in reader. */
  signedIn: boolean
  /** The reader's marks, once they have arrived. */
  marks: ReaderMarks
  /** Whether the marks are still on their way. */
  loading: boolean
}

export function useReaderMarks({ enabled = true }: { enabled?: boolean } = {}): UseReaderMarks {
  const [marks, setMarks] = useState<ReaderMarks>(NO_READER_MARKS)
  const [loading, setLoading] = useState(false)

  // The session comes from Better Auth's own store, which the site header
  // reads too — so this costs no request of its own.
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const signedIn = !!session?.user

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!signedIn || !enabled) {
        setMarks(NO_READER_MARKS)
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const res = await fetch('/api/reader/marks', { cache: 'no-store' })
        if (!res.ok) {
          if (!cancelled) setMarks(NO_READER_MARKS)
          return
        }
        const body = (await res.json()) as ReaderMarks
        if (!cancelled) setMarks(body)
      } catch {
        if (!cancelled) setMarks(NO_READER_MARKS)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [signedIn, enabled])

  return { signedIn, marks, loading: loading && !sessionPending }
}
