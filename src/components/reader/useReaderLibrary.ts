'use client'

import { useCallback, useEffect, useState } from 'react'
import { authClient } from '@/lib/auth-client'

/**
 * The reader's own state for the page they are on — issue #325.
 *
 * The psalm and tune pages are statically rendered and edge-cached, so
 * nothing about a reader may be in their HTML. This hook fetches the
 * reader's library in the browser and holds it.
 *
 * It asks the endpoint only when there is a reader at all. An anonymous
 * visitor pays nothing: the session is the same call the site header makes
 * on every page, and the library endpoint is never called without one.
 */

export type ReaderTargetKind = 'psalm' | 'tune'

export interface ReaderSettings {
  preferOwnTune: boolean
  seenTuneChangeHint: boolean
  seenOpenModal: boolean
}

export interface ReaderLibraryState {
  psalmVersionId: number | null
  tuneId: number | null
  psalmFavourite: boolean
  tuneFavourite: boolean
  psalmNote: string | null
  tuneNote: string | null
  ownTuneId: number | null
  /** The name of that tune, so the picker can label it. */
  ownTuneName: string | null
  settings: ReaderSettings
}

export interface UseReaderLibrary {
  /** Whether there is a signed-in reader. */
  signedIn: boolean
  /** The reader's state for the page, once it has arrived. */
  state: ReaderLibraryState | null
  /** Whether the state is still on its way. */
  loading: boolean
  /** Marks or unmarks a psalm versification. */
  setPsalmFavourite: (favourited: boolean) => Promise<void>
  /** Marks or unmarks a tune. */
  setTuneFavourite: (favourited: boolean) => Promise<void>
  /** Keeps a note on a psalm versification. An empty note removes it. */
  setPsalmNote: (body: string) => Promise<void>
  /** Keeps a note on a tune. An empty note removes it. */
  setTuneNote: (body: string) => Promise<void>
  /**
   * Keeps a tune for a psalm versification, or stops keeping one.
   *
   * The name is given alongside the id so the picker's label stays right
   * without a second round trip.
   */
  setOwnTune: (tuneId: number | null, tuneName?: string | null) => Promise<void>
  /** Changes the reader's preferences. */
  setSettings: (patch: Partial<ReaderSettings>) => Promise<void>
}

export function useReaderLibrary({
  psalmVersionId = null,
  tuneId = null,
}: {
  psalmVersionId?: number | null
  tuneId?: number | null
}): UseReaderLibrary {
  const [signedIn, setSignedIn] = useState(false)
  const [state, setState] = useState<ReaderLibraryState | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      const { data } = await authClient.getSession({ fetchOptions: { cache: 'no-store' } })
      if (cancelled) return

      if (!data?.user) {
        setSignedIn(false)
        setState(null)
        setLoading(false)
        return
      }

      setSignedIn(true)
      setLoading(true)

      const params = new URLSearchParams()
      if (psalmVersionId != null) params.set('psalmVersionId', String(psalmVersionId))
      if (tuneId != null) params.set('tuneId', String(tuneId))

      try {
        const res = await fetch(`/api/reader/library?${params.toString()}`, {
          cache: 'no-store',
        })
        if (!res.ok) {
          if (!cancelled) setState(null)
          return
        }
        const body = (await res.json()) as ReaderLibraryState
        if (!cancelled) setState(body)
      } catch {
        if (!cancelled) setState(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [psalmVersionId, tuneId])

  const post = useCallback(async (path: string, body: Record<string, unknown>) => {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error('The change could not be saved.')
  }, [])

  const setPsalmFavourite = useCallback(
    async (favourited: boolean) => {
      if (psalmVersionId == null) return
      await post('/api/reader/favourites', {
        kind: 'psalm',
        targetId: psalmVersionId,
        favourited,
      })
      setState((prev) => (prev ? { ...prev, psalmFavourite: favourited } : prev))
    },
    [post, psalmVersionId],
  )

  const setTuneFavourite = useCallback(
    async (favourited: boolean) => {
      if (tuneId == null) return
      await post('/api/reader/favourites', {
        kind: 'tune',
        targetId: tuneId,
        favourited,
      })
      setState((prev) => (prev ? { ...prev, tuneFavourite: favourited } : prev))
    },
    [post, tuneId],
  )

  const setPsalmNote = useCallback(
    async (note: string) => {
      if (psalmVersionId == null) return
      await post('/api/reader/notes', {
        kind: 'psalm',
        targetId: psalmVersionId,
        body: note,
      })
      setState((prev) => (prev ? { ...prev, psalmNote: note.trim() || null } : prev))
    },
    [post, psalmVersionId],
  )

  const setTuneNote = useCallback(
    async (note: string) => {
      if (tuneId == null) return
      await post('/api/reader/notes', {
        kind: 'tune',
        targetId: tuneId,
        body: note,
      })
      setState((prev) => (prev ? { ...prev, tuneNote: note.trim() || null } : prev))
    },
    [post, tuneId],
  )

  const setOwnTune = useCallback(
    async (nextTuneId: number | null, nextTuneName?: string | null) => {
      if (psalmVersionId == null) return
      await post('/api/reader/psalm-tune', {
        psalmVersionId,
        tuneId: nextTuneId,
      })
      setState((prev) =>
        prev
          ? {
              ...prev,
              ownTuneId: nextTuneId,
              ownTuneName: nextTuneId == null ? null : (nextTuneName ?? prev.ownTuneName),
            }
          : prev,
      )
    },
    [post, psalmVersionId],
  )

  const setSettings = useCallback(
    async (patch: Partial<ReaderSettings>) => {
      await post('/api/reader/preferences', patch)
      setState((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev,
      )
    },
    [post],
  )

  return {
    signedIn,
    state,
    loading,
    setPsalmFavourite,
    setTuneFavourite,
    setPsalmNote,
    setTuneNote,
    setOwnTune,
    setSettings,
  }
}
